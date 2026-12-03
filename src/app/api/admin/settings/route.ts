/**
 * Site settings:
 *   GET   /api/admin/settings
 *   PATCH /api/admin/settings  (permission: settings.manage)
 * Appearance-only subset also accepted via appearance.manage.
 */
import { apiFail, apiFromError, apiOk, ERRORS, readJsonBody } from "@/lib/api/response";
import { requireAdminApi } from "@/lib/auth/guards";
import { ADMIN_PERMISSIONS } from "@/lib/constants";
import {
  getSettings,
  saveSettings,
  DEFAULT_SETTINGS,
  SETTING_CATEGORIES,
} from "@/lib/services/settings";
import { settingsUpdateSchema } from "@/lib/validation/schemas";
import { logEvent } from "@/lib/services/logs";
import { invalidateForecastCache } from "@/lib/services/open-meteo";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await requireAdminApi(req, ADMIN_PERMISSIONS.SETTINGS_MANAGE);
    const settings = await getSettings(true);
    return apiOk({ settings, categories: SETTING_CATEGORIES });
  } catch (err) {
    return apiFromError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await requireAdminApi(req, ADMIN_PERMISSIONS.SETTINGS_MANAGE);
    const body = await readJsonBody(req);
    const parsed = settingsUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return apiFail(
        ERRORS.VALIDATION,
        "ورودی‌ها معتبر نیست.",
        422,
        parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
      );
    }
    const changes = parsed.data;
    if (
      (changes.stationLatitude !== undefined ||
        changes.stationLongitude !== undefined) &&
      !changes.coordsConfirmed
    ) {
      // Coordinate edits reset the confirmation flag.
      changes.coordsConfirmed = false;
    }
    await saveSettings(changes, ctx.admin.id);
    invalidateForecastCache();
    await logEvent("info", "admin", "settings updated", {
      adminId: ctx.admin.id,
      keys: Object.keys(changes),
    });
    const settings = await getSettings(true);
    return apiOk({ settings, message: "تنظیمات ذخیره شد." });
  } catch (err) {
    return apiFromError(err);
  }
}
