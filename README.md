# Mahdiabad Weather Station | ایستگاه هواشناسی مهدی‌آباد

وب‌سایت اختصاصی، کامل و امن برای نمایش وضعیت آب‌وهوای **روستای مهدی‌آباد** — ساخته‌شده با Next.js، TypeScript، Tailwind CSS و Prisma.

<div dir="rtl">

این پروژه یک محصول نرم‌افزاری واقعی و قابل استفاده است؛ نه یک قالب نمایشی. صفحه‌های عمومی فارسی و راست‌به‌چپ (RTL) هستند، داده‌های محلی از ایستگاه هواشناسی (Raspberry Pi Pico + سنسورهای AHT20 و BMP280) دریافت و در دیتابیس ذخیره می‌شود، پیش‌بینی هوا از سرویس [Open-Meteo](https://open-meteo.com/) با Cache سمت سرور تهیه می‌شود و کل سیستم از طریق یک پنل مدیریت فارسی کنترل می‌گردد.

</div>

---

## فهرست

- [امکانات](#features)
- [فناوری‌ها](#tech-stack)
- [معماری در یک نگاه](#architecture)
- [پیش‌نیازها](#prerequisites)
- [نصب و اجرا](#installation)
- [راه‌اندازی دیتابیس](#database)
- [ساخت اولین مدیر](#first-admin)
- [اتصال ایستگاه هواشناسی](#device)
- [Build تولیدی](#build)
- [استقرار](#deployment)
- [متغیرهای محیطی](#env)
- [تست‌ها](#tests)
- [داده آزمایشی](#demo-data)
- [مجوزها و انتساب](#license)

<a name="features"></a>

## امکانات

**بخش عمومی (فارسی، RTL، Mobile-First):**
- طراحی بازنویسی‌شده بر اساس مرجع [Weatherly (Dribbble)](https://dribbble.com/shots/27794272-Weather-App-Real-Time-Weather-Insights): گرادیان آسمان کم‌رنگ (`#EAF2FA → #D9E8F5`)، کارت‌های سفید مات با گوشه‌های گرد و سایه بسیار نرم، رنگ تاکیدی مرجانی `#E23E3E`، متن سرمه‌ای `#1B2559` و جداکننده‌های مویی
- صفحه اصلی با وضعیت لحظه‌ای هوا (دما/رطوبت از AHT20 و فشار از BMP280)، هیرو با دمای درشت و حلقه درجه توخالی، کارت تک‌تکه‌ای سنجه‌ها با ۴ خانه و برچسب منبع سنسور (رطوبت/فشار اندازه‌گیری + باد/UV از مدل Open-Meteo)
- پیش‌بینی ۷ روزه + ساعتی از Open-Meteo با تب‌های «امروز/هفته»، نوار ساعتی با پیل برجسته «اکنون» و برچسب واضح «پیش‌بینی مدل هواشناسی»، جدا از داده‌های اندازه‌گیری‌شده
- نمودارهای تعاملی دما/رطوبت/فشار با منحنی نرم و گرادیان، حباب مقدار روی آخرین نقطه و فیلترهای ۲۴ ساعت، ۷ روز و ۱ ماه
- صفحه تاریخچه با تقویم و انتخاب بازه شمسی، جدول خوانش‌ها، صفحه‌بندی و مرتب‌سازی
- مقایسه آب‌وهوای مناطق اطراف (بندرعباس، قشم، میناب — مختصات تأییدشده از سرویس Geocoding پایه Open-Meteo و قابل مدیریت از پنل؛ مقدار پیش‌فرض با `bun scripts/seed-nearby.ts`)
- حالت روشن/تیره (پیش‌فرض: روشن مطابق مرجع)، انیمیشن‌های آب‌وهوایی لایه‌ای SVG (بارش کاملاً عمودی، خورشید مرجانی پشت ابر) با رعایت `prefers-reduced-motion`، نمایش همه اعداد به فارسی و تاریخ شمسی
- بدون سرریز افقی در همه عرض‌های ۳۲۰ تا ۱۵۳۶ پیکسل (تست خودکار: `scripts/test-viewports.sh`)، بدون زوم پینچ/دابل‌تپ (رفتار اپ‌مانند)
- فونت فارسی [دستخط](https://github.com/dastyar-io/dastkhat-font) میزبانی‌شده به‌صورت محلی (بدون وابستگی به CDN بیرونی)

**پنل مدیریت (`/admin`):**
- داشبورد وضعیت (اتصال ایستگاه، دیتابیس، سرویس پیش‌بینی، خطاهای اخیر، آمار API)
- مدیریت داده‌های هواشناسی (جست‌وجو، اصلاح، حذف با ثبت گزارش مدیریتی)
- مدیریت مناطق اطراف (افزودن/ویرایش/حذف/فعال‌سازی و انتخاب ستون‌های نمایشی)
- تنظیمات سایت (نام‌ها، مختصات ایستگاه، منطقه زمانی، TTL کش پیش‌بینی و …)
- مدیریت ظاهر (متن‌ها، نمایش/پنهان‌سازی بخش‌ها، رنگ از پالت مجاز)
- مدیریت مدیران با نقش‌ها (مدیر کل / مدیر / اپراتور) و مجوزهای قابل توسعه
- مدیریت کامل کلیدهای API (ساخت، مجوزها، انقضا، Rate Limit، لغو، آمار استفاده) — کلید کامل فقط یک‌بار نمایش داده می‌شود و فقط هش آن ذخیره می‌گردد
- گزارش‌های سیستم با فیلتر سطح/دسته

**API نسخه‌بندی‌شده (`/api/v1/...`):** — [مستندات کامل](docs/API.md)
- `GET /api/v1/weather/current` — وضعیت فعلی (اندازه‌گیری محلی)
- `GET /api/v1/weather/forecast` — پیش‌بینی Open-Meteo (کش‌شده)
- `GET /api/v1/weather/history` — تاریخچه با صفحه‌بندی
- `GET /api/v1/weather/comparison` — مقایسه مناطق
- `POST /api/v1/device/readings` — دریافت داده از ایستگاه با امضای HMAC

**دسترسی‌پذیری داده در آینده:** جداول گالری تصاویر کاربران (ارسال، بررسی، انتشار) از ابتدا در دیتابیس و Backend آماده است.

<a name="tech-stack"></a>

## فناوری‌ها

| لایه | فناوری |
| --- | --- |
| Frontend | Next.js 16 (App Router)، React 19، TypeScript 5 |
| استایل | Tailwind CSS 4 + کامپوننت‌های shadcn/ui + آیکون‌های Lucide |
| نمودار | Recharts (سبک و واکنش‌گرا) |
| Backend | Next.js API Routes (REST نسخه‌بندی‌شده) |
| دیتابیس | PostgreSQL در استقرار (Supabase) + SQLite برای توسعه محلی، با Prisma ORM |
| احراز هویت مدیران | Session امن با کوکی HttpOnly + هش PBKDF2-SHA256 (WebCrypto — سازگار با Workers) |
| احراز هویت دستگاه | HMAC-SHA256 + Timestamp + Nonce یک‌بارمصرف (ضد Replay) |
| فونت | Dastkhat (متغیر، WOFF2، محلی) |
| تست | Bun test (۴۲ تست واحد) |

> **نکته درباره SQLite/PostgreSQL:** اسکیمای اصلی `prisma/schema.prisma` برای توسعه محلی روی SQLite تنظیم شده و نسخه PostgreSQL آن به‌صورت خودکار با `scripts/gen-postgres-schema.mjs` از روی همان اسکما تولید می‌شود (`prisma/schema.postgres.prisma`). مدل‌ها عمداً بین دو PROVIDER سازگار نگه داشته شده‌اند (بدون enum/Json/Decimal) تا تنها تفاوت، تنظیمات اتصال باشد. Migrationهای PostgreSQL در `prisma/migrations/` موجود است.

<a name="architecture"></a>

## معماری در یک نگاه

```
Browser (fa, RTL)
   │
   ├── صفحات عمومی (SSR) ──► Services ──► Prisma ──► PostgreSQL/SQLite
   │        page.tsx              │                       ▲
   │                             ├── WeatherService (خوانش‌های ایستگاه)
   │                             ├── OpenMeteoService (+Cache در دیتابیس + Fallback)
   │                             └── ComparisonService
   │
   ├── /api/site/*  (اندپوینت‌های داخلی سایت برای کامپوننت‌های تعاملی)
   │
   ├── /api/v1/*    (API عمومی؛ نیازمند کلید API + Rate Limit + لاگ استفاده)
   │        └── POST /api/v1/device/readings ◄── ایستگاه (Pico + SIM800C)
   │                     با هدرهای X-Device-Id / X-Timestamp / X-Nonce / X-Signature
   │
   └── /admin/*     (پنل مدیریت؛ Session امن + نقش‌ها + مجوزها)
            └── /api/admin/*  (همه مسیرهای تغییردهنده دارای بررسی CSRF و مجوز)
```

جزییات کامل: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

<a name="prerequisites"></a>

## پیش‌نیازها

- Node.js 20+ (یا Bun 1.1+)
- PostgreSQL 14+ (یا یک پروژه رایگان Supabase) — برای توسعه سریع، SQLite هم به‌صورت پیش‌فرض کار می‌کند
- Git

<a name="installation"></a>

## نصب و اجرا

```bash
# 1) دریافت کد
git clone https://github.com/ialiassan/mahdiabad-weather-station.git
cd mahdiabad-weather-station

# 2) نصب وابستگی‌ها
bun install        # یا npm install

# 3) تنظیم متغیرهای محیطی
cp .env.example .env
# مقادیر .env را ویرایش کنید (توضیح هر متغیر در فایل)

# 4) تولید کلیدهای تصادفی (نمونه):
#   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"

# 5) ساخت دیتابیس (SQLite برای توسعه):
bun run db:push

# 6) داده‌های پایه (نقش‌ها، مجوزها، دستگاه ایستگاه، مناطق اطراف، تنظیمات)
bun scripts/seed.ts

# 7) اجرای محیط توسعه
bun run dev        # http://localhost:3000
```

<a name="database"></a>

## راه‌اندازی دیتابیس

**توسعه محلی (SQLite):**

```bash
bun run db:push          # اعمال اسکیما
bun scripts/seed.ts      # داده‌های پایه
```

**استقرار (PostgreSQL / Supabase):**

```bash
# DATABASE_URL را به رشته اتصال Supabase تغییر دهید، سپس:
bunx prisma migrate deploy --schema prisma/schema.postgres.prisma
bun scripts/seed.ts      # داده‌های پایه (idempotent)
```

ساختار کامل جداول و روابط: [docs/DATABASE.md](docs/DATABASE.md)

<a name="first-admin"></a>

## ساخت اولین مدیر

1. مقدار `SETUP_SECRET_KEY` را در `.env` تنظیم کنید (رشته تصادفی حداقل ۱۶ نویسه).
2. به آدرس `/admin/setup` بروید (فقط تا زمانی که هیچ مدیری وجود نداشته باشد فعال است).
3. کلید راه‌اندازی + نام کاربری + رمز عبور قوی (حداقل ۱۰ نویسه) را وارد کنید.
4. اولین «مدیر کل» ساخته می‌شود و وارد پنل می‌شوید.

> هیچ رمز عبور پیش‌فرضی در کد وجود ندارد. مدیران بعدی از داخل پنل (مدیریت مدیران) ساخته می‌شوند.

<a name="device"></a>

## اتصال ایستگاه هواشناسی

1. در پنل مدیریت ← «داده‌های هواشناسی» ← بخش دستگاه‌ها، دستگاه ایستگاه (`mahdiabad-station-01`) را باز کرده و با «چرخش رمز» یک رمز مشترک HMAC بگیرید (فقط یک‌بار نمایش داده می‌شود).
2. میکروپایتون Pico باید هر خوانش را این‌گونه امضا کند:

```
body = '{"temperature": 24.5, "humidity": 42.8, "pressure": 1013.2, "device_id": "mahdiabad-station-01"}'
canonical = device_id + "\n" + str(timestamp) + "\n" + nonce + "\n" + sha256_hex(body)
signature = hmac_sha256(secret, canonical).hexdigest()
```

3. درخواست را با هدرهای `X-Device-Id`، `X-Timestamp` (یونیکس‌ثانیه، تلورانس ±۱۰ دقیقه)، `X-Nonce` (هگز یک‌بارمصرف) و `X-Signature` به `POST /api/v1/device/readings` بفرستید.

نمونه کد امضا و تست: `scripts/test-device-send.ts` — راهنمای کامل شامل محدودیت SIM800C/TLS: [docs/DEVICE-INTEGRATION.md](docs/DEVICE-INTEGRATION.md)

<a name="build"></a>

## Build تولیدی

```bash
bun run build       # هدف Node — خروجی standalone در .next/standalone
bun run cf:build    # هدف Cloudflare Workers — ورکر OpenNext در .open-next/worker.js
bun run start       # اجرای خروجی Node تولیدی
```

کنترل کیفیت:

```bash
bun run lint             # ESLint (بدون خطا)
bunx tsc --noEmit        # بررسی نوع TypeScript (بدون خطا)
bun test                 # ۴۲ تست واحد
```

<a name="deployment"></a>

## استقرار

ترکیب اصلی این شاخه: **Cloudflare Workers + Supabase** — با OpenNext روی workerd و دیتابیس موجود از طریق Hyperdrive؛ **بدون R2 و فقط با سرویس‌های رایگان Cloudflare**. ارسال عکس در گزارش‌های مردمی موقتاً غیرفعال است (گزارش‌ها متنی هستند).

```bash
bun install
bun run deploy     # = build هدف Workers + wrangler deploy
```

مراحل کامل (ساخت Hyperdrive، Secretها، پیش‌نمایش محلی با `bun run preview` و نکات پلن رایگان): [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)

جایگزین بدون تغییر کد: **Vercel + Supabase**

```bash
# روی Vercel:
#   1) مخزن را به Vercel وصل کنید
#   2) متغیرهای محیطی .env را در تنظیمات پروژه وارد کنید
#   3) DATABASE_URL را به رشته اتصال Supabase (PostgreSQL, pooled) تغییر دهید
#   4) یک‌بار prisma migrate deploy --schema prisma/schema.postgres.prisma را اجرا کنید
```

راهنمای گام‌به‌گام و نکات محدودیت پلن‌ها: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)

<a name="env"></a>

## متغیرهای محیطی

فایل [.env.example](.env.example) فهرست کامل متغیرها را با توضیح فارسی دارد. خلاصه:

| متغیر | الزامی | توضیح |
| --- | --- | --- |
| `DATABASE_URL` | بله | رشته اتصال PostgreSQL (یا فایل SQLite در توسعه) |
| `ENCRYPTION_KEY` | بله (تولید) | کلید رمزنگاری AES-256-GCM برای رمز HMAC دستگاه‌ها (≥۳۲ نویسه) |
| `IP_HASH_SALT` | توصیه‌شده | نمک هش IP برای لاگ‌های خصوصی‌سازی‌شده |
| `SETUP_SECRET_KEY` | بله (فقط راه‌اندازی) | کلید ساخت اولین مدیر کل |
| `OPEN_METEO_API_KEY` | اختیاری | کلید رایگان Open-Meteo برای سهمیه مستقل از IP مشترک (جلوگیری از 429). از open-meteo.com درخواست کنید |

Open-Meteo بدون کلید هم کار می‌کند (سهمیه روزانه بر پایه IP). در میزبان اشتراکی اگر با خطای 429 مواجه شدید، کلید رایگان غیرتجاری از open-meteo.com بگیرید و در `OPEN_METEO_API_KEY` بگذارید. **هیچ‌گاه فایل `.env` را کامیت نکنید.**

<a name="tests"></a>

## تست‌ها

```bash
bun test
```

پوشش فعلی: تبدیل تاریخ شمسی (الگوریتم jalaali)، کدهای WMO، امضای HMAC و ضد Replay، چرخه رمزنگاری Secret، تولید/هش/اعتبارسنجی کلید API، Rate Limiter، اعتبارسنجی ورودی دستگاه، فرمت اعداد فارسی. تست‌های E2E دستورات `scripts/test-device-send.ts` روی سرور در حال اجرا قابل اجراست.

<a name="demo-data"></a>

## داده آزمایشی (اختیاری و کاملاً مشخص)

برای ارزیابی رابط کاربری قبل از راه‌اندازی ایستگاه واقعی:

```bash
bun scripts/seed-test-data.ts    # افزودن دستگاه «آزمایشی» + ۷ روز داده ساختگی
bun scripts/purge-test-data.ts   # حذف کامل داده آزمایشی و بازگشت به حالت واقعی
```

داده آزمایشی از دستگاهی با نام «دستگاه آزمایشی (داده ساختگی)» ارسال می‌شود و سایت هنگام نمایش آن برچسب زرد «نمایش داده آزمایشی» را نشان می‌دهد. **این داده هرگز به‌عنوان داده واقعی معرفی نمی‌شود.**

<a name="license"></a>

## مجوزها و انتساب

- کد پروژه: مخصوص ایستگاه هواشناسی مهدی‌آباد
- داده پیش‌بینی: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0) — در فوتر و صفحات سایت معرفی شده است
- فونت: [Dastkhat](https://github.com/dastyar-io/dastkhat-font) توسط دستیار — SIL OFL 1.1
- الگوریتم تبدیل تقویم جلالی: بر پایه الگوریتم متن‌باز jalaali (MIT)
