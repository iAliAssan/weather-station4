/**
 * GET /api/v1/weather/forecast
 *
 * Forecast for the village from Open-Meteo (model data), cached on the
 * server. Every response is labelled with its source and fetch time;
 * `stale: true` means the upstream API is currently unreachable and
 * the last valid cached forecast is being served.
 */
import { apiFromError, apiOk } from "@/lib/api/response";
import { authenticateApiKey } from "@/lib/api/key-auth";
import { getForecast } from "@/lib/services/open-meteo";
import { getSettings } from "@/lib/services/settings";
import { API_PERMISSIONS, OPEN_METEO_ATTRIBUTION } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await authenticateApiKey(
      req,
      API_PERMISSIONS.WEATHER_FORECAST_VIEW,
      false
    );

    const settings = await getSettings();
    const result = await getForecast(
      "station",
      settings.stationLatitude,
      settings.stationLongitude,
      settings.stationTimezone
    );

    if (!result.available || !result.payload) {
      return apiOk(
        {
          available: false,
          current: null,
          hourly: [],
          daily: [],
          fetchedAt: null,
        },
        {
          source: "Open-Meteo",
          stale: false,
          message:
            "سرویس پیش‌بینی هوا در حال حاضر در دسترس نیست و داده کش‌شده‌ای وجود ندارد.",
        }
      );
    }

    const { payload } = result;
    return apiOk(
      {
        available: true,
        current: payload.current,
        hourly: payload.hourly.slice(0, 48),
        daily: payload.daily,
        timezone: payload.timezone,
        fetchedAt: result.fetchedAt,
      },
      {
        source: "پیش‌بینی مدل هواشناسی Open-Meteo",
        stale: result.stale,
        attribution: `${OPEN_METEO_ATTRIBUTION.name} (${OPEN_METEO_ATTRIBUTION.url})`,
        cacheTtlMinutes: settings.forecastCacheTtlMinutes,
        message: result.stale
          ? "سرویس پیش‌بینی موقتاً در دسترس نیست؛ آخرین داده معتبر نمایش داده می‌شود."
          : undefined,
      }
    );
  } catch (err) {
    return apiFromError(err);
  }
}
