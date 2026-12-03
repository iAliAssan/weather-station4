/**
 * GET /api/admin/reports — moderation queue for community weather
 * reports (permission: gallery.moderate).
 *   ?status=pending|approved|rejected|all (default: pending)
 */
import { apiFail, apiFromError, apiOk, ERRORS } from "@/lib/api/response";
import { requireAdminApi } from "@/lib/auth/guards";
import { ADMIN_PERMISSIONS } from "@/lib/constants";
import { listReportsForAdmin } from "@/lib/services/reports";

export const dynamic = "force-dynamic";

const STATUSES = ["pending", "approved", "rejected", "all"] as const;

export async function GET(req: Request) {
  try {
    await requireAdminApi(req, ADMIN_PERMISSIONS.GALLERY_MODERATE);
    const url = new URL(req.url);
    const statusParam = url.searchParams.get("status") ?? "pending";
    if (!STATUSES.includes(statusParam as (typeof STATUSES)[number])) {
      return apiFail(ERRORS.VALIDATION, "وضعیت معتبر نیست.", 422);
    }
    const reports = await listReportsForAdmin(
      statusParam as (typeof STATUSES)[number]
    );
    return apiOk({ reports });
  } catch (err) {
    return apiFromError(err);
  }
}
