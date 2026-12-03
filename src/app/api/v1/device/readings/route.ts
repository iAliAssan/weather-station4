/**
 * POST /api/v1/device/readings
 *
 * Ingestion endpoint for the Mahdiabad weather station
 * (Raspberry Pi Pico + AHT20 + BMP280 + SIM800C).
 *
 * Authentication: HMAC-SHA256 request signing (see
 * src/lib/api/device-auth.ts). The shared secret is never transmitted.
 * Replay protection: timestamp window + single-use nonce.
 *
 * Full contract: docs/DEVICE-INTEGRATION.md
 */
import { db } from "@/lib/db";
import { apiFail, apiFromError, apiOk, ERRORS } from "@/lib/api/response";
import { rateLimit } from "@/lib/api/rate-limit";
import { getClientIp } from "@/lib/api/client-ip";
import {
  bodySha256Hex,
  checkTimestamp,
  isValidNonce,
  parseDeviceAuthHeaders,
  verifySignature,
} from "@/lib/api/device-auth";
import { decryptSecret } from "@/lib/crypto";
import { deviceReadingSchema } from "@/lib/validation/schemas";
import { logEvent } from "@/lib/services/logs";
import { DEVICE_NONCE_TTL_MINUTES } from "@/lib/constants";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 8 * 1024;

