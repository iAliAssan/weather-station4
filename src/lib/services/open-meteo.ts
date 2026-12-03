/**
 * Open-Meteo integration service.
 *
 * - Fetches current weather, hourly and daily forecasts.
 * - Caches responses in the database (CacheEntry) with a configurable
 *   TTL (default 45 minutes, admin-adjustable) plus an in-process
 *   micro-cache, so the public pages never hammer the upstream API.
 * - On upstream failure, serves the last valid cached response and
 *   marks it as `stale` with its original fetch time.
 * - Never mixes model forecast data with local sensor measurements.
 *
 * API docs: https://open-meteo.com/en/docs
 * Terms: fair use, attribution required (CC BY 4.0).
 */

import { db } from "@/lib/db";
import { getSettings } from "@/lib/services/settings";
import { logEvent } from "@/lib/services/logs";
import { localTimeToUtc } from "@/lib/i18n/jalali";

const OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast";
// Bound the worst-case cold render (upstream can hang on network
// issues; 429s answer instantly). 8s keeps the homepage responsive.
const FETCH_TIMEOUT_MS = 8_000;
const IN_MEMORY_TTL_MS = 60_000;
// After an upstream failure, stop calling Open-Meteo for a while
// (exponential: 5min → 10 → 20 → 40 → 60min cap, reset on success).
// Keeps pages fast during outages, avoids hammering the daily quota
// and limits warn-log rows. Stale DB cache is still served if present.
const FAILURE_BACKOFF_BASE_MS = 5 * 60_000;
const FAILURE_BACKOFF_MAX_MS = 60 * 60_000;

export interface OpenMeteoCurrent {
  time: string;
  temperature: number | null;
  apparentTemperature: number | null;
  humidity: number | null;
  pressure: number | null; // surface pressure, hPa
  weatherCode: number | null;
  isDay: boolean;
  windSpeed: number | null; // km/h
  windDirection: number | null; // degrees
  precipitation: number | null; // mm
  uvIndex: number | null; // model UV index
}

export interface OpenMeteoHourlyPoint {
  time: string; // ISO local time
  temperature: number | null;
  humidity: number | null;
  precipitationProb: number | null;
  weatherCode: number | null;
  windSpeed: number | null;
}

export interface OpenMeteoDailyPoint {
  date: string; // YYYY-MM-DD
  weatherCode: number | null;
  tempMin: number | null;
  tempMax: number | null;
  precipitationProb: number | null;
  precipitationSum: number | null;
  windSpeedMax: number | null;
  sunrise: string | null;
  sunset: string | null;
}

export interface OpenMeteoPayload {
  current: OpenMeteoCurrent | null;
  hourly: OpenMeteoHourlyPoint[];
  daily: OpenMeteoDailyPoint[];
  timezone: string;
  fetchedAt: string; // ISO
}

export interface ForecastResult {
  available: boolean;
  stale: boolean; // served from cache after an upstream failure
  fetchedAt: string | null;
  error?: string;
  payload: OpenMeteoPayload | null;
}

// ---------------------------------------------------------------------------
// Upstream fetch + mapping
// ---------------------------------------------------------------------------

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

interface RawForecast {
  current?: Record<string, unknown>;
  hourly?: Record<string, unknown>;
  daily?: Record<string, unknown>;
  timezone?: string;
}

