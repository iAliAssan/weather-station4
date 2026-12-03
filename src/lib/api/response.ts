/**
 * Standard JSON API envelope and error handling.
 *
 * Success: { success: true, data: ..., meta?: ... }
 * Failure: { success: false, error: { code, message, details? } }
 */

export class ApiError extends Error {
  code: string;
  status: number;
  details?: unknown;

  constructor(
    code: string,
    message: string,
    status = 400,
    details?: unknown
  ) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export const ERRORS = {
  BAD_REQUEST: "bad_request",
  VALIDATION: "validation_error",
  UNAUTHORIZED: "unauthorized",
  FORBIDDEN: "forbidden",
  NOT_FOUND: "not_found",
  CONFLICT: "conflict",
  RATE_LIMITED: "rate_limited",
  PAYLOAD_TOO_LARGE: "payload_too_large",
  UPSTREAM: "upstream_error",
  INTERNAL: "internal_error",
  SERVICE_UNAVAILABLE: "service_unavailable",
} as const;

export interface Meta {
  [key: string]: unknown;
}

export function apiOk<T>(data: T, meta?: Meta, status = 200): Response {
  return Response.json(
    { success: true, data, ...(meta ? { meta } : {}) },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}

export function apiFail(
  code: string,
  message: string,
  status = 400,
  details?: unknown
): Response {
  return Response.json(
    {
      success: false,
      error: { code, message, ...(details !== undefined ? { details } : {}) },
    },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}

/** Convert an unknown thrown value into a safe API error response. */
export function apiFromError(err: unknown): Response {
  if (err instanceof ApiError) {
    return apiFail(err.code, err.message, err.status, err.details);
  }
  // Never leak internal error details to clients.
  console.error("[api] unhandled error:", err);
  return apiFail(
    ERRORS.INTERNAL,
    "خطای داخلی سرور رخ داد. لطفاً بعداً تلاش کنید.",
    500
  );
}

/** Parse a JSON body safely with size guard (default 32 KB). */
export async function readJsonBody(
  req: Request,
  maxBytes = 32 * 1024
): Promise<unknown> {
  const contentLength = Number(req.headers.get("content-length") ?? "0");
  if (contentLength > maxBytes) {
    throw new ApiError(
      ERRORS.PAYLOAD_TOO_LARGE,
      "حجم درخواست بیش از حد مجاز است.",
      413
    );
  }
  const text = await req.text();
  if (text.length > maxBytes) {
    throw new ApiError(
      ERRORS.PAYLOAD_TOO_LARGE,
      "حجم درخواست بیش از حد مجاز است.",
      413
    );
  }
  if (!text) {
    throw new ApiError(ERRORS.BAD_REQUEST, "بدنه درخواست خالی است.");
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(ERRORS.BAD_REQUEST, "بدنه درخواست JSON معتبر نیست.");
  }
}
