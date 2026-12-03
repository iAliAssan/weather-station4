# دیتابیس | Database

## ۱. نمای کلی

- **ORM:** Prisma
- **تولید (استقرار):** PostgreSQL — اسکیمای `prisma/schema.postgres.prisma` و Migrationهای `prisma/migrations/`
- **استقرار Cloudflare Workers:** همان اسکیمای PG با `previewFeatures = ["driverAdapters"]` و خروجی پیش‌فرض `node_modules/.prisma/client` تولید می‌شود؛ روی workerd کلاینت از مسیر شرطی «workerd» روی موتور WASM اجرا می‌شود (بدون باینری Rust). اسکریپت هدف‌دار: `scripts/build.mjs`.
- **توسعه محلی:** SQLite — اسکیمای `prisma/schema.prisma` (تولید خودکار نسخه PG با `node scripts/gen-postgres-schema.mjs`)
- **مقیاس زمان:** همه زمان‌ها UTC ذخیره و در نمایش به منطقه زمانی تنظیم‌شده (پیش‌فرض `Asia/Tehran`) تبدیل می‌شوند.
- چون SQLite از `enum/Json/Decimal` پشتیبانی نمی‌کند، مقادیر شمارشی به‌صورت `String` با اعتبارسنجی Zod در کد و مقادیر اندازه‌گیری به‌صورت `Float` ذخیره می‌شوند — این انتخاب، اسکیما را بین دو PROVIDER یکسان نگه می‌دارد.

## ۲. جداول (۱۸ جدول)

### ۱) `WeatherReading` — خوانش‌های ایستگاه
| فیلد | نوع | توضیح |
| --- | --- | --- |
| `id` | String (cuid) | کلید اصلی |
| `deviceId` | String | FK → `Device.deviceId` (حذف آبشاری) |
| `temperature` | Float? | دمای محیط — **فقط AHT20** (°C) |
| `humidity` | Float? | رطوبت نسبی — AHT20 (٪) |
| `pressure` | Float? | فشار هوا — BMP280 (hPa) |
| `measuredAt` | DateTime | زمان اندازه‌گیری (UTC) — اعلام دستگاه |
| `receivedAt` | DateTime | زمان دریافت روی سرور (UTC) |
| `source` | String | `device` یا `manual` |
| `note` | String? | یادداشت مدیر |

ایندکس‌ها: یکتای `(deviceId, measuredAt)` (ضد تکرار)، `measuredAt`، `(deviceId, measuredAt)` — کوئری‌های بازه‌ای سریع.

> **نکته حیاتی:** دمای داخلی تراشه BMP280 (`chip_temperature`) در فرمت ورودی پذیرفته می‌شود اما **ذخیره نمی‌شود**؛ دمای محیط تنها از AHT20 است.

### ۲) `ForecastData` — پیش‌بینی نرمال‌شده
ذخیره آخرین snapshot پیش‌بینی روزانه برای هر مکان (برای رکوردهای اقلیمی آینده).
فیلدها: `provider` (open-meteo)، `locationKey` (station یا slug منطقه)، `forecastDate`، `weatherCode` (WMO)، `tempMin/tempMax`، `precipitationProb`، `precipitationSum`، `windSpeedMax`، `windDirection`، `sunrise/sunset`، `fetchedAt`.
یکتا: `(provider, locationKey, forecastDate)`.

### ۳) `Device` — دستگاه‌ها
`deviceId` (کلید)، `name`، `description`، `status` (active/inactive/maintenance)، `isTest`، `secretEnc` (رمز HMAC با AES-256-GCM)، `secretHint` (۴ نویسه آخر برای شناسایی)، `secretUpdatedAt`، `firmware`، `notes`، `lastSeenAt`، `lastReadingAt`.

### ۴) `Admin` — مدیران
`username` (یکتا)، `displayName`، `email?`، `passwordHash` (Argon2id)، `roleId` → Role، `isActive`، `mustChangePassword`، `lastLoginAt`، `failedLoginCount`، `lockedUntil`، `createdById`.

### ۵) `Role` — نقش‌ها
`key` (super_admin/admin/operator)، `name`، `description`، `isSystem` (نقش‌های سیستمی حذف/ویرایش نمی‌شوند).

### ۶) `Permission` — مجوزها
`key` (یکتا)، `name`، `category` (`admin` برای پنل / `api` برای دامنه کلیدها)، `sortOrder`.

### ۷) `RolePermission` — اتصال نقش↔مجوز (کلید ترکیبی)

### ۸) `ApiKey` — کلیدهای API
`name`، `description`، `kind` (public/device)، `keyPrefix` (۱۲ نویسه اول برای جست‌وجو/نمایش)، `keyHash` (SHA-256 کلید کامل — یکتا)، `isActive`، `revokedAt`، `expiresAt`، `rateLimitPerMinute`، `rateLimitPerDay`، `requestCount`، `lastUsedAt`، `deviceId?`، `createdById?`.
> کلید کامل **هرگز** ذخیره نمی‌شود؛ بازیابی آن از دیتابیس ممکن نیست.