export async function POST(req: Request) {
  const ip = getClientIp(req);
  try {
    // 1. Basic rate limit (per IP, 30/min)
    const rl = rateLimit(`device:${ip}`, 30, 60_000);
    if (!rl.allowed) {
      await logEvent("warn", "device", "device ingest rate limited", {
        ip: "redacted",
      });
      return apiFail(
        ERRORS.RATE_LIMITED,
        "تعداد درخواست‌ها بیش از حد مجاز است.",
        429
      );
    }

    // 2. Auth headers
    const headers = parseDeviceAuthHeaders(req);
    if (
      !headers.deviceId ||
      headers.timestamp === null ||
      !headers.nonce ||
      !headers.signature
    ) {
      return apiFail(
        ERRORS.UNAUTHORIZED,
        "هدرهای احراز هویت دستگاه (X-Device-Id, X-Timestamp, X-Nonce, X-Signature) کامل نیست.",
        401
      );
    }

    // 3. Raw body (signature is computed over the exact bytes sent)
    const raw = await req.text();
    if (raw.length > MAX_BODY_BYTES) {
      return apiFail(
        ERRORS.PAYLOAD_TOO_LARGE,
        "حجم داده ارسالی بیش از حد مجاز است.",
        413
      );
    }

    // 4. Device lookup
    const device = await db.device.findUnique({
      where: { deviceId: headers.deviceId },
    });
    if (!device) {
      await logEvent("warn", "device", "ingest from unknown device", {
        deviceId: headers.deviceId,
      });
      // Do not reveal whether a device exists.
      return apiFail(ERRORS.UNAUTHORIZED, "احراز هویت دستگاه ناموفق بود.", 401);
    }
    if (device.status !== "active") {
      return apiFail(
        ERRORS.FORBIDDEN,
        "این دستگاه فعال نیست و اجازه ارسال داده ندارد.",
        403
      );
    }
    if (!device.secretEnc) {
      await logEvent("error", "device", "device has no secret configured", {
        deviceId: device.deviceId,
      });
      return apiFail(
        ERRORS.SERVICE_UNAVAILABLE,
        "اعتبارنامه دستگاه روی سرور تنظیم نشده است. با مدیر تماس بگیرید.",
        503
      );
    }

    // 5. Timestamp freshness (replay window)
    const tsCheck = checkTimestamp(headers.timestamp);
    if (!tsCheck.valid) {
      await logEvent("warn", "device", "device timestamp out of window", {
        deviceId: device.deviceId,
      });
      return apiFail(
        ERRORS.UNAUTHORIZED,
        "زمان ارسال درخواست خارج از بازه مجاز است. ساعت دستگاه را تنظیم کنید.",
        401
      );
    }

    // 6. Nonce single-use
    if (!isValidNonce(headers.nonce)) {
      return apiFail(ERRORS.BAD_REQUEST, "فرمت Nonce نامعتبر است.", 400);
    }
    const nonceKey = `nonce:${device.deviceId}:${headers.nonce}`;
    try {
      await db.cacheEntry.create({
        data: {
          key: nonceKey,
          value: "1",
          expiresAt: new Date(
            Date.now() + DEVICE_NONCE_TTL_MINUTES * 60_000
          ),
        },
      });
    } catch {
      await logEvent("warn", "device", "replayed nonce rejected", {
        deviceId: device.deviceId,
      });
      return apiFail(
        ERRORS.UNAUTHORIZED,
        "این درخواست قبلاً ثبت شده است (Nonce تکراری).",
        401
      );
    }

    // 7. Signature verification
    const secret = await decryptSecret(device.secretEnc);
    if (!secret) {
      await logEvent("error", "device", "failed to decrypt device secret", {
        deviceId: device.deviceId,
      });
      return apiFail(ERRORS.INTERNAL, "خطای پیکربندی اعتبارنامه دستگاه.", 500);
    }
    const bodyHash = await bodySha256Hex(raw);
    const ok = await verifySignature(
      {
        deviceId: headers.deviceId,
        timestamp: headers.timestamp,
        nonce: headers.nonce,
        bodySha256: bodyHash,
        signature: headers.signature,
      },
      secret
    );
    if (!ok) {
      await logEvent("warn", "device", "invalid device signature", {
        deviceId: device.deviceId,
      });
      return apiFail(ERRORS.UNAUTHORIZED, "امضای درخواست نامعتبر است.", 401);
    }

    // 8. Payload validation
    let json: unknown;
    try {
      json = raw ? JSON.parse(raw) : {};
    } catch {
      return apiFail(ERRORS.BAD_REQUEST, "بدنه درخواست JSON معتبر نیست.", 400);
    }
    const parsed = deviceReadingSchema.safeParse(json);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      }));
      await logEvent("warn", "device", "invalid device payload", {
        deviceId: device.deviceId,
        issues,
      });
      return apiFail(ERRORS.VALIDATION, "داده ارسالی معتبر نیست.", 422, issues);
    }

    const data = parsed.data;
    if (
      data.temperature === undefined &&
      data.humidity === undefined &&
      data.pressure === undefined
    ) {
      return apiFail(
        ERRORS.VALIDATION,
        "حداقل یکی از مقادیر دما، رطوبت یا فشار باید ارسال شود.",
        422
      );
    }

    // 9. Measurement time (device-provided or server time)
    const measuredAt = data.timestamp ? new Date(data.timestamp) : new Date();
    if (Number.isNaN(measuredAt.getTime())) {
      return apiFail(ERRORS.VALIDATION, "زمان ارسال داده معتبر نیست.", 422);
    }
    // Reject measurements from the distant past/future
    const skew = Math.abs(Date.now() - measuredAt.getTime());
    if (skew > 24 * 3600_000) {
      return apiFail(
        ERRORS.VALIDATION,
        "زمان اندازه‌گیری بیش از حد با زمان سرور اختلاف دارد.",
        422
      );
    }

    // 10. Duplicate protection (unique deviceId+measuredAt)
    const now = new Date();
    try {
      await db.weatherReading.create({
        data: {
          deviceId: device.deviceId,
          // Ambient temperature comes ONLY from AHT20.
          // chip_temperature (BMP280) is intentionally NOT stored as
          // ambient temperature — it is rejected from storage entirely.
          temperature: data.temperature ?? null,
          humidity: data.humidity ?? null,
          pressure: data.pressure ?? null,
          measuredAt,
          receivedAt: now,
          source: "device",
        },
      });
    } catch {
      await logEvent("info", "device", "duplicate reading ignored", {
        deviceId: device.deviceId,
        measuredAt: measuredAt.toISOString(),
      });
      return apiOk(
        { status: "duplicate_ignored" },
        { note: "این اندازه‌گیری قبلاً ثبت شده است." },
        200
      );
    }

    await db.device.update({
      where: { deviceId: device.deviceId },
      data: { lastSeenAt: now, lastReadingAt: now },
    });

    await logEvent("info", "device", "reading accepted", {
      deviceId: device.deviceId,
      measuredAt: measuredAt.toISOString(),
      receivedAt: now.toISOString(),
    });

    return apiOk(
      { status: "accepted" },
      { receivedAt: now.toISOString(), measuredAt: measuredAt.toISOString() },
      201
    );
  } catch (err) {
    return apiFromError(err);
  }
}

/** Small helper so devices can health-check the endpoint. */
export function GET() {
  return apiOk(
    { endpoint: "/api/v1/device/readings", method: "POST" },
    {
      hint: "برای ارسال داده از POST با امضای HMAC استفاده کنید. مستندات: docs/DEVICE-INTEGRATION.md",
    }
  );
}
