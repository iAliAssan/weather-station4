/**
 * GET /api/admin/logs — system logs with filters.
 */
import { db } from "@/lib/db";
import { apiFail, apiFromError, apiOk, ERRORS } from "@/lib/api/response";
import { requireAdminApi } from "@/lib/auth/guards";
import { ADMIN_PERMISSIONS, LOG_CATEGORIES, LOG_LEVELS } from "@/lib/constants";
import { z } from "zod";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  level: z.enum(LOG_LEVELS).optional(),
  category: z.enum(LOG_CATEGORIES).optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
  pageSize: z.coerce.number().int().min(1).max(200).optional(),
});

export async function GET(req: Request) {
  try {
    await requireAdminApi(req, ADMIN_PERMISSIONS.LOGS_VIEW);
    const url = new URL(req.url);
    const parsed = querySchema.safeParse({
      level: url.searchParams.get("level") ?? undefined,
      category: url.searchParams.get("category") ?? undefined,
      page: url.searchParams.get("page") ?? undefined,
      pageSize: url.searchParams.get("pageSize") ?? undefined,
    });
    if (!parsed.success) {
      return apiFail(ERRORS.VALIDATION, "پارامترها معتبر نیست.", 422);
    }
    const { level, category, page = 1, pageSize = 30 } = parsed.data;
    const where = {
      ...(level ? { level } : {}),
      ...(category ? { category } : {}),
    };
    const [items, total] = await Promise.all([
      db.systemLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      db.systemLog.count({ where }),
    ]);
    return apiOk(
      items.map((l) => ({
        id: l.id,
        level: l.level,
        category: l.category,
        message: l.message,
        details: l.details,
        adminId: l.adminId,
        createdAt: l.createdAt.toISOString(),
      })),
      {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      }
    );
  } catch (err) {
    return apiFromError(err);
  }
}
