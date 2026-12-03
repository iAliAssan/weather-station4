/**
 * Site settings service — typed access with defaults, in-process cache
 * and short TTL so pages stay fast without hammering the database.
 */
import { db } from "@/lib/db";
import { isStaticBuildPhase } from "@/lib/env";
import {
  ALLOWED_ACCENTS,
  DEFAULT_FORECAST_CACHE_TTL_MINUTES,
  DEFAULT_ONLINE_THRESHOLD_MINUTES,
  type AccentTheme,
} from "@/lib/constants";

export interface SiteSettings {
  siteName: string;
  siteTitle: string;
  siteDescription: string;
  siteAbout: string;
  siteContact: string;
  footerText: string;
  stationDeviceId: string;
  stationLatitude: number;
  stationLongitude: number;
  stationTimezone: string;
  coordsConfirmed: boolean;
  onlineThresholdMinutes: number;
  forecastCacheTtlMinutes: number;
  forecastDays: number;
  showForecast: boolean;
  showComparison: boolean;
  showCharts: boolean;
  showAbout: boolean;
  accent: AccentTheme;
  homeHeroText: string;
  // --- Smart weather alerts (Feature 1) ---
  alertsEnabled: boolean;
  alertHeatEnabled: boolean;
  alertHeatThreshold: number; // °C — extreme heat
  alertColdEnabled: boolean;
  alertColdThreshold: number; // °C — unusually low temperature
  alertRainEnabled: boolean;
  alertRainProbThreshold: number; // % — rain probability in coming hours
  alertRainAmountThreshold: number; // mm/day — heavy showers
  alertWindEnabled: boolean;
  alertWindThreshold: number; // km/h — strong wind
  alertSwingEnabled: boolean;
  alertSwingThreshold: number; // °C — sudden change vs. coming hours
  alertValidHours: number; // default alert validity window (hours)
}

/** Exact coordinates of Mahdiabad village (confirmed by the operator). */
export const MAHDIABAD_LATITUDE = 27.560109;
export const MAHDIABAD_LONGITUDE = 55.445915;

export const DEFAULT_SETTINGS: SiteSettings = {
  siteName: "ایستگاه هواشناسی مهدی‌آباد",
  siteTitle: "هواشناسی مهدی‌آباد",
  siteDescription:
    "یک مرجع محلی برای دنبال‌کردن وضعیت هوا و پیش‌بینی روزهای پیش‌رو.",
  siteAbout:
    "ایستگاه هواشناسی مهدی‌آباد برای دنبال‌کردن هوای روستا راه‌اندازی شده است. دما، رطوبت و فشار هوا هر لحظه در خود مهدی‌آباد اندازه‌گیری و همین‌جا نمایش داده می‌شود تا اهالی روستا همیشه هوای محل خودشان را بدانند. پیش‌بینی روزهای آینده نیز هر چند وقت یک‌بار به‌روز می‌شود.",
  siteContact: "",
  footerText: "هوای مهدی‌آباد، همیشه در دسترس شما.",
  stationDeviceId: "mahdiabad-station-01",
  // Exact village coordinates (27.560109, 55.445915) — confirmed.
  // Displayed rounded to 4 decimals (27.5601, 55.4459) on the site.
  stationLatitude: MAHDIABAD_LATITUDE,
  stationLongitude: MAHDIABAD_LONGITUDE,
  stationTimezone: "Asia/Tehran",
  coordsConfirmed: true,
  onlineThresholdMinutes: DEFAULT_ONLINE_THRESHOLD_MINUTES,
  forecastCacheTtlMinutes: DEFAULT_FORECAST_CACHE_TTL_MINUTES,
  forecastDays: 7,
  showForecast: true,
  showComparison: true,
  showCharts: true,
  showAbout: true,
  accent: "coral",
  homeHeroText: "هوای الان مهدی‌آباد",
  // --- Alert defaults (all configurable in the admin panel) ---
  alertsEnabled: true,
  alertHeatEnabled: true,
  alertHeatThreshold: 42,
  alertColdEnabled: true,
  alertColdThreshold: 5,
  alertRainEnabled: true,
  alertRainProbThreshold: 60,
  alertRainAmountThreshold: 8,
  alertWindEnabled: true,
  alertWindThreshold: 45,
  alertSwingEnabled: true,
  alertSwingThreshold: 12,
  alertValidHours: 6,
};

const SETTING_TYPES: Record<
  keyof SiteSettings,
  "string" | "number" | "boolean"
