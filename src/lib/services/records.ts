/**
 * Mahdiabad weather records service (Feature 2).
 *
 * Every record is computed from ACTUAL archived WeatherReading rows
 * of the configured station device — Open-Meteo forecast values are
 * never mixed in and nothing is hardcoded. Records with insufficient
 * archived data return an explicit `insufficient` marker so the UI
 * can say so honestly.
 */
import { db } from "@/lib/db";
import { getSettings } from "@/lib/services/settings";
import { dateToJalaliParts, jalaliToUtcDate, JALALI_MONTHS } from "@/lib/i18n/jalali";

export interface RecordTile {
  key: string;
  label: string;
  value: string | null; // formatted Persian value (null = unavailable)
  unit: string;
  dateLabel: string | null; // Jalali «۱۲ آذر» of the record
  insufficient: boolean; // not enough archived data yet
}

export interface RecordsView {
  available: boolean;
  tiles: RecordTile[];
  monthLabel: string | null; // e.g. «آذر»
  readingCount: number;
  firstReadingDate: string | null; // Jalali long date of the earliest reading
  isTestData: boolean; // station device is flagged as a test device
}

/** Minimum valid readings before a record may be shown. */
const MIN_READINGS_FOR_RECORD = 20;
/** Minimum readings inside the current month for the monthly average. */
const MIN_READINGS_FOR_MONTHLY_AVG = 6;

/** In-process cache — records change only as new data arrives. */
let cache: { value: RecordsView; expiresAt: number } | null = null;
const CACHE_TTL_MS = 5 * 60_000;

export async function getStationRecords(): Promise<RecordsView> {
  if (cache && cache.expiresAt > Date.now()) return cache.value;

  const settings = await getSettings();
  const deviceId = settings.stationDeviceId;
  const tz = settings.stationTimezone;

  const stationDevice = await db.device.findUnique({
    where: { deviceId },
    select: { isTest: true },
  });

  const [
    totalCount,
    tempMax,
    tempMin,
    humMax,
    humMin,
    firstReading,
  ] = await Promise.all([
    db.weatherReading.count({ where: { deviceId, temperature: { not: null } } }),
    db.weatherReading.findFirst({
      where: { deviceId, temperature: { not: null } },
      orderBy: [{ temperature: "desc" }, { measuredAt: "desc" }],
      select: { temperature: true, measuredAt: true },
    }),
    db.weatherReading.findFirst({
      where: { deviceId, temperature: { not: null } },
      orderBy: [{ temperature: "asc" }, { measuredAt: "desc" }],
      select: { temperature: true, measuredAt: true },
    }),
    db.weatherReading.findFirst({
      where: { deviceId, humidity: { not: null } },
      orderBy: [{ humidity: "desc" }, { measuredAt: "desc" }],
      select: { humidity: true, measuredAt: true },
    }),
    db.weatherReading.findFirst({
      where: { deviceId, humidity: { not: null } },
      orderBy: [{ humidity: "asc" }, { measuredAt: "desc" }],
      select: { humidity: true, measuredAt: true },
    }),
    db.weatherReading.findFirst({
      where: { deviceId },
      orderBy: { measuredAt: "asc" },
      select: { measuredAt: true },
    }),
  ]);

  // Current Jalali month range (Tehran) for the monthly average.
  const nowParts = dateToJalaliParts(new Date(), tz);
  const monthStart = jalaliToUtcDate(nowParts.jy, nowParts.jm, 1, tz, 0, 0);
  const monthAgg = await db.weatherReading.aggregate({
    where: {
      deviceId,
      temperature: { not: null },
      measuredAt: { gte: monthStart },
    },
    _avg: { temperature: true },
    _count: { _all: true },
  });

  const faDay = (d: Date | null | undefined): string | null => {
    if (!d) return null;
    const p = dateToJalaliParts(d, tz);
    const day = String(p.jd).replace(/[0-9]/g, (x) => "۰۱۲۳۴۵۶۷۸۹"[Number(x)]);
    return `${day} ${JALALI_MONTHS[p.jm - 1]}`;
  };
  const faNum = (v: number | null | undefined): string | null => {
    if (v === null || v === undefined || Number.isNaN(v)) return null;
    return String(Math.round(v)).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
  };

  const enoughTemp = totalCount >= MIN_READINGS_FOR_RECORD;
  const humCount = await db.weatherReading.count({
    where: { deviceId, humidity: { not: null } },
  });
  const enoughHum = humCount >= MIN_READINGS_FOR_RECORD;
  const enoughMonth = (monthAgg._count._all ?? 0) >= MIN_READINGS_FOR_MONTHLY_AVG;

  const tiles: RecordTile[] = [
    {
      key: "temp-max",
      label: "بیشترین دما",
      value: enoughTemp ? faNum(tempMax?.temperature ?? null) : null,
      unit: "°",
      dateLabel: enoughTemp ? faDay(tempMax?.measuredAt) : null,
      insufficient: !enoughTemp,
    },
    {
      key: "temp-min",
      label: "کمترین دما",
      value: enoughTemp ? faNum(tempMin?.temperature ?? null) : null,
      unit: "°",
      dateLabel: enoughTemp ? faDay(tempMin?.measuredAt) : null,
      insufficient: !enoughTemp,
    },
    {
      key: "rain-max",
      label: "بیشترین بارش روزانه",
      // The station currently has no rain sensor — no archived daily
      // rainfall exists, so the tile honestly reports insufficient
      // data instead of inventing a value from forecasts.
      value: null,
      unit: "mm",
      dateLabel: null,
      insufficient: true,
    },
    {
      key: "hum-max",
      label: "بیشترین رطوبت",
      value: enoughHum ? faNum(humMax?.humidity ?? null) : null,
      unit: "٪",
      dateLabel: enoughHum ? faDay(humMax?.measuredAt) : null,
      insufficient: !enoughHum,
    },
    {
      key: "hum-min",
      label: "کمترین رطوبت",
      value: enoughHum ? faNum(humMin?.humidity ?? null) : null,
      unit: "٪",
      dateLabel: enoughHum ? faDay(humMin?.measuredAt) : null,
      insufficient: !enoughHum,
    },
    {
      key: "month-avg",
      label: `میانگین دمای ${JALALI_MONTHS[nowParts.jm - 1]}`,
      value: enoughMonth ? faNum(monthAgg._avg.temperature ?? null) : null,
      unit: "°",
      dateLabel: null,
      insufficient: !enoughMonth,
    },
  ];

  const view: RecordsView = {
    available: totalCount > 0,
    tiles,
    monthLabel: JALALI_MONTHS[nowParts.jm - 1],
    readingCount: totalCount,
    firstReadingDate: firstReading
      ? (() => {
          const p = dateToJalaliParts(firstReading.measuredAt, tz);
          return `${String(p.jd).replace(/[0-9]/g, (x) => "۰۱۲۳۴۵۶۷۸۹"[Number(x)])} ${JALALI_MONTHS[p.jm - 1]} ${String(p.jy).replace(/[0-9]/g, (x) => "۰۱۲۳۴۵۶۷۸۹"[Number(x)])}`;
        })()
      : null,
    isTestData: stationDevice?.isTest ?? false,
  };

  cache = { value: view, expiresAt: Date.now() + CACHE_TTL_MS };
  return view;
}

/** Clear the records cache (e.g. after new data arrives). */
export function invalidateRecordsCache(): void {
  cache = null;
}
