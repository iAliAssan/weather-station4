/**
 * POST /api/admin/auth/logout — revoke the current session.
 */
import { apiFromError, apiOk } from "@/lib/api/response";
import { destroySession } from "@/lib/auth/session";
import { logEvent } from "@/lib/services/logs";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    await destroySession();
    await logEvent("info", "auth", "admin logged out");
    return apiOk({ status: "logged_out" });
  } catch (err) {
    return apiFromError(err);
  }
}
