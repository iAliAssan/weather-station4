/**
 * Minimal seed: roles + permissions ONLY (idempotent).
 * Needed before the first admin can be created via /admin/setup.
 * Deliberately does NOT touch devices, locations or site settings
 * so the current site state is preserved.
 */
import { PrismaClient } from "@prisma/client";
import { ADMIN_PERMISSIONS, API_PERMISSIONS, ROLE_PERMISSION_SEED, ROLE_KEYS } from "../src/lib/constants";

const db = new PrismaClient();

const ADMIN_PERM_META: Record<string, { name: string; description: string; sortOrder: number }> = {
  "dashboard.view": { name: "مشاهده داشبورد", description: "دسترسی به داشبورد مدیریت", sortOrder: 1 },
  "weather.view": { name: "مشاهده داده‌های هواشناسی", description: "مشاهده خوانش‌های ثبت‌شده", sortOrder: 2 },
  "weather.edit": { name: "ویرایش داده‌های هواشناسی", description: "اصلاح یا حذف خوانش‌ها همراه با ثبت گزارش", sortOrder: 3 },
  "locations.manage": { name: "مدیریت مناطق اطراف", description: "افزودن/ویرایش/حذف مناطق مقایسه", sortOrder: 4 },
  "settings.manage": { name: "مدیریت تنظیمات سایت", description: "تغییر تنظیمات ایستگاه، پیش‌بینی و نمایش", sortOrder: 5 },
  "appearance.manage": { name: "مدیریت ظاهر", description: "تغییر متن‌ها و رنگ‌های عمومی", sortOrder: 6 },
  "admins.manage": { name: "مدیریت مدیران", description: "افزودن/ویرایش مدیران و نقش‌ها (فقط مدیر کل)", sortOrder: 7 },
  "apikeys.manage": { name: "مدیریت کلیدهای API", description: "ساخت و مدیریت کلیدهای API", sortOrder: 8 },
  "logs.view": { name: "مشاهده گزارش‌ها", description: "مشاهده گزارش خطاها و رویدادها", sortOrder: 9 },
  "gallery.moderate": { name: "بررسی گزارش‌های مردم", description: "تأیید یا رد مشاهدات آب‌وهوایی ارسالی اهالی", sortOrder: 10 },
  "alerts.manage": { name: "مدیریت هشدارها", description: "تنظیم آستانه‌ها و بررسی هشدارهای آب‌وهوایی", sortOrder: 11 },
};

const API_PERM_META: Record<string, { name: string; description: string; sortOrder: number }> = {
  "weather.current.view": { name: "مشاهده وضعیت فعلی هوا", description: "دسترسی به /api/v1/weather/current", sortOrder: 1 },
  "weather.forecast.view": { name: "مشاهده پیش‌بینی", description: "دسترسی به /api/v1/weather/forecast", sortOrder: 2 },
  "weather.history.view": { name: "مشاهده تاریخچه", description: "دسترسی به /api/v1/weather/history", sortOrder: 3 },
  "weather.comparison.view": { name: "مشاهده مقایسه مناطق", description: "دسترسی به /api/v1/weather/comparison", sortOrder: 4 },
  "device.ingest": { name: "ارسال اطلاعات از دستگاه", description: "مجوز ارسال داده از طریق API دستگاه", sortOrder: 5 },
};

async function main() {
  console.log("→ Seeding permissions…");
  for (const [key, meta] of Object.entries(ADMIN_PERM_META)) {
    await db.permission.upsert({
      where: { key },
      create: { key, ...meta, category: "admin" },
      update: { name: meta.name, description: meta.description },
    });
  }
  for (const [key, meta] of Object.entries(API_PERM_META)) {
    await db.permission.upsert({
      where: { key },
      create: { key, ...meta, category: "api" },
      update: { name: meta.name, description: meta.description },
    });
  }

  console.log("→ Seeding roles…");
  const allPerms = await db.permission.findMany();
  const permByKey = new Map(allPerms.map((p) => [p.key, p]));
  const roleMeta: Record<string, { name: string; description: string }> = {
    [ROLE_KEYS.SUPER_ADMIN]: { name: "مدیر کل", description: "دسترسی کامل به تمام بخش‌ها" },
    [ROLE_KEYS.ADMIN]: { name: "مدیر", description: "مدیریت همه بخش‌ها به‌جز مدیریت مدیران" },
    [ROLE_KEYS.OPERATOR]: { name: "اپراتور", description: "مشاهده داشبورد، داده‌ها و گزارش‌ها" },
  };
  for (const [key, meta] of Object.entries(roleMeta)) {
    const role = await db.role.upsert({
      where: { key },
      create: { key, name: meta.name, description: meta.description, isSystem: true },
      update: { name: meta.name, description: meta.description },
    });
    await db.rolePermission.deleteMany({ where: { roleId: role.id } });
    for (const permKey of ROLE_PERMISSION_SEED[key] ?? []) {
      const perm = permByKey.get(permKey);
      if (perm) {
        await db.rolePermission.create({
          data: { roleId: role.id, permissionId: perm.id },
        });
      }
    }
  }
  console.log("✓ Roles & permissions ready.");
}

main().finally(() => db.$disconnect());
