/**
 * API-key request authentication for the public API.
 * Performs: key lookup -> status/expiry checks -> permission check
 * -> rate limits -> usage logging. Database request counters are
 * incremented per request (bounded by cleanup, see maintenance.ts).
 */
import { db } from "@/lib/db";
import { ApiError, ERRORS } from "@/lib/api/response";
import {
  extractBearerKey,
  extractHeaderKey,
  verifyKeyHash,
} from "@/lib/api/api-key";
import { rateLimit } from "@/lib/api/rate-limit";
import { getClientIp } from "@/lib/api/client-ip";
import { hashIp } from "@/lib/crypto";

export interface AuthenticatedKey {
  id: string;
  name: string;
  kind: string;
  permissions: string[];
  deviceId: string | null;
}

export interface KeyAuthResult {
  key: AuthenticatedKey | null; // null for anonymous requests
  /** true when the request may proceed without a key (public access) */
  anonymousAllowed: boolean;
}

/**
 * Authenticate a request. When `requiredPermission` is provided and the
 * endpoint is not publicly accessible, a key holding that permission is
 * mandatory. Endpoints marked `allowAnonymous` serve both anonymous
 * (rate-limited per IP) and keyed requests.
 */
export async function authenticateApiKey(
  req: Request,
  requiredPermission: string,
  allowAnonymous: boolean
): Promise<KeyAuthResult> {
  const presented = extractBearerKey(req) ?? extractHeaderKey(req);

  if (!presented) {
    if (allowAnonymous) {
      // Anonymous rate limit per IP
      const ip = getClientIp(req);
      const rl = rateLimit(`anon:${ip}:${requiredPermission}`, 30, 60_000);
      if (!rl.allowed) {
        throw new ApiError(
          ERRORS.RATE_LIMITED,
          "تعداد درخواست‌ها بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.",
          429
        );
      }
      return { key: null, anonymousAllowed: true };
    }
    throw new ApiError(
      ERRORS.UNAUTHORIZED,
      "دسترسی به این بخش نیازمند کلید API معتبر است.",
      401
    );
  }

  // Keyed request: per-key rate limits are enforced after lookup.
  const dbKey = await db.apiKey.findFirst({
    where: { keyPrefix: presented.slice(0, 12) },
    include: { permissions: { include: { permission: true } } },
  });

  const invalid = new ApiError(
    ERRORS.UNAUTHORIZED,
    "کلید API نامعتبر است.",
    401
  );

  if (!dbKey || !(await verifyKeyHash(presented, dbKey.keyHash))) throw invalid;
  if (!dbKey.isActive || dbKey.revokedAt) {
    throw new ApiError(
      ERRORS.FORBIDDEN,
      "این کلید API غیرفعال یا لغوشده است.",
      403
    );
  }
  if (dbKey.expiresAt && dbKey.expiresAt.getTime() < Date.now()) {
    throw new ApiError(ERRORS.FORBIDDEN, "اعتبار این کلید API منقضی شده است.", 403);
  }

  const permissions = dbKey.permissions.map((p) => p.permission.key);
  if (!permissions.includes(requiredPermission)) {
    throw new ApiError(
      ERRORS.FORBIDDEN,
      "این کلید API مجوز دسترسی به این بخش را ندارد.",
      403
    );
  }

  // Rate limits (in-memory, per key)
  const perMinute = rateLimit(
    `key:${dbKey.id}:min`,
    dbKey.rateLimitPerMinute,
    60_000
  );
  if (!perMinute.allowed) {
    throw new ApiError(ERRORS.RATE_LIMITED, "محدودیت درخواست این کلید API به‌ازای دقیقه پر شده است.", 429);
  }
  const perDay = rateLimit(
    `key:${dbKey.id}:day`,
    dbKey.rateLimitPerDay,
    24 * 3600_000
  );
  if (!perDay.allowed) {
    throw new ApiError(ERRORS.RATE_LIMITED, "محدودیت درخواست روزانه این کلید API پر شده است.", 429);
  }

  // Usage logging (fire and forget — never block the response)
  const started = Date.now();
  void (async () => {
    try {
      await db.$transaction([
        db.apiKey.update({
          where: { id: dbKey.id },
          data: { requestCount: { increment: 1 }, lastUsedAt: new Date() },
        }),
        db.apiUsageLog.create({
          data: {
            apiKeyId: dbKey.id,
            endpoint: new URL(req.url).pathname,
            method: req.method,
            statusCode: 200,
            durationMs: Date.now() - started,
            ipHash: await hashIp(getClientIp(req)),
            userAgent: req.headers.get("user-agent")?.slice(0, 255) ?? null,
          },
        }),
      ]);
    } catch {
      // usage logging must never break the request
    }
  })();

  return {
    key: {
      id: dbKey.id,
      name: dbKey.name,
      kind: dbKey.kind,
      permissions,
      deviceId: dbKey.deviceId,
    },
    anonymousAllowed: false,
  };
}
