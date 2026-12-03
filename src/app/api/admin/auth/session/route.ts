/**
 * GET /api/admin/auth/session — current session info (for the panel).
 */
import { apiFromError, apiOk } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ctx = await getSession();
    if (!ctx) {
      return apiOk({ authenticated: false, admin: null });
    }
    return apiOk({ authenticated: true, admin: ctx.admin });
  } catch (err) {
    return apiFromError(err);
  }
}
