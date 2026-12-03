/**
 * Nearby locations CRUD:
 *   GET  /api/admin/locations
 *   POST /api/admin/locations
 *   PATCH /api/admin/locations?id=…
 *   DELETE /api/admin/locations?id=…
 */
import { db } from "@/lib/db";
import { apiFail, apiFromError, apiOk, ERRORS, readJsonBody } from "@/lib/api/response";
import { requireAdminApi } from "@/lib/auth/guards";
import { ADMIN_PERMISSIONS } from "@/lib/constants";
import { locationSchema, locationUpdateSchema } from "@/lib/validation/schemas";
import { logEvent } from "@/lib/services/logs";
import { invalidateForecastCache } from "@/lib/services/open-meteo";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await requireAdminApi(req, ADMIN_PERMISSIONS.LOCATIONS_MANAGE);
    const locations = await db.nearbyLocation.findMany({
      orderBy: { sortOrder: "asc" },
    });
    return apiOk(locations);
  } catch (err) {
    return apiFromError(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireAdminApi(req, ADMIN_PERMISSIONS.LOCATIONS_MANAGE);
    const body = await readJsonBody(req);
    const parsed = locationSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(
        ERRORS.VALIDATION,
        "ورودی‌ها معتبر نیست.",
        422,
        parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
      );
    }
    const exists = await db.nearbyLocation.findUnique({
      where: { slug: parsed.data.slug },
    });
    if (exists) {
      return apiFail(ERRORS.CONFLICT, "این شناسه منطقه قبلاً ثبت شده است.", 409);
    }
    const created = await db.nearbyLocation.create({ data: parsed.data });
    invalidateForecastCache(parsed.data.slug);
    await logEvent("info", "admin", "location created", {
      adminId: ctx.admin.id,
      location: parsed.data.slug,
    });
    return apiOk(created, undefined, 201);
  } catch (err) {
    return apiFromError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await requireAdminApi(req, ADMIN_PERMISSIONS.LOCATIONS_MANAGE);
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) return apiFail(ERRORS.BAD_REQUEST, "شناسه منطقه الزامی است.", 400);
    const body = await readJsonBody(req);
    const parsed = locationUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(ERRORS.VALIDATION, "ورودی‌ها معتبر نیست.", 422);
    }
    const existing = await db.nearbyLocation.findUnique({ where: { id } });
    if (!existing) return apiFail(ERRORS.NOT_FOUND, "منطقه پیدا نشد.", 404);
    if (parsed.data.slug && parsed.data.slug !== existing.slug) {
      const dup = await db.nearbyLocation.findUnique({
        where: { slug: parsed.data.slug },
      });
      if (dup) return apiFail(ERRORS.CONFLICT, "این شناسه منطقه قبلاً ثبت شده است.", 409);
    }
    const updated = await db.nearbyLocation.update({
      where: { id },
      data: parsed.data,
    });
    invalidateForecastCache();
    await logEvent("info", "admin", "location updated", {
      adminId: ctx.admin.id,
      location: updated.slug,
    });
    return apiOk(updated);
  } catch (err) {
    return apiFromError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const ctx = await requireAdminApi(req, ADMIN_PERMISSIONS.LOCATIONS_MANAGE);
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) return apiFail(ERRORS.BAD_REQUEST, "شناسه منطقه الزامی است.", 400);
    const existing = await db.nearbyLocation.findUnique({ where: { id } });
    if (!existing) return apiFail(ERRORS.NOT_FOUND, "منطقه پیدا نشد.", 404);
    await db.nearbyLocation.delete({ where: { id } });
    invalidateForecastCache(existing.slug);
    await logEvent("warn", "admin", "location deleted", {
      adminId: ctx.admin.id,
      location: existing.slug,
    });
    return apiOk({ status: "deleted", id });
  } catch (err) {
    return apiFromError(err);
  }
}