async function fetchFromUpstream(
  latitude: number,
  longitude: number,
  forecastDays: number,
  timezone: string
): Promise<OpenMeteoPayload> {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "is_day",
      "precipitation",
      "weather_code",
      "surface_pressure",
      "wind_speed_10m",
      "wind_direction_10m",
      "uv_index",
    ].join(","),
    hourly: [
      "temperature_2m",
      "relative_humidity_2m",
      "precipitation_probability",
      "weather_code",
      "wind_speed_10m",
    ].join(","),
    daily: [
      "weather_code",
      "temperature_2m_max",
      "temperature_2m_min",
      "precipitation_probability_max",
      "precipitation_sum",
      "wind_speed_10m_max",
      "sunrise",
      "sunset",
    ].join(","),
    // Explicit IANA timezone (Asia/Tehran): every time string in the
    // response (current.time, hourly.time, sunrise, sunset) is then a
    // LOCAL wall-clock string for the station — never re-convert it.
    timezone: timezone || "Asia/Tehran",
    forecast_days: String(Math.min(Math.max(forecastDays, 1), 16)),
  });

  // Optional API key (free on request from open-meteo.com for
  // non-commercial apps): moves the request off the shared per-IP
  // daily quota onto the key's own quota — the official fix for
  // HTTP 429 "Daily API request limit exceeded" on shared hosts.
  const apiKey = process.env.OPEN_METEO_API_KEY?.trim();
  if (apiKey) {
    params.set("apikey", apiKey);
  }

  const res = await fetch(`${OPEN_METEO_URL}?${params.toString()}`, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Open-Meteo responded with HTTP ${res.status}`);
  }
  const raw = (await res.json()) as RawForecast;
  return mapPayload(raw);
}

function mapPayload(raw: RawForecast): OpenMeteoPayload {
  const cur = raw.current ?? {};
  const current: OpenMeteoCurrent | null = raw.current
    ? {
        time: String(cur.time ?? ""),
        temperature: num(cur.temperature_2m),
        apparentTemperature: num(cur.apparent_temperature),
        humidity: num(cur.relative_humidity_2m),
        pressure: num(cur.surface_pressure),
        weatherCode: num(cur.weather_code),
        isDay: num(cur.is_day) === 1,
        windSpeed: num(cur.wind_speed_10m),
        windDirection: num(cur.wind_direction_10m),
        precipitation: num(cur.precipitation),
        uvIndex: num(cur.uv_index),
      }
    : null;

  const hourly: OpenMeteoHourlyPoint[] = [];
  const h = raw.hourly ?? {};
  const hTimes = Array.isArray(h.time) ? (h.time as string[]) : [];
  for (let i = 0; i < hTimes.length; i += 1) {
    hourly.push({
      time: hTimes[i],
      temperature: num((h.temperature_2m as number[] | undefined)?.[i]),
      humidity: num((h.relative_humidity_2m as number[] | undefined)?.[i]),
      precipitationProb: num(
        (h.precipitation_probability as number[] | undefined)?.[i]
      ),
      weatherCode: num((h.weather_code as number[] | undefined)?.[i]),
      windSpeed: num((h.wind_speed_10m as number[] | undefined)?.[i]),
    });
  }

  const daily: OpenMeteoDailyPoint[] = [];
  const d = raw.daily ?? {};
  const dTimes = Array.isArray(d.time) ? (d.time as string[]) : [];
  for (let i = 0; i < dTimes.length; i += 1) {
    daily.push({
      date: dTimes[i],
      weatherCode: num((d.weather_code as number[] | undefined)?.[i]),
      tempMin: num((d.temperature_2m_min as number[] | undefined)?.[i]),
      tempMax: num((d.temperature_2m_max as number[] | undefined)?.[i]),
      precipitationProb: num(
        (d.precipitation_probability_max as number[] | undefined)?.[i]
      ),
      precipitationSum: num((d.precipitation_sum as number[] | undefined)?.[i]),
      windSpeedMax: num((d.wind_speed_10m_max as number[] | undefined)?.[i]),
      sunrise: (d.sunrise as string[] | undefined)?.[i] ?? null,
      sunset: (d.sunset as string[] | undefined)?.[i] ?? null,
    });
  }

  return {
    current,
    hourly,
    daily,
    timezone: String(raw.timezone ?? "UTC"),
    fetchedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Cache layer
// ---------------------------------------------------------------------------

interface MemEntry {
  value: ForecastResult;
  expiresAt: number;
}
const memCache = new Map<string, MemEntry>();

/** Per-location failure circuit breaker (see FAILURE_BACKOFF_*). */
const failBackoff = new Map<string, number>(); // key → retry-not-before timestamp
const failStreak = new Map<string, number>(); // key → consecutive failures

function cacheKey(locationKey: string): string {
  return `open-meteo:${locationKey}`;
}

async function readDbCache(key: string): Promise<OpenMeteoPayload | null> {
  const row = await db.cacheEntry.findUnique({ where: { key } });
  if (!row) return null;
  try {
    return JSON.parse(row.value) as OpenMeteoPayload;
  } catch {
    return null;
  }
}

async function writeDbCache(key: string, payload: OpenMeteoPayload): Promise<void> {
  const value = JSON.stringify(payload);
  await db.cacheEntry.upsert({
    where: { key },
    create: { key, value, expiresAt: new Date(Date.now() + 24 * 3600_000) },
    update: { key, value, expiresAt: new Date(Date.now() + 24 * 3600_000) },
  });
}

/**
 * Get forecast data for a location with caching.
 * `locationKey` is "station" for the village itself or the slug of a
 * nearby location. `timezone` must be the station's IANA timezone
 * (Asia/Tehran) — it is sent explicitly to Open-Meteo so every
 * returned time string is local Iranian wall-clock time.
 */
export async function getForecast(
  locationKey: string,
  latitude: number,
  longitude: number,
  timezone = "Asia/Tehran"
): Promise<ForecastResult> {
  const settings = await getSettings();
  const ttlMs = settings.forecastCacheTtlMinutes * 60_000;
  const key = cacheKey(locationKey);

  // 1. micro-cache
  const mem = memCache.get(key);
  if (mem && mem.expiresAt > Date.now()) return mem.value;

  let result: ForecastResult;

  // 2. DB cache freshness check
  const cached = await readDbCache(key);
  const cacheFresh =
    cached !== null &&
    Date.now() - new Date(cached.fetchedAt).getTime() < ttlMs;

  if (cacheFresh && cached) {
    result = {
      available: true,
      stale: false,
      fetchedAt: cached.fetchedAt,
      payload: cached,
    };
  } else {
    // Failure circuit breaker: while inside a backoff window we do
    // NOT call upstream — serve stale cache, or the honest
    // "unavailable" state. Keeps page renders fast during outages.
    const retryNotBefore = failBackoff.get(key) ?? 0;
    if (Date.now() < retryNotBefore) {
      result = cached
        ? {
            available: true,
            stale: true,
            fetchedAt: cached.fetchedAt,
            payload: cached,
          }
        : {
            available: false,
            stale: false,
            fetchedAt: null,
            payload: null,
          };
    } else {
      // 3. upstream fetch with stale fallback
      try {
        const fresh = await fetchFromUpstream(
          latitude,
          longitude,
          settings.forecastDays,
          timezone
        );
        await writeDbCache(key, fresh);
        await persistDailyRows(locationKey, fresh);
        failStreak.delete(key);
        result = {
          available: true,
          stale: false,
          fetchedAt: fresh.fetchedAt,
          payload: fresh,
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : "unknown error";
        const streak = Math.min((failStreak.get(key) ?? 0) + 1, 5);
        failStreak.set(key, streak);
        const backoffMs = Math.min(
          FAILURE_BACKOFF_BASE_MS * 2 ** (streak - 1),
          FAILURE_BACKOFF_MAX_MS
        );
        failBackoff.set(key, Date.now() + backoffMs);
        await logEvent("warn", "open-meteo", "upstream fetch failed", {
          locationKey,
          error: message,
          retryInMinutes: Math.round(backoffMs / 60_000),
        });
        if (cached) {
          result = {
            available: true,
            stale: true,
            fetchedAt: cached.fetchedAt,
            error: message,
            payload: cached,
          };
        } else {
          result = {
            available: false,
            stale: false,
            fetchedAt: null,
            error: message,
            payload: null,
          };
        }
      }
    }
  }

  memCache.set(key, { value: result, expiresAt: Date.now() + IN_MEMORY_TTL_MS });
  return result;
}

/**
 * Persist a normalized snapshot of the daily forecast (latest forecast
 * per day) — enables future features such as climate records and a
 * rain calendar without additional upstream calls.
 */
async function persistDailyRows(
  locationKey: string,
  payload: OpenMeteoPayload
): Promise<void> {
  try {
    for (const day of payload.daily) {
      const date = new Date(`${day.date}T00:00:00Z`);
      if (Number.isNaN(date.getTime())) continue;
      // Sunrise/sunset arrive as LOCAL Tehran wall-clock strings —
      // normalize them to real UTC instants for storage (never
      // `new Date(localString)`, which depends on the server's zone).
      const sunriseUtc = day.sunrise ? localTimeToUtc(day.sunrise, "Asia/Tehran") : null;
      const sunsetUtc = day.sunset ? localTimeToUtc(day.sunset, "Asia/Tehran") : null;
      await db.forecastData.upsert({
        where: {
          provider_locationKey_forecastDate: {
            provider: "open-meteo",
            locationKey,
            forecastDate: date,
          },
        },
        create: {
          provider: "open-meteo",
          locationKey,
          forecastDate: date,
          weatherCode: day.weatherCode,
          tempMin: day.tempMin,
          tempMax: day.tempMax,
          precipitationProb: day.precipitationProb,
          precipitationSum: day.precipitationSum,
          windSpeedMax: day.windSpeedMax,
          sunrise: sunriseUtc,
          sunset: sunsetUtc,
          fetchedAt: new Date(payload.fetchedAt),
        },
        update: {
          weatherCode: day.weatherCode,
          tempMin: day.tempMin,
          tempMax: day.tempMax,
          precipitationProb: day.precipitationProb,
          precipitationSum: day.precipitationSum,
          windSpeedMax: day.windSpeedMax,
          sunrise: sunriseUtc,
          sunset: sunsetUtc,
          fetchedAt: new Date(payload.fetchedAt),
        },
      });
    }
  } catch (err) {
    console.error("[open-meteo] failed to persist daily rows:", err);
  }
}

/** Clear cached forecast for a location (after settings change). */
export function invalidateForecastCache(locationKey?: string): void {
  if (locationKey) {
    memCache.delete(cacheKey(locationKey));
    failBackoff.delete(cacheKey(locationKey));
    failStreak.delete(cacheKey(locationKey));
  } else {
    memCache.clear();
    failBackoff.clear();
    failStreak.clear();
  }
}
