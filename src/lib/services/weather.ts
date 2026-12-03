/**
 * Weather readings service — optimized queries for the public pages.
 *
 * All timestamps are UTC in the database; timezone conversion happens
 * at display time (see src/lib/i18n).
 * Ambient temperature and humidity come exclusively from the AHT20
 * sensor; pressure from BMP280. The BMP280 chip temperature is never
 * exposed as ambient temperature (it is not even ingested).
 */
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/services/settings";

export interface StationStatus {
  online: boolean;
  lastReadingAt: Date | null;
  lastSeenAt: Date | null;
  deviceName: string | null;
  isTestDevice: boolean;
  deviceId: string;
}

export interface CurrentReading {
  temperature: number | null;
  humidity: number | null;
  pressure: number | null;
  measuredAt: Date;
  receivedAt: Date;
  source: string;
}

export interface ReadingPoint {
  time: Date;
  temperature: number | null;
  humidity: number | null;
  pressure: number | null;
}

export interface HistoryPage {
  items: {
    id: string;
    deviceId: string;
    temperature: number | null;
    humidity: number | null;
    pressure: number | null;
    measuredAt: Date;
    receivedAt: Date;
    source: string;
  }[];
  total: number;
  page: number;
  pageSize: number;
}

/** Latest reading of the configured station device. */
export async function getCurrentReading(): Promise<{
  reading: CurrentReading | null;
  status: StationStatus;
}> {
  const settings = await getSettings();
  const device = await db.device.findUnique({
    where: { deviceId: settings.stationDeviceId },
  });

  const thresholdMs = settings.onlineThresholdMinutes * 60_000;
  const status: StationStatus = {
    online: false,
    lastReadingAt: device?.lastReadingAt ?? null,
    lastSeenAt: device?.lastSeenAt ?? null,
    deviceName: device?.name ?? null,
    isTestDevice: device?.isTest ?? true,
    deviceId: settings.stationDeviceId,
  };
  if (device) {
    status.isTestDevice = device.isTest;
    status.online =
      device.status === "active" &&
      device.lastReadingAt !== null &&
      Date.now() - device.lastReadingAt.getTime() < thresholdMs;
  }

  const latest = await db.weatherReading.findFirst({
    where: { deviceId: settings.stationDeviceId },
    orderBy: { measuredAt: "desc" },
  });
  if (!latest) {
    return { reading: null, status };
  }
  return {
    reading: {
      temperature: latest.temperature,
      humidity: latest.humidity,
      pressure: latest.pressure,
      measuredAt: latest.measuredAt,
      receivedAt: latest.receivedAt,
      source: latest.source,
    },
    status,
  };
}

/** Previous reading before a given time (for change indicators). */
export async function getPreviousReading(
  before: Date
): Promise<CurrentReading | null> {
  const settings = await getSettings();
  const prev = await db.weatherReading.findFirst({
    where: { deviceId: settings.stationDeviceId, measuredAt: { lt: before } },
    orderBy: { measuredAt: "desc" },
  });
  if (!prev) return null;
  return {
    temperature: prev.temperature,
    humidity: prev.humidity,
    pressure: prev.pressure,
    measuredAt: prev.measuredAt,
    receivedAt: prev.receivedAt,
    source: prev.source,
  };
}

export type TimeRange = "24h" | "7d" | "30d";

/** Chart series for a time range, downsampled to at most ~300 points. */
export async function getChartSeries(range: TimeRange): Promise<ReadingPoint[]> {
  const settings = await getSettings();
  const hours = range === "24h" ? 24 : range === "7d" ? 168 : 720;
  const since = new Date(Date.now() - hours * 3600_000);

  const rows = await db.weatherReading.findMany({
    where: {
      deviceId: settings.stationDeviceId,
      measuredAt: { gte: since },
    },
    orderBy: { measuredAt: "asc" },
    select: {
      measuredAt: true,
      temperature: true,
      humidity: true,
      pressure: true,
    },
  });

  // Per-range point budgets keep the drawn curve smooth and light
  // (reference style) instead of plotting every raw reading:
  // 24h → hourly points, 7d → ~3-hourly, 30d → ~8-hourly.
  const maxPoints = range === "24h" ? 26 : range === "7d" ? 60 : 90;
  if (rows.length <= maxPoints) {
    return rows.map((r) => ({
      time: r.measuredAt,
      temperature: r.temperature,
      humidity: r.humidity,
      pressure: r.pressure,
    }));
  }
  const step = Math.ceil(rows.length / maxPoints);
  const out: ReadingPoint[] = [];
  for (let i = 0; i < rows.length; i += step) {
    const slice = rows.slice(i, i + step);
    const avg = (vals: (number | null)[]): number | null => {
      const valid = vals.filter((v): v is number => v !== null);
      if (valid.length === 0) return null;
      return valid.reduce((a, b) => a + b, 0) / valid.length;
    };
    out.push({
      time: slice[slice.length - 1].measuredAt,
      temperature: avg(slice.map((r) => r.temperature)),
      humidity: avg(slice.map((r) => r.humidity)),
      pressure: avg(slice.map((r) => r.pressure)),
    });
  }
  return out;
}

/** Aggregates for a given day range (history page summary). */
export async function getRangeSummary(
  from: Date,
  to: Date
): Promise<{
  count: number;
  tempMin: number | null;
  tempMax: number | null;
  humidityMin: number | null;
  humidityMax: number | null;
  pressureMin: number | null;
  pressureMax: number | null;
}> {
  const settings = await getSettings();
  const agg = await db.weatherReading.aggregate({
    where: {
      deviceId: settings.stationDeviceId,
      measuredAt: { gte: from, lte: to },
    },
    _count: { _all: true },
    _min: {
      temperature: true,
      humidity: true,
      pressure: true,
    },
    _max: {
      temperature: true,
      humidity: true,
      pressure: true,
    },
  });
  return {
    count: agg._count._all,
    tempMin: agg._min.temperature ?? null,
    tempMax: agg._max.temperature ?? null,
    humidityMin: agg._min.humidity ?? null,
    humidityMax: agg._max.humidity ?? null,
    pressureMin: agg._min.pressure ?? null,
    pressureMax: agg._max.pressure ?? null,
  };
}

/** Paginated readings for the history page / API. */
export async function getHistoryPage(params: {
  from: Date;
  to: Date;
  page: number;
  pageSize: number;
  deviceId?: string;
  order?: "asc" | "desc";
}): Promise<HistoryPage> {
  const settings = await getSettings();
  const where: Prisma.WeatherReadingWhereInput = {
    deviceId: params.deviceId ?? settings.stationDeviceId,
    measuredAt: { gte: params.from, lte: params.to },
  };
  const total = await db.weatherReading.count({ where });
  const items = await db.weatherReading.findMany({
    where,
    orderBy: { measuredAt: params.order === "asc" ? "asc" : "desc" },
    skip: (params.page - 1) * params.pageSize,
    take: params.pageSize,
  });
  return {
    items: items.map((r) => ({
      id: r.id,
      deviceId: r.deviceId,
      temperature: r.temperature,
      humidity: r.humidity,
      pressure: r.pressure,
      measuredAt: r.measuredAt,
      receivedAt: r.receivedAt,
      source: r.source,
    })),
    total,
    page: params.page,
    pageSize: params.pageSize,
  };
}
