/**
 * PATCH  /api/admin/reports/[id] — approve / reject a submission
 * DELETE /api/admin/reports/[id] — delete a submission (+ image file)
 * Permission: gallery.moderate (admins only, never public).
 */
import { apiFail, apiFromError, apiOk, ERRORS } from "@/lib/api/response";
import { requireAdminApi } from "@/lib/auth/guards";
import { ADMIN_PERMISSIONS } from "@/lib/constants";
import { deleteReport, reviewReport } from "@/lib/services/reports";
import { logEvent } from "@/lib/services/logs";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdminApi(req, ADMIN_PERMISSIONS.GALLERY_MODERATE);
    const { id } = await ctx.params;
    const body = (await req.json().catch(() => ({}))) as {
      status?: string;
      reviewNote?: string;
    };
    if (body.status !== "approved" && body.status !== "rejected") {
      return apiFail(
        ERRORS.VALIDATION,
        "وضعیت باید «approved» یا «rejected» باشد.",
        422
      );
    }
    const ok = await reviewReport(
      id,
      body.status,
      admin.admin.id,
      typeof body.reviewNote === "string" ? body.reviewNote.slice(0, 500) : undefined
    );
    if (!ok) {
      return apiFail(ERRORS.NOT_FOUND, "گزارش موردنظر پیدا نشد.", 404);
    }
    await logEvent("info", "admin", `community report ${body.status}`, {
      adminId: admin.admin.id,
      reportId: id,
    });
    return apiOk({ id, status: body.status });
  } catch (err) {
    return apiFromError(err);
  }
}

export async function DELETE(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdminApi(req, ADMIN_PERMISSIONS.GALLERY_MODERATE);
    const { id } = await ctx.params;
    const ok = await deleteReport(id);
    if (!ok) {
      return apiFail(ERRORS.NOT_FOUND, "گزارش موردنظر پیدا نشد.", 404);
    }
    await logEvent("warn", "admin", "community report deleted", {
      adminId: admin.admin.id,
      reportId: id,
    });
    return apiOk({ id, deleted: true });
  } catch (err) {
    return apiFromError(err);
  }
}
