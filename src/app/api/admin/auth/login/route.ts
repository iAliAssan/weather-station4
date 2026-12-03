/**
 * POST /api/admin/auth/login
 * Session login for the admin panel with brute-force protection.
 */
import { db } from "@/lib/db";
import { apiFail, apiFromError, apiOk, ERRORS, readJsonBody } from "@/lib/api/response";
import { loginSchema } from "@/lib/validation/schemas";
import { verifyPassword, isLegacyPasswordHash, hashPassword } from "@/lib/auth/password";
import { createSession, verifySameOrigin } from "@/lib/auth/session";
import { rateLimit } from "@/lib/api/rate-limit";
import { getClientIp } from "@/lib/api/client-ip";
import { hashIp } from "@/lib/crypto";
import { logEvent } from "@/lib/services/logs";

export const dynamic = "force-dynamic";

const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

export async function POST(req: Request) {
  const ip = getClientIp(req);
  try {
    if (!verifySameOrigin(req)) {
      return apiFail(ERRORS.FORBIDDEN, "درخواست از مبدأ غیرمجاز رد شد.", 403);
    }

    // Per-IP throttle: 10 attempts / 5 minutes
    const ipRl = rateLimit(`login:${ip}`, 10, 5 * 60_000);
    if (!ipRl.allowed) {
      await logEvent("warn", "auth", "login rate limited", { ip: "redacted" });
      return apiFail(
        ERRORS.RATE_LIMITED,
        "تلاش‌های ورود بیش از حد مجاز است. لطفاً چند دقیقه دیگر تلاش کنید.",
        429
      );
    }

    const body = await readJsonBody(req);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(ERRORS.VALIDATION, "ورودی‌ها معتبر نیست.", 422);
    }
    const { username, password } = parsed.data;

    const admin = await db.admin.findUnique({
      where: { username },
      include: { role: true },
    });

    // Uniform failure response (no user enumeration)
    const invalidLogin = apiFail(
      ERRORS.UNAUTHORIZED,
      "نام کاربری یا رمز عبور نادرست است.",
      401
    );

    if (!admin) {
      await logEvent("warn", "auth", "failed login (unknown user)", {
        username,
        ip: "redacted",
      });
      return invalidLogin;
    }

    if (admin.lockedUntil && admin.lockedUntil.getTime() > Date.now()) {
      return apiFail(
        ERRORS.FORBIDDEN,
        "حساب شما به دلیل تلاش‌های ناموفق موقتاً قفل شده است. بعداً تلاش کنید.",
        423
      );
    }

    const ok = await verifyPassword(admin.passwordHash, password);
    if (!ok) {
      const failed = admin.failedLoginCount + 1;
      await db.admin.update({
        where: { id: admin.id },
        data: {
          failedLoginCount: failed,
          lockedUntil:
            failed >= MAX_FAILED
              ? new Date(Date.now() + LOCK_MINUTES * 60_000)
              : null,
        },
      });
      await logEvent("warn", "auth", "failed login", {
        username,
        attempts: failed,
        ip: "redacted",
      });
      return invalidLogin;
    }

    if (!admin.isActive) {
      await logEvent("warn", "auth", "inactive admin login attempt", {
        username,
      });
      return apiFail(
        ERRORS.FORBIDDEN,
        "حساب کاربری شما غیرفعال است.",
        403
      );
    }

    await db.admin.update({
      where: { id: admin.id },
      data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
    });

    // Workers migration: legacy $argon2id$ hashes are transparently
    // upgraded to PBKDF2 on the first successful login.
    if (isLegacyPasswordHash(admin.passwordHash)) {
      await db.admin.update({
        where: { id: admin.id },
        data: { passwordHash: await hashPassword(password) },
      });
      await logEvent("info", "auth", "password hash upgraded to PBKDF2", {
        username,
      });
    }

    await createSession(admin.id, {
      ip,
      userAgent: req.headers.get("user-agent") ?? undefined,
    });

    await logEvent("info", "auth", "admin logged in", {
      username,
      ipHash: (await hashIp(ip)).slice(0, 8),
      adminId: admin.id,
    });

    return apiOk({
      admin: {
        username: admin.username,
        displayName: admin.displayName,
        role: admin.role.name,
      },
    });
  } catch (err) {
    return apiFromError(err);
  }
}
