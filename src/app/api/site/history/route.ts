/**
 * GET /api/site/history
 *
 * Internal (site-only) endpoint for the history page: summary,
 * chart series and paginated readings. Rate limited per IP.
 * (External consumers use /api/v1/weather/history with an API key.)
 */
import { apiFail, apiFromError, apiOk, ERRORS } from "@/lib/api/response";
import { rateLimit } from "@/lib/api/rate-limit";
import { getClientIp } from "@/lib/api/client-ip";
import {
  getHistoryPage,
  getRangeSummary,
} from "@/lib/services/weather";
import { getSettings } from "@/lib/services/settings";
import { z } from "zod";

export const dynamic = "force-dynamic";

const MAX_WINDOW_DAYS = 366;

const querySchema = z.object({
  from: z.string().min(4),
  to: z.string().min(4),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
  order: z.enum(["asc", "desc"]).optional(),
});

export async function GET(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = rateLimit(`site-history:${ip}`, 60, 60_000);
    if (!rl.allowed) {
      return apiFail(ERRORS.RATE_LIMITED, "تعداد درخواست‌ها بیش از حد مجاز است.", 429);
    }

    const url = new URL(req.url);
    const parsed = querySchema.safeParse({
      from: url.searchParams.get("from") ?? "",
      to: url.searchParams.get("to") ?? "",
      page: url.searchParams.get("page") ?? undefined,
      pageSize: url.searchParams.get("pageSize") ?? undefined,
      order: url.searchParams.get("order") ?? undefined,
    });
    if (!parsed.success) {
      return apiFail(ERRORS.VALIDATION, "پارامترهای درخواست معتبر نیست.", 422);
    }
    const q = parsed.data;

    const from = new Date(q.from);
    const to = new Date(q.to);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      return apiFail(ERRORS.VALIDATION, "بازه زمانی معتبر نیست.", 422);
    }
    if (to.getTime() < from.getTime()) {
      return apiFail(ERRORS.VALIDATION, "زمان شروع باید قبل از زمان پایان باشد.", 422);
    }
    if (to.getTime() - from.getTime() > MAX_WINDOW_DAYS * 86_400_000) {
      return apiFail(
        ERRORS.VALIDATION,
        `بازه درخواست نمی‌تواند بیش از ${MAX_WINDOW_DAYS} روز باشد.`,
        422
      );
    }

    const [settings, summary] = await Promise.all([
      getSettings(),
      getRangeSummary(from, to),
    ]);

    const page = q.page ?? 1;
    const pageSize = q.pageSize ?? 24;
    const result = await getHistoryPage({
      from,
      to,
      page,
      pageSize,
      order: q.order ?? "desc",
    });

    return apiOk(
      {
        summary,
        timezone: settings.stationTimezone,
        items: result.items,
      },
      {
        page: result.page,
        pageSize: result.pageSize,
        total: result.total,
        totalPages: Math.max(1, Math.ceil(result.total / result.pageSize)),
      }
    );
  } catch (err) {
    return apiFromError(err);
  }
}
