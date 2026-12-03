/**
 * Guard helpers for admin API routes.
 * - Session cookie authentication
 * - CSRF: Origin/Referer check on state-changing requests
 * - Role-based permission check
 */
import { ApiError, ERRORS } from "@/lib/api/response";
import {
  getSession,
  hasPermission,
  verifySameOrigin,
  type SessionContext,
} from "@/lib/auth/session";
import { rateLimit } from "@/lib/api/rate-limit";
import { getClientIp } from "@/lib/api/client-ip";

export async function requireAdminApi(
  req: Request,
  permission: string
): Promise<SessionContext> {
  // Brute-force / abuse throttle on admin endpoints
  const ip = getClientIp(req);
  const rl = rateLimit(`admin-api:${ip}`, 120, 60_000);
  if (!rl.allowed) {
    throw new ApiError(
      ERRORS.RATE_LIMITED,
      "تعداد درخواست‌ها بیش از حد مجاز است.",
      429
    );
  }

  if (req.method !== "GET" && !verifySameOrigin(req)) {
    throw new ApiError(ERRORS.FORBIDDEN, "درخواست از مبدأ غیرمجاز رد شد.", 403);
  }

  const ctx = await getSession();
  if (!ctx) {
    throw new ApiError(
      ERRORS.UNAUTHORIZED,
      "برای انجام این عملیات باید وارد شوید.",
      401
    );
  }
  if (!hasPermission(ctx, permission)) {
    throw new ApiError(
      ERRORS.FORBIDDEN,
      "شما مجوز انجام این عملیات را ندارید.",
      403
    );
  }
  return ctx;
}
