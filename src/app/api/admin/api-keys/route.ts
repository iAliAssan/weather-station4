/**
 * API key management (permission: apikeys.manage):
 *   GET   /api/admin/api-keys
 *   POST  /api/admin/api-keys       — returns the full key exactly ONCE
 *   PATCH /api/admin/api-keys?id=…  — edit / enable / disable / revoke
 *
 * Only key hashes are persisted; recovery of the full key from the
 * database is impossible by design.
 */
import { db } from "@/lib/db";
import { apiFail, apiFromError, apiOk, ERRORS, readJsonBody } from "@/lib/api/response";
import { requireAdminApi } from "@/lib/auth/guards";
import { ADMIN_PERMISSIONS, API_PERMISSIONS } from "@/lib/constants";
import { apiKeyCreateSchema, apiKeyUpdateSchema } from "@/lib/validation/schemas";
import { generateApiKey } from "@/lib/api/api-key";
import { logEvent } from "@/lib/services/logs";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await requireAdminApi(req, ADMIN_PERMISSIONS.APIKEYS_MANAGE);
    const keys = await db.apiKey.findMany({
      include: {
        permissions: { include: { permission: true } },
        createdBy: { select: { username: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    const availablePermissions = await db.permission.findMany({
      where: { category: "api" },
      orderBy: { sortOrder: "asc" },
    });
    return apiOk({
      keys: keys.map((k) => ({
        id: k.id,
        name: k.name,
        description: k.description,
        kind: k.kind,
        keyPrefix: k.keyPrefix,
        isActive: k.isActive && !k.revokedAt,
        revokedAt: k.revokedAt?.toISOString() ?? null,
        expiresAt: k.expiresAt?.toISOString() ?? null,
        rateLimitPerMinute: k.rateLimitPerMinute,
        rateLimitPerDay: k.rateLimitPerDay,
        requestCount: k.requestCount,
        lastUsedAt: k.lastUsedAt?.toISOString() ?? null,
        permissions: k.permissions.map((p) => p.permission.key),
        createdBy: k.createdBy?.username ?? null,
        createdAt: k.createdAt.toISOString(),
      })),
      availablePermissions,
    });
  } catch (err) {
    return apiFromError(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireAdminApi(req, ADMIN_PERMISSIONS.APIKEYS_MANAGE);
    const body = await readJsonBody(req);
    const parsed = apiKeyCreateSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(
        ERRORS.VALIDATION,
        "ورودی‌ها معتبر نیست.",
        422,
        parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
      );
    }
    const data = parsed.data;

    // Validate permission keys
    const perms = await db.permission.findMany({
      where: { category: "api" },
    });
    const validKeys = new Set(perms.map((p) => p.key));
    const invalid = data.permissions.filter((p) => !validKeys.has(p));
    if (invalid.length > 0) {
      return apiFail(
        ERRORS.VALIDATION,
        "برخی مجوزهای انتخابی معتبر نیست.",
        422,
        { invalid }
      );
    }

    const generated = await generateApiKey();
    const created = await db.apiKey.create({
      data: {
        name: data.name,
        description: data.description ?? null,
        kind: data.kind,
        keyPrefix: generated.keyPrefix,
        keyHash: generated.keyHash,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
        rateLimitPerMinute: data.rateLimitPerMinute ?? 60,
        rateLimitPerDay: data.rateLimitPerDay ?? 10_000,
        createdById: ctx.admin.id,
        permissions: {
          create: data.permissions.map((key) => ({
            permission: { connect: { key } },
          })),
        },
      },
    });

    await logEvent("info", "admin", "api key created", {
      adminId: ctx.admin.id,
      keyId: created.id,
      keyPrefix: generated.keyPrefix,
      permissions: data.permissions,
    });

    // The full key is returned EXACTLY ONCE and never stored in plaintext.
    return apiOk(
      {
        id: created.id,
        name: created.name,
        keyPrefix: generated.keyPrefix,
        fullKey: generated.fullKey,
        permissions: data.permissions,
        expiresAt: created.expiresAt?.toISOString() ?? null,
      },
      {
        warning:
          "این کلید فقط یک‌بار نمایش داده می‌شود. آن را در جای امن ذخیره کنید؛ بازیابی آن از سرور ممکن نیست.",
      },
      201
    );
  } catch (err) {
    return apiFromError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await requireAdminApi(req, ADMIN_PERMISSIONS.APIKEYS_MANAGE);
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) return apiFail(ERRORS.BAD_REQUEST, "شناسه کلید الزامی است.", 400);
    const body = await readJsonBody(req);
    const parsed = apiKeyUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(ERRORS.VALIDATION, "ورودی‌ها معتبر نیست.", 422);
    }
    const existing = await db.apiKey.findUnique({
      where: { id },
      include: { permissions: true },
    });
    if (!existing) return apiFail(ERRORS.NOT_FOUND, "کلید پیدا نشد.", 404);
    if (existing.revokedAt) {
      return apiFail(
        ERRORS.CONFLICT,
        "کلید لغوشده قابل ویرایش نیست؛ کلید جدید بسازید.",
        409
      );
    }

    const data = parsed.data;
    const changes: Record<string, unknown> = {};
    if (data.name !== undefined) changes.name = data.name;
    if (data.description !== undefined) changes.description = data.description;
    if (data.isActive !== undefined) changes.isActive = data.isActive;
    if (data.revoked === true) {
      changes.revokedAt = new Date();
      changes.isActive = false;
    }
    if (data.expiresAt !== undefined) {
      changes.expiresAt = data.expiresAt ? new Date(data.expiresAt) : null;
    }
    if (data.rateLimitPerMinute !== undefined)
      changes.rateLimitPerMinute = data.rateLimitPerMinute;
    if (data.rateLimitPerDay !== undefined)
      changes.rateLimitPerDay = data.rateLimitPerDay;

    await db.apiKey.update({ where: { id }, data: changes });

    if (data.permissions) {
      const perms = await db.permission.findMany({
        where: { category: "api" },
      });
      const validKeys = new Set(perms.map((p) => p.key));
      const invalid = data.permissions.filter((p) => !validKeys.has(p));
      if (invalid.length > 0) {
        return apiFail(ERRORS.VALIDATION, "برخی مجوزهای انتخابی معتبر نیست.", 422, {
          invalid,
        });
      }
      await db.apiKeyPermission.deleteMany({ where: { apiKeyId: id } });
      await db.apiKeyPermission.createMany({
        data: data.permissions.map((key) => {
          const perm = perms.find((p) => p.key === key)!;
          return { apiKeyId: id, permissionId: perm.id };
        }),
      });
    }

    await logEvent("info", "admin", "api key updated", {
      adminId: ctx.admin.id,
      keyId: id,
      changes: Object.keys(changes),
      permissions: data.permissions,
    });
    return apiOk({ message: "تغییرات کلید ذخیره شد." });
  } catch (err) {
    return apiFromError(err);
  }
}
