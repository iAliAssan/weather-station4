/**
 * POST /api/site/reports — public community weather report submission.
 *
 * Multipart form: name (required), description (required), website
 * (honeypot — must stay empty).
 *
 * TEXT-ONLY: photo upload is temporarily unavailable (R2 removed —
 * free-tier-only deployment). A `photo` field with content is rejected
 * with a clear Persian message; text submissions work exactly as before.
 *
 * Protections: per-IP rate limiting (3/hour), honeypot spam trap,
 * strict server-side validation. Every submission is stored as `pending`
 * and stays invisible until an administrator approves it.
 */
import { apiFail, apiFromError, apiOk, ERRORS } from "@/lib/api/response";
import { rateLimit } from "@/lib/api/rate-limit";
import { getClientIp } from "@/lib/api/client-ip";
import {
  createReport,
  sanitizeText,
  REPORT_LIMITS,
} from "@/lib/services/reports";
import { logEvent } from "@/lib/services/logs";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = rateLimit(`site-reports:${ip}`, 3, 3600_000);
    if (!rl.allowed) {
      return apiFail(
        ERRORS.RATE_LIMITED,
        "برای ارسال گزارش جدید کمی صبر کنید و بعداً دوباره تلاش کنید.",
        429
      );
    }

    const contentType = req.headers.get("content-type") ?? "";
    if (!contentType.includes("multipart/form-data")) {
      return apiFail(ERRORS.BAD_REQUEST, "درخواست معتبر نیست.", 400);
    }

    const form = await req.formData();

    // Honeypot: real users never fill the hidden "website" field.
    const honeypot = String(form.get("website") ?? "").trim();
    if (honeypot !== "") {
      // Silently accept so bots think they succeeded.
      return apiOk({ received: true });
    }

    const name = sanitizeText(String(form.get("name") ?? ""));
    const description = sanitizeText(String(form.get("description") ?? ""));

    if (name.length < REPORT_LIMITS.nameMin || name.length > REPORT_LIMITS.nameMax) {
      return apiFail(
        ERRORS.VALIDATION,
        `نام باید بین ${REPORT_LIMITS.nameMin} تا ${REPORT_LIMITS.nameMax} نویسه باشد.`,
        422
      );
    }
    if (
      description.length < REPORT_LIMITS.descriptionMin ||
      description.length > REPORT_LIMITS.descriptionMax
    ) {
      return apiFail(
        ERRORS.VALIDATION,
        `متن گزارش باید بین ${REPORT_LIMITS.descriptionMin} تا ${REPORT_LIMITS.descriptionMax} نویسه باشد.`,
        422
      );
    }

    // Photo upload is temporarily disabled (R2 removed).
    const photo = form.get("photo");
    if (photo && photo instanceof File && photo.size > 0) {
      return apiFail(
        ERRORS.VALIDATION,
        "ارسال عکس موقتاً غیرفعال است؛ لطفاً گزارش خود را فقط به‌صورت متن ارسال کنید.",
        422
      );
    }

    const result = await createReport({ submitterName: name, description });

    await logEvent("info", "system", "community report submitted", {
      reportId: result.id,
    });

    return apiOk(
      { received: true },
      {
        message:
          "گزارش شما ثبت شد و پس از تأیید مدیر روی سایت نمایش داده می‌شود. سپاس!",
      },
      201
    );
  } catch (err) {
    return apiFromError(err);
  }
}
