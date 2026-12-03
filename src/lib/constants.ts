/**
 * Application-wide constants and enumerations.
 * SQLite (development) does not support native enums, so enumerations
 * live here as const objects and are validated with zod at runtime.
 */

export const DEVICE_STATUSES = ["active", "inactive", "maintenance"] as const;
export type DeviceStatus = (typeof DEVICE_STATUSES)[number];

export const READING_SOURCES = ["device", "manual"] as const;
export type ReadingSource = (typeof READING_SOURCES)[number];

export const LOG_LEVELS = ["info", "warn", "error"] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

export const LOG_CATEGORIES = [
  "system",
  "auth",
  "device",
  "api",
  "admin",
  "open-meteo",
  "alerts",
] as const;
export type LogCategory = (typeof LOG_CATEGORIES)[number];

export const API_KEY_KINDS = ["public", "device"] as const;
export type ApiKeyKind = (typeof API_KEY_KINDS)[number];

export const GALLERY_SUBMISSION_STATUSES = [
  "pending",
  "approved",
  "rejected",
] as const;
export type GallerySubmissionStatus = (typeof GALLERY_SUBMISSION_STATUSES)[number];

export const ROLE_KEYS = {
  SUPER_ADMIN: "super_admin",
  ADMIN: "admin",
  OPERATOR: "operator",
} as const;

/** Admin panel permissions (category: "admin") */
export const ADMIN_PERMISSIONS = {
  DASHBOARD_VIEW: "dashboard.view",
  WEATHER_VIEW: "weather.view",
  WEATHER_EDIT: "weather.edit",
  LOCATIONS_MANAGE: "locations.manage",
  SETTINGS_MANAGE: "settings.manage",
  APPEARANCE_MANAGE: "appearance.manage",
  ADMINS_MANAGE: "admins.manage",
  APIKEYS_MANAGE: "apikeys.manage",
  LOGS_VIEW: "logs.view",
  GALLERY_MODERATE: "gallery.moderate",
  ALERTS_MANAGE: "alerts.manage",
} as const;

/** Smart weather alert categories (Feature 1) */
export const ALERT_CATEGORIES = ["heat", "cold", "rain", "wind", "swing"] as const;
export type AlertCategory = (typeof ALERT_CATEGORIES)[number];

export const ALERT_CATEGORY_LABELS: Record<AlertCategory, string> = {
  heat: "گرمای شدید",
  cold: "سرمای غیرمعمول",
  rain: "بارش و رگبار",
  wind: "باد شدید",
  swing: "تغییر ناگهانی هوا",
};

/** Public API key scopes (category: "api") */
export const API_PERMISSIONS = {
  WEATHER_CURRENT_VIEW: "weather.current.view",
  WEATHER_FORECAST_VIEW: "weather.forecast.view",
  WEATHER_HISTORY_VIEW: "weather.history.view",
  WEATHER_COMPARISON_VIEW: "weather.comparison.view",
  DEVICE_INGEST: "device.ingest",
} as const;

/** Role -> seeded admin permission keys */
export const ROLE_PERMISSION_SEED: Record<string, string[]> = {
  [ROLE_KEYS.SUPER_ADMIN]: Object.values(ADMIN_PERMISSIONS),
  [ROLE_KEYS.ADMIN]: [
    ADMIN_PERMISSIONS.DASHBOARD_VIEW,
    ADMIN_PERMISSIONS.WEATHER_VIEW,
    ADMIN_PERMISSIONS.WEATHER_EDIT,
    ADMIN_PERMISSIONS.LOCATIONS_MANAGE,
    ADMIN_PERMISSIONS.SETTINGS_MANAGE,
    ADMIN_PERMISSIONS.APPEARANCE_MANAGE,
    ADMIN_PERMISSIONS.APIKEYS_MANAGE,
    ADMIN_PERMISSIONS.LOGS_VIEW,
    ADMIN_PERMISSIONS.GALLERY_MODERATE,
    ADMIN_PERMISSIONS.ALERTS_MANAGE,
  ],
  [ROLE_KEYS.OPERATOR]: [
    ADMIN_PERMISSIONS.DASHBOARD_VIEW,
    ADMIN_PERMISSIONS.WEATHER_VIEW,
    ADMIN_PERMISSIONS.LOGS_VIEW,
  ],
};

/** Sensor sources — displayed next to every measured value */
export const SENSOR_SOURCES = {
  TEMPERATURE: "AHT20",
  HUMIDITY: "AHT20",
  PRESSURE: "BMP280",
} as const;

/** A reading older than this (minutes) marks the station as offline */
export const DEFAULT_ONLINE_THRESHOLD_MINUTES = 15;

/** Open-Meteo cache default TTL (minutes), configurable in admin panel */
export const DEFAULT_FORECAST_CACHE_TTL_MINUTES = 45;
export const MIN_FORECAST_CACHE_TTL_MINUTES = 5;
export const MAX_FORECAST_CACHE_TTL_MINUTES = 360;

/** Session lifetime */
export const SESSION_TTL_HOURS = 12;

/** Allowed accent themes (appearance is constrained to the design system) */
export const ALLOWED_ACCENTS = ["coral", "teal", "cyan", "amber", "green"] as const;
export type AccentTheme = (typeof ALLOWED_ACCENTS)[number];

/** Device ingestion limits */
export const DEVICE_AUTH_TIMESTAMP_TOLERANCE_SEC = 600; // ±10 minutes
export const DEVICE_NONCE_TTL_MINUTES = 15;

/** Public API defaults */
export const PUBLIC_RATE_LIMIT_PER_MINUTE = 60;
export const DEFAULT_KEY_RATE_LIMIT_PER_MINUTE = 60;
export const DEFAULT_KEY_RATE_LIMIT_PER_DAY = 10_000;

export const OPEN_METEO_ATTRIBUTION = {
  name: "Open-Meteo",
  url: "https://open-meteo.com/",
  docs: "https://open-meteo.com/en/docs",
  license:
    "CC BY 4.0 — https://open-meteo.com/en/terms",
} as const;

export const DASTKHAT_ATTRIBUTION = {
  name: "فونت دستخط",
  url: "https://github.com/dastyar-io/dastkhat-font",
} as const;
