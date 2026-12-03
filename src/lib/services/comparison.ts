/**
 * Nearby locations comparison service.
 *
 * Every value carries its source: the village row shows measured
 * station data (AHT20/BMP280) and every other location shows
 * Open-Meteo model data. The UI never presents forecast values as
 * local measurements.
 */
import { db } from "@/lib/db";
import { getSettings } from "@/lib/services/settings";
import { getForecast } from "@/lib/services/open-meteo";
import { getCurrentReading } from "@/lib/services/weather";
import { getWeatherCondition } from "@/lib/weather-codes";

export interface ComparisonRow {
  key: string;
  name: string;
  isStation: boolean;
  sourceLabel: string;
  temperature: number | null;
  humidity: number | null;
  pressure: number | null;
  skyCondition: string | null;
  weatherCode: number | null;
  rainProbability: number | null;
  windSpeed: number | null;
  updatedAt: string | null;
  stale: boolean;
}

export interface ComparisonResult {
  rows: ComparisonRow[];
  fetchedAt: string | null;
  allStale: boolean;
  available: boolean;
}

export async function getComparison(): Promise<ComparisonResult> {
  const settings = await getSettings();
  const locations = await db.nearbyLocation.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
  });

  const rows: ComparisonRow[] = [];
  let fetchedAt: string | null = null;
  let allStale = true;
  let available = false;

  // The village itself — local measurements.
  const { reading, status } = await getCurrentReading();
  if (reading) {
    available = true;
    rows.push({
      key: "station",
      name: "مهدی‌آباد",
      isStation: true,
      sourceLabel: "اندازه‌گیری ایستگاه محلی",
      temperature: reading.temperature,
      humidity: reading.humidity,
      pressure: reading.pressure,
      skyCondition: null, // the station has no sky-condition sensor
      weatherCode: null,
      rainProbability: null,
      windSpeed: null,
      updatedAt: reading.measuredAt.toISOString(),
      stale: false,
    });
  } else {
    rows.push({
      key: "station",
      name: "مهدی‌آباد",
      isStation: true,
      sourceLabel: "اندازه‌گیری ایستگاه محلی",
      temperature: null,
      humidity: null,
      pressure: null,
      skyCondition: null,
      weatherCode: null,
      rainProbability: null,
      windSpeed: null,
      updatedAt: status.lastReadingAt?.toISOString() ?? null,
      stale: false,
    });
  }

  // Nearby locations — Open-Meteo model data (fetched in parallel).
  // All comparison locations are in Hormozgan province, so they share
  // the station timezone (Asia/Tehran) — passed explicitly.
  const results = await Promise.allSettled(
    locations.map((loc) =>
      getForecast(loc.slug, loc.latitude, loc.longitude, settings.stationTimezone)
    )
  );

  results.forEach((res, i) => {
    const loc = locations[i];
    if (res.status !== "fulfilled") return;
    const fc = res.value;
    if (!fc.available || !fc.payload?.current) return;
    available = true;
    if (!fc.stale) allStale = false;
    if (fc.fetchedAt && (!fetchedAt || fc.fetchedAt > fetchedAt)) {
      fetchedAt = fc.fetchedAt;
    }
    const cur = fc.payload.current;
    const cond = getWeatherCondition(cur.weatherCode);
    rows.push({
      key: loc.slug,
      name: loc.name,
      isStation: false,
      sourceLabel: "پیش‌بینی هوا",
      temperature: loc.showTemperature ? cur.temperature : null,
      humidity: loc.showHumidity ? cur.humidity : null,
      pressure: loc.showPressure ? cur.pressure : null,
      skyCondition: loc.showSkyCondition ? cond.label : null,
      weatherCode: cur.weatherCode,
      rainProbability: null, // current snapshot carries no rain probability
      windSpeed: loc.showWind ? cur.windSpeed : null,
      updatedAt: fc.fetchedAt,
      stale: fc.stale,
    });
  });

  return { rows, fetchedAt, allStale, available };
}
