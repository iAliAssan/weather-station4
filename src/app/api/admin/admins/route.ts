/**
 * Admin accounts management:
 *   GET  /api/admin/admins (list + roles)
 *   POST /api/admin/admins (create — admins.manage)
 *   PATCH /api/admin/admins?id=… (update role/status/password)
 *
 * Business rules enforced here:
 *  - Only super admins may manage admins.
 *  - Nobody can deactivate, demote or delete a super admin except
 *    a super admin; and the last super admin can never be demoted.
 */
import { db } from "@/lib/db";
import { apiFail, apiFromError, apiOk, ERRORS, readJsonBody } from "@/lib/api/response";
import { requireAdminApi } from "@/lib/auth/guards";
import { ADMIN_PERMISSIONS, ROLE_KEYS } from "@/lib/constants";
import { createAdminSchema, updateAdminSchema } from "@/lib/validation/schemas";
import {
  hashPassword,
  validatePasswordStrength,
} from "@/lib/auth/password";
import { logEvent } from "@/lib/services/logs";
import { invalidateSettingsCache } from "@/lib/services/settings";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await requireAdminApi(req, ADMIN_PERMISSIONS.ADMINS_MANAGE);
    const [admins, roles] = await Promise.all([
      db.admin.findMany({
        include: { role: true },
        orderBy: { createdAt: "asc" },
      }),
      db.role.findMany({
        include: { permissions: { include: { permission: true } }, _count: { select: { admins: true } } },
        orderBy: { createdAt: "asc" },
      }),
    ]);
    return apiOk({
      admins: admins.map((a) => ({
        id: a.id,
        username: a.username,
        displayName: a.displayName,
        email: a.email,
        role: { key: a.role.key, name: a.role.name },
        isActive: a.isActive,
        lastLoginAt: a.lastLoginAt?.toISOString() ?? null,
        lockedUntil: a.lockedUntil?.toISOString() ?? null,
        failedLoginCount: a.failedLoginCount,
        createdAt: a.createdAt.toISOString(),
      })),
      roles: roles.map((r) => ({
        id: r.id,
        key: r.key,
        name: r.name,
        description: r.description,
        isSystem: r.isSystem,
        adminCount: r._count.admins,
        permissions: r.permissions.map((p) => p.permission.key),
      })),
    });
  } catch (err) {
    return apiFromError(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireAdminApi(req, ADMIN_PERMISSIONS.ADMINS_MANAGE);
    if (!ctx.admin.isSuperAdmin) {
      return apiFail(
        ERRORS.FORBIDDEN,
        "فقط مدیر کل می‌تواند مدیر جدید اضافه کند.",
        403
      );
    }
    const body = await readJsonBody(req);
    const parsed = createAdminSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(
        ERRORS.VALIDATION,
        "ورودی‌ها معتبر نیست.",
        422,
        parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
      );
    }
    const data = parsed.data;
    const strengthError = validatePasswordStrength(data.password);
    if (strengthError) {
      return apiFail(ERRORS.VALIDATION, strengthError, 422);
    }
    const dup = await db.admin.findUnique({ where: { username: data.username } });
    if (dup) {
      return apiFail(ERRORS.CONFLICT, "این نام کاربری قبلاً ثبت شده است.", 409);
    }
    const role = await db.role.findUnique({ where: { id: data.roleId } });
    if (!role) return apiFail(ERRORS.VALIDATION, "نقش انتخابی معتبر نیست.", 422);

    const created = await db.admin.create({
      data: {
        username: data.username,
        displayName: data.displayName,
        email: data.email || null,
        passwordHash: await hashPassword(data.password),
        roleId: role.id,
        createdById: ctx.admin.id,
        mustChangePassword: true,
      },
    });
    await logEvent("info", "admin", "admin created", {
      adminId: ctx.admin.id,
      newAdmin: created.username,
      role: role.key,
    });
    return apiOk(
      { id: created.id, username: created.username, message: "مدیر جدید ایجاد شد." },
      undefined,
      201
    );
  } catch (err) {
    return apiFromError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await requireAdminApi(req, ADMIN_PERMISSIONS.ADMINS_MANAGE);
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) return apiFail(ERRORS.BAD_REQUEST, "شناسه مدیر الزامی است.", 400);
    const body = await readJsonBody(req);
    const parsed = updateAdminSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(ERRORS.VALIDATION, "ورودی‌ها معتبر نیست.", 422);
    }
    const target = await db.admin.findUnique({ where: { id }, include: { role: true } });
    if (!target) return apiFail(ERRORS.NOT_FOUND, "مدیر مورد نظر پیدا نشد.", 404);

    const targetIsSuper = target.role.key === ROLE_KEYS.SUPER_ADMIN;
    if (targetIsSuper && !ctx.admin.isSuperAdmin) {
      return apiFail(
        ERRORS.FORBIDDEN,
        "تغییر اطلاعات مدیر کل فقط توسط مدیر کل ممکن است.",
        403
      );
    }
    if (target.id === ctx.admin.id && parsed.data.isActive === false) {
      return apiFail(ERRORS.BAD_REQUEST, "نمی‌توانید حساب خودتان را غیرفعال کنید.", 400);
    }

    // Protect the last super admin from demotion/deactivation.
    if (targetIsSuper && (parsed.data.roleId || parsed.data.isActive === false)) {
      const superRole = await db.role.findUnique({
        where: { key: ROLE_KEYS.SUPER_ADMIN },
        include: { _count: { select: { admins: true } } },
      });
      const newRoleId = parsed.data.roleId;
      let demoting = false;
      if (newRoleId) {
        const newRole = await db.role.findUnique({ where: { id: newRoleId } });
        demoting = Boolean(newRole && newRole.key !== ROLE_KEYS.SUPER_ADMIN);
      }
      if ((demoting || parsed.data.isActive === false) && (superRole?._count.admins ?? 0) <= 1) {
        return apiFail(
          ERRORS.BAD_REQUEST,
          "آخرین مدیر کل را نمی‌توان تنزل سطح داد یا غیرفعال کرد.",
          400
        );
      }
    }

    const changes: Record<string, unknown> = {};
    if (parsed.data.isActive !== undefined) changes.isActive = parsed.data.isActive;
    if (parsed.data.roleId) changes.roleId = parsed.data.roleId;
    if (parsed.data.displayName) changes.displayName = parsed.data.displayName;
    if (parsed.data.password) {
      const strengthError = validatePasswordStrength(parsed.data.password);
      if (strengthError) return apiFail(ERRORS.VALIDATION, strengthError, 422);
      changes.passwordHash = await hashPassword(parsed.data.password);
      changes.mustChangePassword = true;
    }
    changes.lockedUntil = null;
    changes.failedLoginCount = 0;

    await db.admin.update({ where: { id }, data: changes });
    // Force re-login on security-relevant changes.
    await db.adminSession.updateMany({
      where: { adminId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    invalidateSettingsCache();
    await logEvent("info", "admin", "admin updated", {
      adminId: ctx.admin.id,
      targetAdmin: target.username,
      changes: Object.keys(changes),
    });
    return apiOk({ message: "تغییرات ذخیره شد." });
  } catch (err) {
    return apiFromError(err);
  }
}
