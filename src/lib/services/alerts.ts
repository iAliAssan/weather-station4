/**
 * Smart weather alerts service (Feature 1).
 *
 * Evaluates the current measured conditions (station sensors) and the
 * Open-Meteo forecast against admin-configurable thresholds and
 * generates concise Persian alerts for the homepage.
 *
 * Integrity rules:
 *  • Measured alerts require a FRESH station reading (within the
 *    online threshold) — never stale data.
 *  • Forecast alerts require a fresh, non-stale forecast — never
 *    cached-after-failure data.
 *  • Alert wording for forecast data always stays probabilistic
 *    («احتمال», «پیش‌بینی شده است») — never a confirmed event.
 *  • One row per (category, basis, local day) via dedupeKey —
 *    duplicates are impossible; alerts expire via validUntil.
 */
import { db } from "@/lib/db";
import { getSettings, type SiteSettings } from "@/lib/services/settings";
import { getCurrentReading } from "@/lib/services/weather";
import { getForecast, type ForecastResult } from "@/lib/services/open-meteo";
import { localTimeToUtc } from "@/lib/i18n/jalali";
import { faNumber } from "@/lib/i18n/format";
import type { AlertCategory } from "@/lib/constants";

export interface PublicAlert {
  category: AlertCategory;
  basis: "measured" | "forecast";
  severity: "high" | "medium";
  message: string;
  periodLabel: string; // e.g. «تا ساعت ۲۱:۰۰»
  validUntil: string; // ISO
}

interface CandidateAlert {
  category: AlertCategory;
  basis: "measured" | "forecast";
  severity: "high" | "medium";
  message: string;
  validUntil: Date;
}

const HOUR_MS = 3600_000;

/** high before medium (string sort would put "medium" first). */
const SEVERITY_RANK: Record<string, number> = { high: 0, medium: 1 };
function bySeverityThenNewest(
  a: { severity: string; createdAt: Date },
  b: { severity: string; createdAt: Date }
): number {
  const r = (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9);
  return r !== 0 ? r : b.createdAt.getTime() - a.createdAt.getTime();
}

/** Local Tehran date bucket (YYYY-MM-DD) for dedupe keys. */
function tehranDayKey(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  return parts;
}

function periodLabelUntil(validUntil: Date): string {
  const hh = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tehran",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(validUntil);
  // End-of-day alerts (23:59 local) read as «امروز».
  if (hh.startsWith("23:5")) return "امروز";
  const fa = hh.replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
  return `تا ساعت ${fa}`;
}

/**
 * Evaluate all alert categories from the inputs the homepage has
 * already fetched (no extra upstream calls). Persists deduped
 * WeatherAlert rows and returns the currently-active alerts.
 */
