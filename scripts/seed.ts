/**
 * Base system seed: roles, permissions, devices, nearby locations
 * and default site settings. Idempotent — safe to run repeatedly.
 *
 * Usage: bun scripts/seed.ts
 */
import { PrismaClient } from "@prisma/client";
import { randomBytes } from "node:crypto";

const db = new PrismaClient();

const ADMIN_PERMS: { key: string; name: string; description: string; sortOrder: number }[] = [
  { key: "dashboard.view", name: "مشاهده داشبورد", description: "دسترسی به داشبورد مدیریت", sortOrder: 1 },
  { key: "weather.view", name: "مشاهده داده‌های هواشناسی", description: "مشاهده خوانش‌های ثبت‌شده", sortOrder: 2 },
  { key: "weather.edit", name: "ویرایش داده‌های هواشناسی", description: "اصلاح یا حذف خوانش‌ها همراه با ثبت گزارش", sortOrder: 3 },
  { key: "locations.manage", name: "مدیریت مناطق اطراف", description: "افزودن/ویرایش/حذف مناطق مقایسه", sortOrder: 4 },
  { key: "settings.manage", name: "مدیریت تنظیمات سایت", description: "تغییر تنظیمات ایستگاه، پیش‌بینی و نمایش", sortOrder: 5 },
  { key: "appearance.manage", name: "مدیریت ظاهر", description: "تغییر متن‌ها و رنگ‌های عمومی", sortOrder: 6 },
  { key: "admins.manage", name: "مدیریت مدیران", description: "افزودن/ویرایش مدیران و نقش‌ها (فقط مدیر کل)", sortOrder: 7 },
  { key: "apikeys.manage", name: "مدیریت کلیدهای API", description: "ساخت و مدیریت کلیدهای API", sortOrder: 8 },
  { key: "logs.view", name: "مشاهده گزارش‌ها", description: "مشاهده گزارش خطاها و رویدادها", sortOrder: 9 },
  { key: "gallery.moderate", name: "بررسی گزارش‌های مردم", description: "تأیید یا رد مشاهدات آب‌وهوایی ارسالی اهالی", sortOrder: 10 },
  { key: "alerts.manage", name: "مدیریت هشدارها", description: "تنظیم آستانه‌ها و بررسی هشدارهای آب‌وهوایی", sortOrder: 11 },
];

const API_PERMS: { key: string; name: string; description: string; sortOrder: number }[] = [
  { key: "weather.current.view", name: "مشاهده وضعیت فعلی هوا", description: "دسترسی به /api/v1/weather/current", sortOrder: 1 },
  { key: "weather.forecast.view", name: "مشاهده پیش‌بینی", description: "دسترسی به /api/v1/weather/forecast", sortOrder: 2 },
  { key: "weather.history.view", name: "مشاهده تاریخچه", description: "دسترسی به /api/v1/weather/history", sortOrder: 3 },
  { key: "weather.comparison.view", name: "مشاهده مقایسه مناطق", description: "دسترسی به /api/v1/weather/comparison", sortOrder: 4 },
  { key: "device.ingest", name: "ارسال اطلاعات از دستگاه", description: "مجوز ارسال داده از طریق API دستگاه", sortOrder: 5 },
];

const ROLES = [
  { key: "super_admin", name: "مدیر کل", description: "دسترسی کامل به تمام بخش‌ها", isSystem: true },
  { key: "admin", name: "مدیر", description: "مدیریت همه بخش‌ها به‌جز مدیریت مدیران", isSystem: true },
  { key: "operator", name: "اپراتور", description: "مشاهده داشبورد، داده‌ها و گزارش‌ها", isSystem: true },
];

const ROLE_PERMS: Record<string, string[]> = {
  super_admin: ADMIN_PERMS.map((p) => p.key),
  admin: [
    "dashboard.view",
    "weather.view",
    "weather.edit",
    "locations.manage",
    "settings.manage",
    "appearance.manage",
    "apikeys.manage",
    "logs.view",
    "gallery.moderate",
    "alerts.manage",
  ],
  operator: ["dashboard.view", "weather.view", "logs.view"],
};

const LOCATIONS = [
  { name: "رویدر", slug: "ruydar", latitude: 27.4702, longitude: 55.4195, sortOrder: 1 },
  { name: "فین", slug: "fin", latitude: 27.6322, longitude: 55.8853, sortOrder: 2 },
  { name: "بندرعباس", slug: "bandarabbas", latitude: 27.1832, longitude: 56.2665, sortOrder: 3 },
];

