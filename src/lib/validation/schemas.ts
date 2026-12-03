/**
 * Zod validation schemas for every API input.
 */
import { z } from "zod";
import {
  DEVICE_STATUSES,
  GALLERY_SUBMISSION_STATUSES,
  ALLOWED_ACCENTS,
} from "@/lib/constants";

// --- Device readings ------------------------------------------------------

export const deviceReadingSchema = z.object({
  temperature: z
    .number()
    .min(-50, "دمای محیط نمی‌تواند کمتر از ۵۰- درجه باشد.")
    .max(70, "دمای محیط نمی‌تواند بیشتر از ۷۰ درجه باشد.")
    .nullable()
    .optional(),
  humidity: z
    .number()
    .min(0, "رطوبت نمی‌تواند کمتر از ۰ درصد باشد.")
    .max(100, "رطوبت نمی‌تواند بیشتر از ۱۰۰ درصد باشد.")
    .nullable()
    .optional(),
  pressure: z
    .number()
    .min(300, "فشار هوا معتبر نیست (کمتر از ۳۰۰ hPa).")
    .max(1100, "فشار هوا معتبر نیست (بیشتر از ۱۱۰۰ hPa).")
    .nullable()
    .optional(),
  device_id: z
    .string()
    .min(3)
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/, "شناسه دستگاه فقط می‌تواند شامل حرف، رقم، خط تیره و زیرخط باشد."),
  timestamp: z.string().datetime({ offset: true }).optional(),
  // BMP280 chip temperature is accepted for diagnostics but is NEVER
  // exposed as ambient temperature (see docs/DEVICE-INTEGRATION.md).
  chip_temperature: z.number().min(-40).max(125).nullable().optional(),
});

export type DeviceReadingInput = z.infer<typeof deviceReadingSchema>;

// --- History query ---------------------------------------------------------

export const historyQuerySchema = z.object({
  from: z.string().optional(), // ISO date or YYYY-MM-DD (Jalali handled by UI)
  to: z.string().optional(),
  range: z.enum(["24h", "7d", "30d"]).optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
  pageSize: z.coerce.number().int().min(1).max(200).optional(),
  order: z.enum(["asc", "desc"]).optional(),
});

// --- Auth -------------------------------------------------------------------

export const loginSchema = z.object({
  username: z.string().min(1, "نام کاربری الزامی است.").max(64),
  password: z.string().min(1, "رمز عبور الزامی است.").max(256),
});

export const setupSchema = z.object({
  setupKey: z.string().min(1, "کلید راه‌اندازی الزامی است.").max(256),
  username: z
    .string()
    .min(3, "نام کاربری باید حداقل ۳ نویسه باشد.")
    .max(64)
    .regex(/^[a-zA-Z0-9._-]+$/, "نام کاربری فقط می‌تواند شامل حروف انگلیسی، رقم، نقطه، خط تیره و زیرخط باشد."),
  displayName: z.string().min(2, "نام نمایشی الزامی است.").max(100),
  email: z.string().email("ایمیل معتبر نیست.").max(190).optional().or(z.literal("")),
  password: z.string().min(10, "رمز عبور باید حداقل ۱۰ نویسه باشد.").max(128),
});

// --- Admin management ---------------------------------------------------------

export const createAdminSchema = z.object({
  username: z
    .string()
    .min(3)
    .max(64)
    .regex(/^[a-zA-Z0-9._-]+$/),
  displayName: z.string().min(2).max(100),
  email: z.string().email().max(190).optional().or(z.literal("")),
  password: z.string().min(10).max(128),
  roleId: z.string().min(1),
});

export const updateAdminSchema = z.object({
  isActive: z.boolean().optional(),
  roleId: z.string().min(1).optional(),
  displayName: z.string().min(2).max(100).optional(),
  password: z.string().min(10).max(128).optional(),
});

// --- Nearby locations -----------------------------------------------------