> = {
  siteName: "string",
  siteTitle: "string",
  siteDescription: "string",
  siteAbout: "string",
  siteContact: "string",
  footerText: "string",
  stationDeviceId: "string",
  stationLatitude: "number",
  stationLongitude: "number",
  stationTimezone: "string",
  coordsConfirmed: "boolean",
  onlineThresholdMinutes: "number",
  forecastCacheTtlMinutes: "number",
  forecastDays: "number",
  showForecast: "boolean",
  showComparison: "boolean",
  showCharts: "boolean",
  showAbout: "boolean",
  accent: "string",
  homeHeroText: "string",
  alertsEnabled: "boolean",
  alertHeatEnabled: "boolean",
  alertHeatThreshold: "number",
  alertColdEnabled: "boolean",
  alertColdThreshold: "number",
  alertRainEnabled: "boolean",
  alertRainProbThreshold: "number",
  alertRainAmountThreshold: "number",
  alertWindEnabled: "boolean",
  alertWindThreshold: "number",
  alertSwingEnabled: "boolean",
  alertSwingThreshold: "number",
  alertValidHours: "number",
};

export const SETTING_CATEGORIES: Record<string, string[]> = {
  general: [
    "siteName",
    "siteTitle",
    "siteDescription",
    "siteAbout",
    "siteContact",
    "footerText",
  ],
  station: [
    "stationDeviceId",
    "stationLatitude",
    "stationLongitude",
    "stationTimezone",
    "coordsConfirmed",
    "onlineThresholdMinutes",
  ],
  forecast: ["forecastCacheTtlMinutes", "forecastDays"],
  display: [
    "showForecast",
    "showComparison",
    "showCharts",
    "showAbout",
    "accent",
    "homeHeroText",
  ],
  alerts: [
    "alertsEnabled",
    "alertHeatEnabled",
    "alertHeatThreshold",
    "alertColdEnabled",
    "alertColdThreshold",
    "alertRainEnabled",
    "alertRainProbThreshold",
    "alertRainAmountThreshold",
    "alertWindEnabled",
    "alertWindThreshold",
    "alertSwingEnabled",
    "alertSwingThreshold",
    "alertValidHours",
  ],
};

// --- cache -------------------------------------------------------------
let cache: { value: SiteSettings; expiresAt: number } | null = null;
const CACHE_TTL_MS = 30_000;

function coerce(raw: Record<string, string>): SiteSettings {
  const out = { ...DEFAULT_SETTINGS } as SiteSettings;
  for (const key of Object.keys(SETTING_TYPES) as (keyof SiteSettings)[]) {
    const v = raw[key];
    if (v === undefined) continue;
    const t = SETTING_TYPES[key];
    if (t === "number") {
      const n = Number(v);
      if (!Number.isNaN(n)) (out[key] as number) = n;
    } else if (t === "boolean") {
      (out[key] as boolean) = v === "true";
    } else {
      (out[key] as string) = v;
    }
  }
  // constrain accent to the design system
  if (!ALLOWED_ACCENTS.includes(out.accent)) out.accent = "coral";
  // constrain the station timezone to a known-safe IANA identifier
  if (!/^Asia\/Tehran$/.test(out.stationTimezone)) out.stationTimezone = "Asia/Tehran";
  return out;
}

export async function getSettings(force = false): Promise<SiteSettings> {
  if (!force && cache && cache.expiresAt > Date.now()) return cache.value;
  // During `next build` static generation (prerender of the built-in 404
  // page through the root layout) no database is reachable — no
  // DATABASE_URL on CI/Workers-Build machines and no Hyperdrive context —
  // so serve the compiled-in defaults and query nothing. Every real page
  // and API route is force-dynamic and reads the database at RUNTIME on
  // the Worker (via Hyperdrive). This is a build-phase-only shortcut, not
  // an error handler: runtime failures still propagate to the caller.
  if (isStaticBuildPhase()) return DEFAULT_SETTINGS;
  const rows = await db.siteSetting.findMany();
  const raw: Record<string, string> = {};
  for (const row of rows) raw[row.key] = row.value;
  const value = coerce(raw);
  cache = { value, expiresAt: Date.now() + CACHE_TTL_MS };
  return value;
}

export function invalidateSettingsCache(): void {
  cache = null;
}

export async function saveSettings(
  updates: Partial<SiteSettings>,
  updatedBy?: string
): Promise<void> {
  const keys = Object.keys(updates) as (keyof SiteSettings)[];
  for (const key of keys) {
    const t = SETTING_TYPES[key];
    const value =
      t === "boolean"
        ? String(updates[key])
        : t === "number"
          ? String(updates[key])
          : (updates[key] as string);
    await db.siteSetting.upsert({
      where: { key },
      create: {
        key,
        value,
        category: categoryOf(key),
        updatedBy: updatedBy ?? null,
      },
      update: { value, updatedBy: updatedBy ?? null },
    });
  }
  invalidateSettingsCache();
}

function categoryOf(key: string): string {
  for (const [cat, keys] of Object.entries(SETTING_CATEGORIES)) {
    if (keys.includes(key)) return cat;
  }
  return "general";
}

/** All keys -> category map (used by the admin settings UI). */
export function settingsKeyList(): { key: string; category: string }[] {
  return Object.keys(SETTING_TYPES).map((key) => ({
    key,
    category: categoryOf(key),
  }));
}
