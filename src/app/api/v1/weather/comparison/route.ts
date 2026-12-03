/**
 * GET /api/v1/weather/comparison
 *
 * Compares the village (local station measurements) with nearby
 * locations (Open-Meteo model data). Each row carries its sourceLabel
 * so consumers can never mistake model data for measurements.
 */
import { apiFromError, apiOk } from "@/lib/api/response";
import { authenticateApiKey } from "@/lib/api/key-auth";
import { getComparison } from "@/lib/services/comparison";
import { API_PERMISSIONS, OPEN_METEO_ATTRIBUTION } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await authenticateApiKey(
      req,
      API_PERMISSIONS.WEATHER_COMPARISON_VIEW,
      false
    );

    const result = await getComparison();
    return apiOk(
      {
        available: result.available,
        allStale: result.allStale,
        fetchedAt: result.fetchedAt,
        rows: result.rows,
      },
      {
        sources: {
          station: "اندازه‌گیری ایستگاه محلی (AHT20 / BMP280)",
          nearby: `پیش‌بینی مدل هواشناسی ${OPEN_METEO_ATTRIBUTION.name}`,
        },
        message: result.allStale
          ? "سرویس پیش‌بینی موقتاً در دسترس نیست؛ آخرین داده کش‌شده نمایش داده می‌شود."
          : undefined,
      }
    );
  } catch (err) {
    return apiFromError(err);
  }
}
