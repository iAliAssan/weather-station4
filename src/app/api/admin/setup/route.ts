/**
 * POST /api/admin/setup
 *
 * Secure first-run bootstrap: creates the first super admin.
 * Only available while NO admin exists. Requires SETUP_SECRET_KEY
 * (env) — in production this is mandatory, in development a clearly
 * insecure default is rejected with instructions.
 */
import { db } from "@/lib/db";
import { apiFail, apiFromError, apiOk, ERRORS, readJsonBody } from "@/lib/api/response";
import { setupSchema } from "@/lib/validation/schemas";
import {
  hashPassword,
  validatePasswordStrength,
} from "@/lib/auth/password";
import { hasAnyAdmin, createSession, verifySameOrigin } from "@/lib/auth/session";
import { ROLE_KEYS, ADMIN_PERMISSIONS } from "@/lib/constants";
import { logEvent } from "@/lib/services/logs";
import { getClientIp } from "@/lib/api/client-ip";
import { rateLimit } from "@/lib/api/rate-limit";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return apiOk({ setupRequired: !(await hasAnyAdmin()) });
  } catch (err) {
    return apiFromError(err);
  }
}

export async function POST(req: Request) {
  const ip = getClientIp(req);
  try {
    if (!verifySameOrigin(req)) {
      return apiFail(ERRORS.FORBIDDEN, "درخواست از مبدأ غیرمجاز رد شد.", 403);
    }
    const rl = rateLimit(`setup:${ip}`, 10, 15 * 60_000);
    if (!rl.allowed) {
      return apiFail(ERRORS.RATE_LIMITED, "تعداد تلاش‌ها بیش از حد مجاز است.", 429);
    }

    if (await hasAnyAdmin()) {
      return apiFail(
        ERRORS.CONFLICT,
        "راه‌اندازی اولیه قبلاً انجام شده است. برای ورود از صفحه ورود استفاده کنید.",
        409
      );
    }

    const expectedKey = process.env.SETUP_SECRET_KEY;
    if (!expectedKey || expectedKey.length < 16) {
      return apiFail(
        ERRORS.SERVICE_UNAVAILABLE,
        "متغیر محیطی SETUP_SECRET_KEY روی سرور تنظیم نشده است؛ راه‌اندازی اولیه غیرفعال است.",
        503
      );
    }

    const body = await readJsonBody(req);
    const parsed = setupSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(
        ERRORS.VALIDATION,
        "ورودی‌ها معتبر نیست.",
        422,
        parsed.error.issues.map((i) => ({
          field: i.path.join("."),
          message: i.message,
        }))
      );
    }
    const data = parsed.data;

    if (data.setupKey !== expectedKey) {
      await logEvent("warn", "auth", "setup key mismatch");
      return apiFail(ERRORS.UNAUTHORIZED, "کلید راه‌اندازی نادرست است.", 401);
    }

    const strengthError = validatePasswordStrength(data.password);
    if (strengthError) {
      return apiFail(ERRORS.VALIDATION, strengthError, 422);
    }

    const role = await db.role.findUnique({ where: { key: ROLE_KEYS.SUPER_ADMIN } });
    if (!role) {
      return apiFail(ERRORS.INTERNAL, "نقش‌های سیستمی هنوز مقداردهی نشده‌اند.", 500);
    }

    const admin = await db.admin.create({
      data: {
        username: data.username,
        displayName: data.displayName,
        email: data.email || null,
        passwordHash: await hashPassword(data.password),
        roleId: role.id,
        isActive: true,
      },
    });

    await logEvent("info", "admin", "first super admin created", {
      username: admin.username,
    });

    await createSession(admin.id, {
      ip,
      userAgent: req.headers.get("user-agent") ?? undefined,
    });

    return apiOk(
      {
        admin: {
          username: admin.username,
          displayName: admin.displayName,
          role: "مدیر کل",
        },
        permissions: Object.values(ADMIN_PERMISSIONS),
      },
      { message: "راه‌اندازی اولیه با موفقیت انجام شد." },
      201
    );
  } catch (err) {
    return apiFromError(err);
  }
}
