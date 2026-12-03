/**
 * GET /api/admin/stats — dashboard aggregates.
 */
import { db } from "@/lib/db";
import { apiFromError, apiOk } from "@/lib/api/response";
import { requireAdminApi } from "@/lib/auth/guards";
import { ADMIN_PERMISSIONS } from "@/lib/constants";
import { getSettings } from "@/lib/services/settings";
import { getForecast } from "@/lib/services/open-meteo";
import { hasEncryptionKey } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const ctx = await requireAdminApi(req, ADMIN_PERMISSIONS.DASHBOARD_VIEW);
    const settings = await getSettings();

    const since24h = new Date(Date.now() - 24 * 3600_000);
    const since7d = new Date(Date.now() - 7 * 24 * 3600_000);

    const [
      totalReadings,
      readings24h,
      readings7d,
      devices,
      activeKeys,
      totalKeys,
      recentErrors,
      apiRequests24h,
      latestReading,
      pendingSubmissions,
    ] = await Promise.all([
      db.weatherReading.count(),
      db.weatherReading.count({ where: { measuredAt: { gte: since24h } } }),
      db.weatherReading.count({ where: { measuredAt: { gte: since7d } } }),
      db.device.findMany({
        orderBy: { lastReadingAt: "desc" },
        take: 10,
      }),
      db.apiKey.count({ where: { isActive: true, revokedAt: null } }),
      db.apiKey.count(),
      db.systemLog.findMany({
        where: { level: "error", createdAt: { gte: since7d } },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      db.apiUsageLog.count({ where: { createdAt: { gte: since24h } } }),
      db.weatherReading.findFirst({ orderBy: { measuredAt: "desc" } }),
      db.gallerySubmission.count({ where: { status: "pending" } }),
    ]);

    const stationDevice = devices.find(
      (d) => d.deviceId === settings.stationDeviceId
    );
    const onlineThresholdMs = settings.onlineThresholdMinutes * 60_000;
    const stationOnline = Boolean(
      stationDevice &&
        stationDevice.status === "active" &&
        stationDevice.lastReadingAt &&
        Date.now() - stationDevice.lastReadingAt.getTime() < onlineThresholdMs
    );

    const forecast = await getForecast(
      "station",
      settings.stationLatitude,
      settings.stationLongitude,
      settings.stationTimezone
    );

    return apiOk({
      requestedBy: ctx.admin.username,
      site: {
        stationDeviceId: settings.stationDeviceId,
        stationOnline,
        stationDeviceFound: Boolean(stationDevice),
        coordsConfirmed: settings.coordsConfirmed,
        encryptionKeyConfigured: hasEncryptionKey(),
        timezone: settings.stationTimezone,
      },
      database: {
        totalReadings,
        readings24h,
        readings7d,
        firstReadingAt: null,
      },
      devices: devices.map((d) => ({
        deviceId: d.deviceId,
        name: d.name,
        status: d.status,
        isTest: d.isTest,
        hasSecret: Boolean(d.secretEnc),
        lastSeenAt: d.lastSeenAt?.toISOString() ?? null,
        lastReadingAt: d.lastReadingAt?.toISOString() ?? null,
      })),
      latestReading: latestReading
        ? {
            deviceId: latestReading.deviceId,
            temperature: latestReading.temperature,
            humidity: latestReading.humidity,
            pressure: latestReading.pressure,
            measuredAt: latestReading.measuredAt.toISOString(),
          }
        : null,
      forecast: {
        available: forecast.available,
        stale: forecast.stale,
        fetchedAt: forecast.fetchedAt,
        cacheTtlMinutes: settings.forecastCacheTtlMinutes,
      },
      api: {
        activeKeys,
        totalKeys,
        requests24h: apiRequests24h,
      },
      recentErrors: recentErrors.map((e) => ({
        id: e.id,
        category: e.category,
        message: e.message,
        createdAt: e.createdAt.toISOString(),
      })),
      gallery: { pendingSubmissions },
    });
  } catch (err) {
    return apiFromError(err);
  }
}
