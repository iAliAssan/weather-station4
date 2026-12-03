/**
 * GET /api/site/charts?range=24h|7d|30d
 *
 * Internal (site-only) data endpoint used by the interactive chart
 * components for range switching. Returns the same data the server
 * renders; rate limited per IP. This is intentionally separate from
 * the versioned public API (/api/v1/...) which requires an API key.
 */
import { apiFail, apiFromError, apiOk, ERRORS } from "@/lib/api/response";
import { rateLimit } from "@/lib/api/rate-limit";
import { getClientIp } from "@/lib/api/client-ip";
import { getChartSeries, type TimeRange } from "@/lib/services/weather";
import { getSettings } from "@/lib/services/settings";

export const dynamic = "force-dynamic";

const RANGES: TimeRange[] = ["24h", "7d", "30d"];

export async function GET(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = rateLimit(`site-charts:${ip}`, 60, 60_000);
    if (!rl.allowed) {
      return apiFail(
        ERRORS.RATE_LIMITED,
        "تعداد درخواست‌ها بیش از حد مجاز است. لطفاً کمی صبر کنید.",
        429
      );
    }
    const url = new URL(req.url);
    const range = (url.searchParams.get("range") ?? "24h") as TimeRange;
    if (!RANGES.includes(range)) {
      return apiFail(ERRORS.VALIDATION, "بازه زمانی معتبر نیست.", 422);
    }
    const [series, settings] = await Promise.all([
      getChartSeries(range),
      getSettings(),
    ]);
    return apiOk(
      {
        range,
        timezone: settings.stationTimezone,
        series: series.map((p) => ({
          time: p.time.toISOString(),
          temperature: p.temperature,
          humidity: p.humidity,
          pressure: p.pressure,
        })),
      },
      {
        source: "اندازه‌گیری ایستگاه محلی (AHT20 / BMP280)",
      }
    );
  } catch (err) {
    return apiFromError(err);
  }
}