export async function evaluateAlerts(input: {
  settings: SiteSettings;
  reading: Awaited<ReturnType<typeof getCurrentReading>>["reading"];
  status: Awaited<ReturnType<typeof getCurrentReading>>["status"];
  forecast: ForecastResult;
}): Promise<PublicAlert[]> {
  const { settings, reading, status, forecast } = input;
  const now = new Date();
  const candidates: CandidateAlert[] = [];

  // Fresh measured data only.
  const measuredFresh = Boolean(
    settings.alertsEnabled &&
      reading &&
      reading.temperature !== null &&
      status.online
  );

  // Fresh forecast only (stale = upstream failure → no forecast alerts).
  const forecastFresh = Boolean(
    settings.alertsEnabled && forecast.available && !forecast.stale && forecast.payload
  );

  const validHours = Math.min(Math.max(settings.alertValidHours, 1), 48);
  const validUntil = new Date(now.getTime() + validHours * HOUR_MS);

  // ---- 1. Extreme heat -------------------------------------------------
  if (settings.alertHeatEnabled) {
    if (
      measuredFresh &&
      reading !== null &&
      reading.temperature !== null &&
      reading.temperature >= settings.alertHeatThreshold
    ) {
      const t = reading.temperature;
      candidates.push({
        category: "heat",
        basis: "measured",
        severity: t >= settings.alertHeatThreshold + 3 ? "high" : "medium",
        message: `دمای هوا در مهدی‌آباد به ${faNumber(t, 0)} درجه رسیده است. مراقب گرمای شدید باشید و آب کافی بنوشید.`,
        validUntil,
      });
    } else if (forecastFresh) {
      const today = forecast.payload?.daily?.[0];
      if (today && today.tempMax !== null && today.tempMax >= settings.alertHeatThreshold) {
        // Valid until the end of the local forecast day.
        const endOfDay =
          localTimeToUtc(`${today.date}T23:59`, settings.stationTimezone) ?? validUntil;
        candidates.push({
          category: "heat",
          basis: "forecast",
          severity: today.tempMax >= settings.alertHeatThreshold + 3 ? "high" : "medium",
          message: "دمای هوا امروز به محدوده بالایی می‌رسد. مراقب گرمای شدید باشید.",
          validUntil: endOfDay > now ? endOfDay : validUntil,
        });
      }
    }
  }

  // ---- 2. Unusually low temperature ------------------------------------
  if (settings.alertColdEnabled) {
    if (
      measuredFresh &&
      reading !== null &&
      reading.temperature !== null &&
      reading.temperature <= settings.alertColdThreshold
    ) {
      candidates.push({
        category: "cold",
        basis: "measured",
        severity: "medium",
        message: `دمای هوا در مهدی‌آباد به ${faNumber(reading.temperature, 0)} درجه رسیده است؛ برای سرمای غیرمعمول آماده باشید.`,
        validUntil,
      });
    } else if (forecastFresh) {
      const today = forecast.payload?.daily?.[0];
      if (today && today.tempMin !== null && today.tempMin <= settings.alertColdThreshold) {
        const endOfDay =
          localTimeToUtc(`${today.date}T23:59`, settings.stationTimezone) ?? validUntil;
        candidates.push({
          category: "cold",
          basis: "forecast",
          severity: today.tempMin <= settings.alertColdThreshold - 3 ? "high" : "medium",
          message: "دمای هوا در ساعات آینده به‌شدت پایین می‌آید؛ لباس گرم فراموش نشود.",
          validUntil: endOfDay > now ? endOfDay : validUntil,
        });
      }
    }
  }

  // ---- 3. Rain / heavy showers (forecast probabilities only) -----------
  if (settings.alertRainEnabled && forecastFresh) {
    const hourly = forecast.payload?.hourly ?? [];
    // Look at the coming `validHours` hours (local strings → UTC).
    let maxProb: number | null = null;
    for (const h of hourly) {
      const utc = localTimeToUtc(h.time, settings.stationTimezone);
      if (!utc) continue;
      const diffH = (utc.getTime() - now.getTime()) / HOUR_MS;
      if (diffH < -1 || diffH > validHours) continue;
      if (h.precipitationProb !== null) {
        maxProb = Math.max(maxProb ?? 0, h.precipitationProb);
      }
    }
    const today = forecast.payload?.daily?.[0];
    const todaySum = today?.precipitationSum ?? null;
    const probTrigger = maxProb !== null && maxProb >= settings.alertRainProbThreshold;
    const amountTrigger =
      todaySum !== null && todaySum >= settings.alertRainAmountThreshold;
    if (probTrigger || amountTrigger) {
      const heavy =
        (maxProb ?? 0) >= 85 || (todaySum ?? 0) >= settings.alertRainAmountThreshold * 1.5;
      candidates.push({
        category: "rain",
        basis: "forecast",
        severity: heavy ? "high" : "medium",
        message: heavy
          ? "احتمال بارندگی شدید و رگبار در مهدی‌آباد طی ساعات آینده افزایش می‌یابد."
          : "احتمال بارندگی در مهدی‌آباد طی ساعات آینده افزایش می‌یابد.",
        validUntil,
      });
    }
  }

  // ---- 4. Strong winds ---------------------------------------------------
  if (settings.alertWindEnabled) {
    if (forecastFresh) {
      const hourly = forecast.payload?.hourly ?? [];
      let maxWind: number | null = null;
      for (const h of hourly) {
        const utc = localTimeToUtc(h.time, settings.stationTimezone);
        if (!utc) continue;
        const diffH = (utc.getTime() - now.getTime()) / HOUR_MS;
        if (diffH < -1 || diffH > validHours) continue;
        if (h.windSpeed !== null) maxWind = Math.max(maxWind ?? 0, h.windSpeed);
      }
      if (maxWind !== null && maxWind >= settings.alertWindThreshold) {
        candidates.push({
          category: "wind",
          basis: "forecast",
          severity: maxWind >= settings.alertWindThreshold * 1.4 ? "high" : "medium",
          message: "وزش باد نسبتاً شدید برای ساعات آینده پیش‌بینی شده است.",
          validUntil,
        });
      }
    }
  }

  // ---- 5. Sudden significant change ------------------------------------
  if (settings.alertSwingEnabled) {
    const currentTemp =
      measuredFresh && reading?.temperature != null
        ? reading.temperature
        : forecastFresh
          ? forecast.payload?.current?.temperature ?? null
          : null;
    if (currentTemp !== null && forecastFresh) {
      const hourly = forecast.payload?.hourly ?? [];
      let futureTemp: number | null = null;
      let futureTime: Date | null = null;
      for (const h of hourly) {
        const utc = localTimeToUtc(h.time, settings.stationTimezone);
        if (!utc) continue;
        const diffH = (utc.getTime() - now.getTime()) / HOUR_MS;
        if (diffH >= 5 && diffH <= 7 && h.temperature !== null) {
          futureTemp = h.temperature;
          futureTime = utc;
          break;
        }
      }
      if (futureTemp !== null && futureTime) {
        const delta = futureTemp - currentTemp;
        if (Math.abs(delta) >= settings.alertSwingThreshold) {
          candidates.push({
            category: "swing",
            basis: "forecast",
            severity: Math.abs(delta) >= settings.alertSwingThreshold * 1.5 ? "high" : "medium",
            message:
              delta > 0
                ? `هوای مهدی‌آباد در ساعات آینده حدود ${faNumber(Math.abs(delta), 0)} درجه گرم‌تر می‌شود.`
                : `هوای مهدی‌آباد در ساعات آینده حدود ${faNumber(Math.abs(delta), 0)} درجه سردتر می‌شود.`,
            validUntil: futureTime > now ? futureTime : validUntil,
          });
        }
      }
    }
  }

  // ---- Persist (dedupe) + return active --------------------------------
  if (candidates.length > 0) {
    const day = tehranDayKey(now);
    await Promise.all(
      candidates.map((c) =>
        db.weatherAlert.upsert({
          where: { dedupeKey: `${c.category}:${c.basis}:${day}` },
          create: {
            category: c.category,
            basis: c.basis,
            severity: c.severity,
            message: c.message,
            dedupeKey: `${c.category}:${c.basis}:${day}`,
            validFrom: now,
            validUntil: c.validUntil,
            isActive: true,
          },
          update: {
            severity: c.severity,
            message: c.message,
            validUntil: c.validUntil,
            isActive: true,
          },
        })
      )
    );
  }

  // Lazy expiry so admin history reflects reality.
  await db.weatherAlert.updateMany({
    where: { isActive: true, validUntil: { lt: now } },
    data: { isActive: false },
  });

  const activeRows = (
    await db.weatherAlert.findMany({
      where: { isActive: true, validUntil: { gt: now } },
      take: 10,
    })
  )
    .sort(bySeverityThenNewest)
    .slice(0, 3);

  return activeRows.map((row) => ({
    category: row.category as AlertCategory,
    basis: row.basis as "measured" | "forecast",
    severity: row.severity as "high" | "medium",
    message: row.message,
    periodLabel: periodLabelUntil(row.validUntil),
    validUntil: row.validUntil.toISOString(),
  }));
}

