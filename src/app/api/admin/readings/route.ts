/**
 * Admin readings management:
 *   GET    /api/admin/readings        — search/filter history
 *   PATCH  /api/admin/readings        — correct a reading (logged)
 *   DELETE /api/admin/readings?id=…   — delete a reading (logged)
 */
import { db } from "@/lib/db";
import { apiFail, apiFromError, apiOk, ERRORS, readJsonBody } from "@/lib/api/response";
import { requireAdminApi } from "@/lib/auth/guards";
import { ADMIN_PERMISSIONS } from "@/lib/constants";
import { logEvent } from "@/lib/services/logs";
import { z } from "zod";

export const dynamic = "force-dynamic";

const listQuerySchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  deviceId: z.string().optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
  pageSize: z.coerce.number().int().min(1).max(200).optional(),
  invalid: z.enum(["only", "exclude", "all"]).optional(),
});

export async function GET(req: Request) {
  try {
    await requireAdminApi(req, ADMIN_PERMISSIONS.WEATHER_VIEW);
    const url = new URL(req.url);
    const parsed = listQuerySchema.safeParse({
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
      deviceId: url.searchParams.get("deviceId") ?? undefined,
      page: url.searchParams.get("page") ?? undefined,
      pageSize: url.searchParams.get("pageSize") ?? undefined,
      invalid: url.searchParams.get("invalid") ?? undefined,
    });
    if (!parsed.success) {
      return apiFail(ERRORS.VALIDATION, "پارامترها معتبر نیست.", 422);
    }
    const q = parsed.data;
    const from = q.from ? new Date(q.from) : new Date(Date.now() - 7 * 86_400_000);
    const to = q.to ? new Date(q.to) : new Date();
    const page = q.page ?? 1;
    const pageSize = q.pageSize ?? 30;

    const where = {
      measuredAt: { gte: from, lte: to },
      ...(q.deviceId ? { deviceId: q.deviceId } : {}),
    };
    const [items, total, devices] = await Promise.all([
      db.weatherReading.findMany({
        where,
        orderBy: { measuredAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      db.weatherReading.count({ where }),
      db.device.findMany({
        select: { deviceId: true, name: true, isTest: true },
      }),
    ]);

    return apiOk(
      {
        items,
        devices,
      },
      { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) }
    );
  } catch (err) {
    return apiFromError(err);
  }
}

const patchSchema = z.object({
  id: z.string().min(1),
  temperature: z.number().min(-50).max(70).nullable().optional(),
  humidity: z.number().min(0).max(100).nullable().optional(),
  pressure: z.number().min(300).max(1100).nullable().optional(),
  note: z.string().max(500).optional(),
});

export async function PATCH(req: Request) {
  try {
    const ctx = await requireAdminApi(req, ADMIN_PERMISSIONS.WEATHER_EDIT);
    const body = await readJsonBody(req);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(ERRORS.VALIDATION, "ورودی‌ها معتبر نیست.", 422);
    }
    const { id, ...changes } = parsed.data;
    const existing = await db.weatherReading.findUnique({ where: { id } });
    if (!existing) {
      return apiFail(ERRORS.NOT_FOUND, "رکورد پیدا نشد.", 404);
    }
    const updated = await db.weatherReading.update({
      where: { id },
      data: {
        ...(changes.temperature !== undefined ? { temperature: changes.temperature } : {}),
        ...(changes.humidity !== undefined ? { humidity: changes.humidity } : {}),
        ...(changes.pressure !== undefined ? { pressure: changes.pressure } : {}),
        ...(changes.note !== undefined ? { note: changes.note } : {}),
      },
    });
    await logEvent("info", "admin", "reading corrected", {
      adminId: ctx.admin.id,
      readingId: id,
      before: {
        temperature: existing.temperature,
        humidity: existing.humidity,
        pressure: existing.pressure,
      },
      after: changes,
    });
    return apiOk(updated);
  } catch (err) {
    return apiFromError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const ctx = await requireAdminApi(req, ADMIN_PERMISSIONS.WEATHER_EDIT);
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) {
      return apiFail(ERRORS.BAD_REQUEST, "شناسه رکورد الزامی است.", 400);
    }
    const existing = await db.weatherReading.findUnique({ where: { id } });
    if (!existing) {
      return apiFail(ERRORS.NOT_FOUND, "رکورد پیدا نشد.", 404);
    }
    await db.weatherReading.delete({ where: { id } });
    await logEvent("warn", "admin", "reading deleted", {
      adminId: ctx.admin.id,
      readingId: id,
      record: {
        deviceId: existing.deviceId,
        measuredAt: existing.measuredAt.toISOString(),
        temperature: existing.temperature,
        humidity: existing.humidity,
        pressure: existing.pressure,
      },
    });
    return apiOk({ status: "deleted", id });
  } catch (err) {
    return apiFromError(err);
  }
}
