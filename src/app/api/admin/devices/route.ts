/**
 * Device management (admin):
 *   GET   /api/admin/devices
 *   POST  /api/admin/devices        — register a device; generates and
 *                                     returns an HMAC secret ONCE
 *   PATCH /api/admin/devices?id=…   — update / rotate secret
 */
import { db } from "@/lib/db";
import { apiFail, apiFromError, apiOk, ERRORS, readJsonBody } from "@/lib/api/response";
import { requireAdminApi } from "@/lib/auth/guards";
import { ADMIN_PERMISSIONS } from "@/lib/constants";
import { deviceCreateSchema, deviceUpdateSchema } from "@/lib/validation/schemas";
import { encryptSecret, generateDeviceSecret } from "@/lib/crypto";
import { hasEncryptionKey } from "@/lib/env";
import { logEvent } from "@/lib/services/logs";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await requireAdminApi(req, ADMIN_PERMISSIONS.WEATHER_VIEW);
    const devices = await db.device.findMany({
      orderBy: { createdAt: "asc" },
    });
    return apiOk(
      devices.map((d) => ({
        deviceId: d.deviceId,
        name: d.name,
        description: d.description,
        status: d.status,
        isTest: d.isTest,
        hasSecret: Boolean(d.secretEnc),
        secretHint: d.secretHint,
        secretUpdatedAt: d.secretUpdatedAt?.toISOString() ?? null,
        firmware: d.firmware,
        notes: d.notes,
        lastSeenAt: d.lastSeenAt?.toISOString() ?? null,
        lastReadingAt: d.lastReadingAt?.toISOString() ?? null,
        createdAt: d.createdAt.toISOString(),
      }))
    );
  } catch (err) {
    return apiFromError(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireAdminApi(req, ADMIN_PERMISSIONS.WEATHER_EDIT);
    if (!hasEncryptionKey()) {
      return apiFail(
        ERRORS.SERVICE_UNAVAILABLE,
        "متغیر محیطی ENCRYPTION_KEY تنظیم نشده است؛ ساخت اعتبارنامه دستگاه غیرفعال است.",
        503
      );
    }
    const body = await readJsonBody(req);
    const parsed = deviceCreateSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(
        ERRORS.VALIDATION,
        "ورودی‌ها معتبر نیست.",
        422,
        parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
      );
    }
    const data = parsed.data;
    const dup = await db.device.findUnique({ where: { deviceId: data.deviceId } });
    if (dup) {
      return apiFail(ERRORS.CONFLICT, "این شناسه دستگاه قبلاً ثبت شده است.", 409);
    }
    const secret = generateDeviceSecret();
    const created = await db.device.create({
      data: {
        deviceId: data.deviceId,
        name: data.name,
        description: data.description ?? null,
        status: data.status ?? "active",
        isTest: data.isTest ?? false,
        secretEnc: await encryptSecret(secret),
        secretHint: secret.slice(-4),
        secretUpdatedAt: new Date(),
      },
    });
    await logEvent("info", "admin", "device registered", {
      adminId: ctx.admin.id,
      deviceId: created.deviceId,
    });
    return apiOk(
      {
        deviceId: created.deviceId,
        name: created.name,
        hmacSecret: secret,
      },
      {
        warning:
          "این رمز مشترک HMAC فقط یک‌بار نمایش داده می‌شود. آن را در پیکربندی دستگاه قرار دهید و در جای امن نگه دارید.",
      },
      201
    );
  } catch (err) {
    return apiFromError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await requireAdminApi(req, ADMIN_PERMISSIONS.WEATHER_EDIT);
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) return apiFail(ERRORS.BAD_REQUEST, "شناسه دستگاه الزامی است.", 400);
    const body = await readJsonBody(req);
    const parsed = deviceUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(ERRORS.VALIDATION, "ورودی‌ها معتبر نیست.", 422);
    }
    const existing = await db.device.findUnique({ where: { deviceId: id } });
    if (!existing) return apiFail(ERRORS.NOT_FOUND, "دستگاه پیدا نشد.", 404);

    const data = parsed.data;
    const changes: Record<string, unknown> = {};
    if (data.name !== undefined) changes.name = data.name;
    if (data.description !== undefined) changes.description = data.description;
    if (data.status !== undefined) changes.status = data.status;
    if (data.isTest !== undefined) changes.isTest = data.isTest;
    if (data.firmware !== undefined) changes.firmware = data.firmware;
    if (data.notes !== undefined) changes.notes = data.notes;

    let newSecret: string | null = null;
    if (data.rotateSecret) {
      if (!hasEncryptionKey()) {
        return apiFail(
          ERRORS.SERVICE_UNAVAILABLE,
          "ENCRYPTION_KEY تنظیم نشده است؛ چرخش رمز غیرفعال است.",
          503
        );
      }
      newSecret = generateDeviceSecret();
      changes.secretEnc = await encryptSecret(newSecret);
      changes.secretHint = newSecret.slice(-4);
      changes.secretUpdatedAt = new Date();
    }

    await db.device.update({ where: { deviceId: id }, data: changes });
    await logEvent("info", "admin", "device updated", {
      adminId: ctx.admin.id,
      deviceId: id,
      rotated: Boolean(newSecret),
    });
    return apiOk({
      message: newSecret
        ? "رمز جدید تولید شد. رمز قبلی دیگر معتبر نیست."
        : "تغییرات دستگاه ذخیره شد.",
      ...(newSecret ? { hmacSecret: newSecret } : {}),
    });
  } catch (err) {
    return apiFromError(err);
  }
}