const SETTINGS: Record<string, string> = {
  siteName: "ایستگاه هواشناسی مهدی‌آباد",
  siteTitle: "هواشناسی مهدی‌آباد",
  siteDescription:
    "مرجع اختصاصی آب‌وهوای روستای مهدی‌آباد — داده‌های اندازه‌گیری‌شده ایستگاه محلی و پیش‌بینی Open-Meteo",
  siteAbout:
    "ایستگاه هواشناسی مهدی‌آباد با هدف ثبت و نمایش دقیق وضعیت آب‌وهوای روستای مهدی‌آباد راه‌اندازی شده است. داده‌های دما و رطوبت با سنسور AHT20 و فشار هوا با سنسور BMP280 اندازه‌گیری و از طریق ایستگاه محلی به سرور ارسال می‌شود.",
  siteContact: "",
  footerText: "ساخته‌شده برای اهالی مهدی‌آباد",
  stationDeviceId: "mahdiabad-station-01",
  // مختصات دقیق روستای مهدی‌آباد — تأییدشده
  stationLatitude: "27.560109",
  stationLongitude: "55.445915",
  stationTimezone: "Asia/Tehran",
  coordsConfirmed: "true",
  onlineThresholdMinutes: "15",
  forecastCacheTtlMinutes: "45",
  forecastDays: "7",
  showForecast: "true",
  showComparison: "true",
  showCharts: "true",
  showAbout: "true",
  accent: "teal",
  homeHeroText: "وضعیت لحظه‌ای آب‌وهوای مهدی‌آباد",
};

async function main() {
  console.log("→ Seeding permissions…");
  for (const p of ADMIN_PERMS) {
    await db.permission.upsert({
      where: { key: p.key },
      create: { ...p, category: "admin" },
      update: { name: p.name, description: p.description },
    });
  }
  for (const p of API_PERMS) {
    await db.permission.upsert({
      where: { key: p.key },
      create: { ...p, category: "api" },
      update: { name: p.name, description: p.description },
    });
  }

  console.log("→ Seeding roles…");
  const allPerms = await db.permission.findMany();
  const permByKey = new Map(allPerms.map((p) => [p.key, p]));
  for (const role of ROLES) {
    const created = await db.role.upsert({
      where: { key: role.key },
      create: role,
      update: { name: role.name, description: role.description },
    });
    const wanted = ROLE_PERMS[role.key] ?? [];
    await db.rolePermission.deleteMany({ where: { roleId: created.id } });
    for (const key of wanted) {
      const perm = permByKey.get(key);
      if (perm) {
        await db.rolePermission.create({
          data: { roleId: created.id, permissionId: perm.id },
        });
      }
    }
  }

  console.log("→ Seeding devices…");
  const secret = randomBytes(32).toString("base64url");
  // NOTE: without ENCRYPTION_KEY the secret cannot be encrypted; the
  // device is still registered so the station ID exists, and the admin
  // can rotate the secret from the panel once ENCRYPTION_KEY is set.
  let secretEnc: string | null = null;
  if (process.env.ENCRYPTION_KEY && process.env.ENCRYPTION_KEY.length >= 32) {
    const { createCipheriv, createHash } = await import("node:crypto");
    const key = createHash("sha256").update(process.env.ENCRYPTION_KEY).digest();
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    const enc = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    secretEnc = Buffer.concat([iv, tag, enc]).toString("base64");
  }
  await db.device.upsert({
    where: { deviceId: "mahdiabad-station-01" },
    create: {
      deviceId: "mahdiabad-station-01",
      name: "ایستگاه هواشناسی مهدی‌آباد",
      description:
        "ایستگاه محلی روستای مهدی‌آباد — Raspberry Pi Pico + AHT20 + BMP280 + SIM800C",
      status: "active",
      isTest: false,
      secretEnc,
      secretHint: secret.slice(-4),
      secretUpdatedAt: secretEnc ? new Date() : null,
    },
    update: {},
  });

  console.log("→ Seeding nearby locations…");
  for (const loc of LOCATIONS) {
    await db.nearbyLocation.upsert({
      where: { slug: loc.slug },
      create: loc,
      update: { name: loc.name, latitude: loc.latitude, longitude: loc.longitude },
    });
  }

  console.log("→ Seeding site settings…");
  for (const [key, value] of Object.entries(SETTINGS)) {
    await db.siteSetting.upsert({
      where: { key },
      create: { key, value },
      update: {},
    });
  }

  console.log("✓ Seed complete.");
  console.log(
    "  اولین مدیر را از طریق /admin/setup با SETUP_SECRET_KEY بسازید."
  );
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