/** Active alerts + recent history for the admin panel. */
export async function getAdminAlertView(): Promise<{
  active: {
    id: string;
    category: string;
    basis: string;
    severity: string;
    message: string;
    validFrom: string;
    validUntil: string;
  }[];
  history: {
    id: string;
    category: string;
    basis: string;
    severity: string;
    message: string;
    validFrom: string;
    validUntil: string;
    createdAt: string;
  }[];
}> {
  const now = new Date();
  await db.weatherAlert.updateMany({
    where: { isActive: true, validUntil: { lt: now } },
    data: { isActive: false },
  });
  const [activeRowsRaw, historyRowsRaw] = await Promise.all([
    db.weatherAlert.findMany({
      where: { isActive: true, validUntil: { gt: now } },
      take: 20,
    }),
    db.weatherAlert.findMany({
      where: { OR: [{ isActive: false }, { validUntil: { lte: now } }] },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);
  const activeRows = activeRowsRaw.sort(bySeverityThenNewest);
  const historyRows = historyRowsRaw;
  return {
    active: activeRows.map((r) => ({
      id: r.id,
      category: r.category,
      basis: r.basis,
      severity: r.severity,
      message: r.message,
      validFrom: r.validFrom.toISOString(),
      validUntil: r.validUntil.toISOString(),
    })),
    history: historyRows.map((r) => ({
      id: r.id,
      category: r.category,
      basis: r.basis,
      severity: r.severity,
      message: r.message,
      validFrom: r.validFrom.toISOString(),
      validUntil: r.validUntil.toISOString(),
      createdAt: r.createdAt.toISOString(),
    })),
  };
}