### ۹) `ApiKeyPermission` — اتصال کلید↔مجوز

### ۱۰) `ApiUsageLog` — آمار استفاده
`apiKeyId?`، `endpoint`، `method`، `statusCode`، `durationMs`، `ipHash` (هش نمک‌دار — IP خام ذخیره نمی‌شود)، `userAgent`. ایندکس: `(apiKeyId, createdAt)` و `createdAt`.

### ۱۱) `SiteSetting` — تنظیمات
`key` (PK)، `value` (رشته؛ تبدیل نوع در سرویس)، `category`، `updatedBy`.

### ۱۲) `NearbyLocation` — مناطق مقایسه
`name`، `slug` (یکتا)، `latitude/longitude`، `sortOrder`، `isActive` + شش پرچم نمایش (دما، رطوبت، فشار، آسمان، احتمال بارش، باد).

### ۱۳) `SystemLog` — گزارش سیستم
`level` (info/warn/error)، `category` (system/auth/device/api/admin/open-meteo)، `message`، `details` (JSON رشته‌ای، بدون مقدار حساس)، `adminId?`. ایندکس‌های `createdAt`، `(category, createdAt)`، `(level, createdAt)`.

### ۱۴) `GallerySubmission` — گزارش‌های هوای مردم (فعال)
`submitterName`، `contactInfo?`، `description?`، `originalFileName`، `storedFileName`، `fileSize`، `mimeType`، `status` (pending/approved/rejected)، `reviewedById/At`، `reviewNote`. هر ارسال ابتدا `pending` است و تنها پس از تأیید مدیر عمومی می‌شود. ارسال عکس **موقتاً غیرفعال** است (R2 حذف شد — استقرار فقط با سرویس‌های رایگان)؛ گزارش‌ها فقط متنی هستند. ستون‌های تصویر و رکوردهای موجود در دیتابیس دست‌نخورده باقی مانده‌اند تا در آینده بدون مهاجرت schema دوباره فعال شوند.

### ۱۵) `GalleryImage` — تصاویر تأییدشده (آینده)
`submissionId` (یکتا، nullable)، `title`، `fileName`، `width/height`، `capturedAt`، `sortOrder`، `isActive`، `publishedAt`.

### ۱۶) `AdminSession` — نشست‌های مدیران
`tokenHash` (یکتا)، `adminId`، `ipHash?`، `userAgent?`، `expiresAt`، `revokedAt`، `lastSeenAt`.

### ۱۷) `CacheEntry` — کش عمومی
`key` (PK)، `value` (JSON رشته‌ای)، `expiresAt`. کاربردها: پاسخ Open-Meteo (`open-meteo:<locationKey>`) و Nonce‌های یک‌بارمصرف دستگاه (`nonce:<deviceId>:<nonce>`).

### ۱۸) `WeatherAlert` — هشدارهای هوشمند آب‌وهوا
`category` (heat/cold/rain/wind/swing)، `basis` (measured/forecast)، `severity` (high/medium)، `message`، `dedupeKey` (یکتا؛ یک ردیف در روز برای هر دسته/مبنا)، `validFrom/validUntil`، `isActive`. هشدارها فقط از داده تازه ایستگاه یا پیش‌بینی معتبر ساخته می‌شوند و با پایان `validUntil` خودبه‌خود منقضی می‌شوند. آستانه‌ها از تنظیمات سایت (دسته `alerts`) خوانده می‌شوند و در پنل مدیریت قابل تغییرند.

## ۳. Migrationها

```bash
# PostgreSQL (استقرار):
bunx prisma migrate deploy --schema prisma/schema.postgres.prisma

# تولید مجدد SQL پس از تغییر اسکیما (تولید، بدون نیاز به سرور PG):
bunx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.postgres.prisma --script \
  > prisma/migrations/<timestamp>_init/migration.sql

# SQLite (توسعه):
bun run db:push
```

## ۴. بهینه‌سازی خوانایی تاریخچه

- نمودارها حداکثر ۳۰۰ نقطه: در `getChartSeries` نمونه‌برداری میانگین‌گیری انجام می‌شود تا صفحه اصلی با داده حجیم کند نشود.
- جدول تاریخچه با صفحه‌بندی (پیش‌فرض ۲۴/۵۰ ردیف، حداکثر ۲۰۰).
- بازه درخواست تاریخچه در API به ۳۶۶ روز محدود شده تا از کوئری‌های سنگین جلوگیری شود.
- ایندکس مرکب `(deviceId, measuredAt)` مسیر اصلی همه کوئری‌های بازه‌ای است.

## ۵. نگهداری

- پاکسازی نشست‌های منقضی: `pruneSessions()` (قابل فراخوانی به‌صورت دوره‌ای/Cron).
- پاکسازی کش منقضی: حذف ردیف‌های `expiresAt < now` (بدون وابستگی به عملکرد، ردیف‌های کهنه در اولین upsert جایگزین می‌شوند).
- پاکسازی لاگ‌ها: پیشنهاد حذف ردیف‌های `ApiUsageLog` و `SystemLog` قدیمی‌تر از ۹۰ روز (قابل افزودن به Cron).
