/**
 * GET /api/v1/weather/history
 *
 * Query parameters:
 *   from, to   — ISO 8601 dates (default: last 7 days)
 *   range      — 24h | 7d | 30d (alternative to from/to)
 *   page       — 1-based page number (default 1)
 *   pageSize   — 1..200 (default 50)
 *   order      — asc | desc (default desc)
 *   series     — when set, returns a downsampled chart series instead
 *                of the paginated table
 *
 * The query window is capped (max 366 days) to protect the database.
 */
import { apiFail, apiFromError, apiOk, ERRORS } from "@/lib/api/response";
import { authenticateApiKey } from "@/lib/api/key-auth";
import {
  getChartSeries,
  getHistoryPage,
  getRangeSummary,
} from "@/lib/services/weather";
import { historyQuerySchema } from "@/lib/validation/schemas";
import { API_PERMISSIONS, SENSOR_SOURCES } from "@/lib/constants";

export const dynamic = "force-dynamic";

const MAX_WINDOW_DAYS = 366;

export async function GET(req: Request) {
  try {
    await authenticateApiKey(
      req,
      API_PERMISSIONS.WEATHER_HISTORY_VIEW,
      false
    );

    const url = new URL(req.url);
    const parsed = historyQuerySchema.safeParse({
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
      range: url.searchParams.get("range") ?? undefined,
      page: url.searchParams.get("page") ?? undefined,
      pageSize: url.searchParams.get("pageSize") ?? undefined,
      order: url.searchParams.get("order") ?? undefined,
    });
    if (!parsed.success) {
      return apiFail(
        ERRORS.VALIDATION,
        "پارامترهای درخواست معتبر نیست.",
        422,
        parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
      );
    }
    const q = parsed.data;

    let from: Date;
    let to: Date;
    if (q.range) {
      to = new Date();
      from = new Date(
        to.getTime() -
          (q.range === "24h" ? 24 : q.range === "7d" ? 168 : 720) * 3600_000
      );
    } else {
      from = q.from ? new Date(q.from) : new Date(Date.now() - 7 * 86_400_000);
      to = q.to ? new Date(q.to) : new Date();
    }
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      return apiFail(ERRORS.VALIDATION, "بازه زمانی معتبر نیست.", 422);
    }
    if (to.getTime() - from.getTime() > MAX_WINDOW_DAYS * 86_400_000) {
      return apiFail(
        ERRORS.VALIDATION,
        `بازه درخواست نمی‌تواند بیش از ${MAX_WINDOW_DAYS} روز باشد.`,
        422
      );
    }
    if (to.getTime() < from.getTime()) {
      return apiFail(ERRORS.VALIDATION, "زمان شروع باید قبل از زمان پایان باشد.", 422);
    }

    if (url.searchParams.get("series")) {
      const series =
        q.range === "24h" || q.range === "7d" || q.range === "30d"
          ? await getChartSeries(q.range)
          : [];
      return apiOk({
        from: from.toISOString(),
        to: to.toISOString(),
        series: series.map((p) => ({
          time: p.time.toISOString(),
          temperature: p.temperature,
          humidity: p.humidity,
          pressure: p.pressure,
        })),
      });
    }

    const page = q.page ?? 1;
    const pageSize = q.pageSize ?? 50;
    const [result, summary] = await Promise.all([
      getHistoryPage({
        from,
        to,
        page,
        pageSize,
        order: q.order ?? "desc",
      }),
      getRangeSummary(from, to),
    ]);

    return apiOk(
      {
        from: from.toISOString(),
        to: to.toISOString(),
        items: result.items,
        summary,
      },
      {
        page: result.page,
        pageSize: result.pageSize,
        total: result.total,
        totalPages: Math.max(1, Math.ceil(result.total / result.pageSize)),
        sources: {
          temperature: `سنسور ${SENSOR_SOURCES.TEMPERATURE}`,
          humidity: `سنسور ${SENSOR_SOURCES.HUMIDITY}`,
          pressure: `سنسور ${SENSOR_SOURCES.PRESSURE}`,
        },
      }
    );
  } catch (err) {
    return apiFromError(err);
  }
}
