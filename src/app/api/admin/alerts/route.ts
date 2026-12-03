/**
 * GET   /api/admin/alerts — active alerts, recent history and the
 *        current alert configuration (permission: alerts.manage).
 * PATCH /api/admin/alerts — update alert settings (enable/disable
 *        categories, thresholds, validity window).
 */
import { apiFail, apiFromError, apiOk, ERRORS, readJsonBody } from "@/lib/api/response";
import { requireAdminApi } from "@/lib/auth/guards";
import { ADMIN_PERMISSIONS } from "@/lib/constants";
import { getAdminAlertView } from "@/lib/services/alerts";
import { getSettings, saveSettings } from "@/lib/services/settings";
import { logEvent } from "@/lib/services/logs";
import { z } from "zod";

export const dynamic = "force-dynamic";

const alertSettingsSchema = z.object({
  alertsEnabled: z.boolean().optional(),
  alertHeatEnabled: z.boolean().optional(),
  alertHeatThreshold: z.number().min(20).max(60).optional(),
  alertColdEnabled: z.boolean().optional(),
  alertColdThreshold: z.number().min(-20).max(20).optional(),
  alertRainEnabled: z.boolean().optional(),
  alertRainProbThreshold: z.number().int().min(10).max(100).optional(),
  alertRainAmountThreshold: z.number().min(1).max(100).optional(),
  alertWindEnabled: z.boolean().optional(),
  alertWindThreshold: z.number().min(10).max(150).optional(),
  alertSwingEnabled: z.boolean().optional(),
  alertSwingThreshold: z.number().min(3).max(40).optional(),
  alertValidHours: z.number().int().min(1).max(48).optional(),
});

export async function GET(req: Request) {
  try {
    await requireAdminApi(req, ADMIN_PERMISSIONS.ALERTS_MANAGE);
    const [view, settings] = await Promise.all([
      getAdminAlertView(),
      getSettings(true),
    ]);
    return apiOk({
      active: view.active,
      history: view.history,
      settings: {
        alertsEnabled: settings.alertsEnabled,
        alertHeatEnabled: settings.alertHeatEnabled,
        alertHeatThreshold: settings.alertHeatThreshold,
        alertColdEnabled: settings.alertColdEnabled,
        alertColdThreshold: settings.alertColdThreshold,
        alertRainEnabled: settings.alertRainEnabled,
        alertRainProbThreshold: settings.alertRainProbThreshold,
        alertRainAmountThreshold: settings.alertRainAmountThreshold,
        alertWindEnabled: settings.alertWindEnabled,
        alertWindThreshold: settings.alertWindThreshold,
        alertSwingEnabled: settings.alertSwingEnabled,
        alertSwingThreshold: settings.alertSwingThreshold,
        alertValidHours: settings.alertValidHours,
      },
    });
  } catch (err) {
    return apiFromError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await requireAdminApi(req, ADMIN_PERMISSIONS.ALERTS_MANAGE);
    const body = await readJsonBody(req);
    const parsed = alertSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(
        ERRORS.VALIDATION,
        "مقادیر تنظیمات هشدار معتبر نیست.",
        422,
        parsed.error.issues.map((i) => ({
          field: i.path.join("."),
          message: i.message,
        }))
      );
    }
    const changes = parsed.data;
    if (Object.keys(changes).length === 0) {
      return apiFail(ERRORS.VALIDATION, "تغییری ارسال نشده است.", 422);
    }
    await saveSettings(changes, ctx.admin.id);
    await logEvent("info", "admin", "alert settings updated", {
      adminId: ctx.admin.id,
      keys: Object.keys(changes),
    });
    const settings = await getSettings(true);
    return apiOk({
      settings: {
        alertsEnabled: settings.alertsEnabled,
        alertHeatEnabled: settings.alertHeatEnabled,
        alertHeatThreshold: settings.alertHeatThreshold,
        alertColdEnabled: settings.alertColdEnabled,
        alertColdThreshold: settings.alertColdThreshold,
        alertRainEnabled: settings.alertRainEnabled,
        alertRainProbThreshold: settings.alertRainProbThreshold,
        alertRainAmountThreshold: settings.alertRainAmountThreshold,
        alertWindEnabled: settings.alertWindEnabled,
        alertWindThreshold: settings.alertWindThreshold,
        alertSwingEnabled: settings.alertSwingEnabled,
        alertSwingThreshold: settings.alertSwingThreshold,
        alertValidHours: settings.alertValidHours,
      },
      message: "تنظیمات هشدارها ذخیره شد.",
    });
  } catch (err) {
    return apiFromError(err);
  }
}
