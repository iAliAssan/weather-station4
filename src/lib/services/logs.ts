/**
 * System logging service. Sensitive values must be redacted before
 * they reach `details`.
 */
import { db } from "@/lib/db";
import type { LogCategory, LogLevel } from "@/lib/constants";

export async function logEvent(
  level: LogLevel,
  category: LogCategory,
  message: string,
  details?: Record<string, unknown>,
  adminId?: string
): Promise<void> {
  try {
    await db.systemLog.create({
      data: {
        level,
        category,
        message: message.slice(0, 500),
        details: details ? safeJson(details) : undefined,
        adminId: adminId ?? null,
      },
    });
  } catch (err) {
    // Logging must never break the request path.
    console.error("[log] failed to persist system log:", err);
  }
}

function safeJson(value: Record<string, unknown>): string | undefined {
  try {
    return JSON.stringify(value).slice(0, 4000);
  } catch {
    return undefined;
  }
}