export const locationSchema = z.object({
  name: z.string().min(2, "نام منطقه الزامی است.").max(100),
  slug: z
    .string()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9-]+$/, "شناسه منطقه باید با حروف کوچک انگلیسی، رقم و خط تیره نوشته شود."),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  sortOrder: z.number().int().min(0).max(1000).optional(),
  isActive: z.boolean().optional(),
  showTemperature: z.boolean().optional(),
  showHumidity: z.boolean().optional(),
  showPressure: z.boolean().optional(),
  showSkyCondition: z.boolean().optional(),
  showRainProbability: z.boolean().optional(),
  showWind: z.boolean().optional(),
});

export const locationUpdateSchema = locationSchema.partial();

// --- API keys ---------------------------------------------------------------

export const apiKeyCreateSchema = z.object({
  name: z.string().min(2, "نام کلید الزامی است.").max(100),
  description: z.string().max(500).optional(),
  kind: z.enum(["public", "device"]).default("public"),
  permissions: z.array(z.string()).min(1, "حداقل یک مجوز انتخاب کنید."),
  expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
  rateLimitPerMinute: z.number().int().min(1).max(600).optional(),
  rateLimitPerDay: z.number().int().min(1).max(1_000_000).optional(),
});

export const apiKeyUpdateSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  description: z.string().max(500).optional(),
  isActive: z.boolean().optional(),
  revoked: z.boolean().optional(),
  permissions: z.array(z.string()).optional(),
  expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
  rateLimitPerMinute: z.number().int().min(1).max(600).optional(),
  rateLimitPerDay: z.number().int().min(1).max(1_000_000).optional(),
});

// --- Settings ----------------------------------------------------------------

export const settingsUpdateSchema = z.object({
  siteName: z.string().min(2).max(120).optional(),
  siteTitle: z.string().min(2).max(160).optional(),
  siteDescription: z.string().max(500).optional(),
  siteAbout: z.string().max(4000).optional(),
  siteContact: z.string().max(500).optional(),
  footerText: z.string().max(200).optional(),
  stationDeviceId: z.string().min(3).max(64).optional(),
  stationLatitude: z.number().min(-90).max(90).optional(),
  stationLongitude: z.number().min(-180).max(180).optional(),
  stationTimezone: z.string().max(64).optional(),
  coordsConfirmed: z.boolean().optional(),
  onlineThresholdMinutes: z.number().int().min(1).max(1440).optional(),
  forecastCacheTtlMinutes: z.number().int().min(5).max(360).optional(),
  forecastDays: z.number().int().min(1).max(16).optional(),
  showForecast: z.boolean().optional(),
  showComparison: z.boolean().optional(),
  showCharts: z.boolean().optional(),
  showAbout: z.boolean().optional(),
  accent: z.enum(ALLOWED_ACCENTS).optional(),
  homeHeroText: z.string().max(200).optional(),
});

// --- Devices (admin) ------------------------------------------------------------

export const deviceCreateSchema = z.object({
  deviceId: z
    .string()
    .min(3)
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/),
  name: z.string().min(2).max(100),
  description: z.string().max(500).optional(),
  status: z.enum(DEVICE_STATUSES).optional(),
  isTest: z.boolean().optional(),
});

export const deviceUpdateSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  description: z.string().max(500).optional(),
  status: z.enum(DEVICE_STATUSES).optional(),
  isTest: z.boolean().optional(),
  firmware: z.string().max(64).optional(),
  notes: z.string().max(1000).optional(),
  rotateSecret: z.boolean().optional(),
});

// --- Gallery (future) --------------------------------------------------------------

export const gallerySubmissionSchema = z.object({
  submitterName: z.string().min(2).max(100),
  contactInfo: z.string().max(190).optional(),
  description: z.string().max(1000).optional(),
});

export const galleryReviewSchema = z.object({
  status: z.enum(GALLERY_SUBMISSION_STATUSES),
  reviewNote: z.string().max(500).optional(),
});
