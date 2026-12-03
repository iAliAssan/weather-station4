# راهنمای استقرار | Deployment

## ۱. انتخاب سرویس (تحلیل مقایسه‌ای)

| سرویس | پلن رایگان | سازگاری با معماری | محدودیت‌ها | نتیجه |
| --- | --- | --- | --- | --- |
| **Cloudflare Workers + Hyperdrive** | ورکر ۱۰۰k req/day، Hyperdrive | **مسیر اصلی این شاخه** — OpenNext (`@opennextjs/cloudflare`)، دیتابیس همان Supabase از طریق Hyperdrive؛ **بدون R2 و فقط با سرویس‌های رایگان** | سقف حجم ورکر ۳MB (گزیپ) — این پروژه ~۲.۷MB است ✔؛ سقف CPU در پلن رایگان ~۱۰ms (به نکات §۲.۶) | ✅ استقرار اصلی |
| **Supabase** | دو پروژه، 500MB دیتابیس | PostgreSQL کامل + pgBouncer | پس از ۷ روز غیرفعالی، پروژه pause می‌شود (با فعالیت دوره‌ای جلوگیری می‌شود) | ✅ دیتابیس (بدون تغییر) |
| **Vercel** | Hobby: کافی برای سایت محلی | Next.js بومی (App Router/SSR/API Routes) پشتیبانی کامل | تابع Serverless حداکثر ۱۰ث (Hobby)، بدون سرور همیشگی، سرور سرد | ✅ جایگزین بدون تغییر کد |
| Render | سرویس Web رایگان با خوابیدن | اجرای کامل Node (standalone) | خواب بعد از ۱۵ دقیقه بی‌کاری + ری‌استارت سرد (~30-60s)؛ برای API دستگاه نامطلوب | ⚠️ مناسب حالت کمعمولیت |
| GitHub Pages | فقط محتوای ایستا | ❌ بدون Backend/دیتابیس | اجرای Next SSR و API ممکن نیست | ❌ به‌تنهایی کافی نیست |

**ترکیب پیشنهادی:** Cloudflare Workers + Supabase — پروژه از این شاخه برای Workers آماده شده است (`bun run deploy`). دیتابیس و داده‌های موجود Supabase **بدون هیچ تغییری** باقی می‌مانند.

> جایگزین‌ها (Vercel یا VPS با خروجی standalone) همچنان بدون تغییر کد کار می‌کنند — فقط `bun run build` را به‌جای `bun run cf:build` استفاده کنید.

---

## ۲. استقرار روی Cloudflare Workers (مسیر اصلی)

معماری پس از مهاجرت:

| جزء | پیاده‌سازی |
| --- | --- |
| Runtime | Cloudflare Workers (workerd) با OpenNext — `@opennextjs/cloudflare` |
| دیتابیس | همان PostgreSQL سابیس، از طریق بایندینگ **HYPERDRIVE** (اتصال pool شده) |
| ORM | Prisma با driver adapter (`@prisma/adapter-pg`)؛ روی workerd از موتور WASM استفاده می‌شود (بدون باینری Rust) |
| گزارش‌های مردمی | فقط متنی — ارسال عکس موقتاً غیرفعال است (R2 حذف شد؛ جداول دیتابیس و رکوردهای موجود دست‌نخورده مانده‌اند) |
| رمزها (Secrets) | `ENCRYPTION_KEY`، `IP_HASH_SALT`، `SETUP_SECRET_KEY` (+ اختیاری `OPEN_METEO_API_KEY`) |
| هش رمز مدیران | PBKDF2-SHA256 با WebCrypto (سازگار با Workers)؛ هش‌های قدیمی Argon2id در اولین ورود به‌طور خودکار ارتقا می‌یابند |

### گام ۰ — پیش‌نیازها
1. حساب Cloudflare و ورود CLI:
   ```bash
   bunx wrangler login
   ```
2. رشته اتصال **Pooler (Transaction, port 6543)** سابیس را از `Project Settings → Database → Connection string → URI` بگیرید:
   ```
   postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres
   ```

### گام ۱ — ساخت منابع (یک‌بار)
```bash
# Hyperdrive روی دیتابیس موجود سابیس
bunx wrangler hyperdrive create mahdiabad-db \
  --connection-string "postgresql://postgres.<ref>:<pass>@aws-0-<region>.pooler.supabase.com:6543/postgres"
```
> ⚠️ نیازی به ساخت باکت R2 نیست — هیچ بایندینگ و سرویس R2 در این پروژه استفاده نمی‌شود (استقرار فقط با سرویس‌های رایگان).
شناسه (id) برگردانده‌شده از Hyperdrive را در `wrangler.jsonc` به‌جای `00000000-0000-0000-0000-000000000000` قرار دهید — تا آن زمان فقط پیش‌نمایش محلی کار می‌کند.

### گام ۲ — Secretها
```bash
bunx wrangler secret put ENCRYPTION_KEY     # ⚠️ همان مقدار قبلی — وگرنه رمز HMAC دستگاه‌های موجود قابل رمزگشایی نیست
bunx wrangler secret put IP_HASH_SALT
bunx wrangler secret put SETUP_SECRET_KEY    # پس از ساخت اولین مدیر، حذف یا تغییر دهید
# اختیاری:
bunx wrangler secret put OPEN_METEO_API_KEY
```

### گام ۳ — Build و Deploy
دستی (از مخزن):
```bash
bun install
bun run deploy    # = PRISMA_TARGET=workers build + wrangler deploy
```
یا اتصال Git در داشبورد Cloudflare (**Workers Builds**):
- Build command: `bun run cf:build`
- Deploy command: `bunx wrangler deploy`

> اسکریپت `cf:build` خودش Prisma را برای هدف Workers تولید می‌کند (`scripts/build.mjs` — کلاینت «workerd» با موتور WASM). برای Hostهای Node (Vercel/VPS/CI) همان `bun run build` قدیمی بدون تغییر کار می‌کند.

> **دو نکته مهم درباره پیکربندی:**
> - **نام ورکر:** مقدار `name` در `wrangler.jsonc` باید دقیقاً همان نام ورکر شما در داشبورد Cloudflare باشد — اینجا `weather-station2` (هدف فعلی استقرار). اگر ورکر دیگری دارید، فقط همین یک مقدار را تغییر دهید.
> - **بایندینگ `WORKER_SELF_REFERENCE` حذف شد:** آن بایندینگ سرویس برای revalidation مبتنی بر تگ/ISR است؛ این برنامه هیچ `revalidatePath/revalidateTag` و هیچ مسیر ISR ندارد (همه مسیرها force-dynamic اند)، پس بایندینگ مرده بود و در استقرار خطای «Worker not found» می‌گرفت. اگر در آینده ISR اضافه شد، دوباره با `"service"` برابر نامِ همان ورکر اضافه شود.
> - **حین Build نیازی به `DATABASE_URL` نیست:** در فاز `next build` هیچ پرس‌وجوی دیتابیسی اجرا نمی‌شود (تنها صفحه ۴۰۴ از root layout پیش‌تولید می‌شود و تنظیمات پیش‌فرض کامپایل‌شده را می‌گیرد — ببینید `isStaticBuildPhase` در `src/lib/env.ts`). اتصال دیتابیس فقط در زمان اجرا برقرار می‌شود: از بایندینگ `HYPERDRIVE` (روش اصلی) یا در نبود آن از Secret `DATABASE_URL`.

### گام ۴ — راه‌اندازی اولیه
`https://weather-station2.<account>.workers.dev/admin/setup` → ساخت اولین مدیر کل. (اگر مدیران قبلی روی Supabase موجودند، با همان نام کاربری و رمز قبلی وارد شوند — هش‌ها سازگارند و در اولین ورود به PBKDF2 ارتقا می‌یابند.)

### گام ۵ — پیش‌نمایش محلی (workerd واقعی)
```bash
cp .dev.vars.example .dev.vars      # مقادیر واقعی را بگذازید (git-ignored)
bun run cf:build
bun run preview                     # wrangler dev روی workerd
```
در حالت محلی، Hyperdrive از `localConnectionString` در `wrangler.jsonc` برای اتصال مستقیم به Postgres شما استفاده می‌کند (نام کاربر/رمز/پورت را مطابق instance خودتان تغییر دهید).

### ۲.۶ — نکات پلن رایگان
- **حجم ورکر:** خروجی این پروژه ~۲.۷MB گزیپ است — زیر سقف ۳MB پلن رایگان ✔ (اندازه‌گیری: `bunx wrangler deploy --dry-run`).
- **CPU:** ورود مدیر (PBKDF2 با ۶۰۰k تکرار) ممکن است از سقف ~۱۰ms CPU پلن رایگان عبور کند. ورود مدیر نادر است و حساب پس از ۵ خطا قفل می‌شود؛ در صورت نیاز، پلن Workers پردرآمدی ($۵/ماه) این سقف را برمی‌دارد. ورود **اولین‌بار** مدیرانی که هش قدیمی Argon2id دارند سنگین‌تر است و پس از همان ورود به PBKDF2 ارتقا می‌یابد.
- Hyperdrive روی پلن رایگان در دسترس است؛ R2 و هر سرویس پولی Cloudflare در این پروژه استفاده نمی‌شود.
- ارسال داده ایستگاه: هیچ تغییری لازم نیست — دامنه `workers.dev` HTTPS دارد و همان API `/api/v1/device/readings` با HMAC کار می‌کند.

### ۲.۷ — دیتابیس و Migrationها
- دیتابیس و داده‌های موجود **دست‌نخورده** می‌مانند — هیچ مهاجرت داده‌ای لازم نیست.
- برای اعمال Migrationهای جدید روی Supabase:
  ```bash
  DATABASE_URL="<رشته Pooler>" bunx prisma migrate deploy --schema prisma/schema.postgres.prisma
  ```
- **دیتابیس تازه؟** نقش‌ها و مجوزهای سیستمی باید یک‌بار seed شوند (پیش از ساخت اولین مدیر در `/admin/setup` — وگرنه خطای ۵۰۰ «نقش‌های سیستمی هنوز مقداردهی نشده‌اند» می‌گیرید). دیتابیس موجود که قبلاً seed شده نیازی ندارد:
  ```bash
  DATABASE_URL="<رشته Pooler>" bun scripts/seed-roles-postgres.ts
  ```
  (معادل Postgres اسکریپت `scripts/seed-roles.ts`؛ idempotent و فقط نقش/مجوز — داده‌های سایت را تغییر نمی‌دهد.)

---

## ۳. استقرار روی Vercel + Supabase (جایگزین، بدون تغییر کد)

1. در [vercel.com](https://vercel.com) پروژه جدید ← Import Git Repository ← مخزن پروژه.
2. Environment Variables (برای Production و Preview): `DATABASE_URL` (رشته Supabase pooler)، `ENCRYPTION_KEY`، `IP_HASH_SALT`، `SETUP_SECRET_KEY` (+ اختیاری `OPEN_METEO_API_KEY`).
3. Deploy — Build command پیش‌فرض (`next build`) کافی است.
4. پس از Deploy: `/admin/setup` → ساخت اولین مدیر کل.

## ۴. نکات عملیاتی

- **CORS:** پیش‌فرض same-origin است؛ اگر دامنه جدا برای مصرف API خواستید، در `next.config.ts` هدرهای CORS را برای مبدأهای مجاز اضافه کنید.
- **Rate Limit حافظه‌ای:** در محیط Serverless هر نمونه پنجره خود را دارد (محافظت واقعی‌تر برای کلیدها از سقف‌های دیتابیسی requestCount پیگیری می‌شود). برای سقف‌های سفت‌وسخت، ماژول `src/lib/api/rate-limit.ts` را با Upstash Redis جایگزین کنید (رابط تابع ثابت است).
- **پشتیبان‌گیری:** در Supabase از Database → Backups نسخه روزانه خودکار در پلن رایگان فعال است؛ خروجی دستی: `pg_dump`.
- **پاکسازی دوره‌ای:** اجرای ماهانه (مثلاً با GitHub Actions/Cron):
  ```sql
  DELETE FROM ApiUsageLog WHERE createdAt < now() - interval '90 days';
  DELETE FROM SystemLog     WHERE createdAt < now() - interval '90 days';
  DELETE FROM AdminSession  WHERE expiresAt < now();
  DELETE FROM CacheEntry    WHERE expiresAt < now();
  ```
- **مانیتورینگ ساده:** داشبورد پنل (خطاهای اخیر + وضعیت پیش‌بینی + آخرین ارتباط دستگاه) هر ۶۰ ثانیه رفرش می‌شود؛ برای هشدار فعال، Cron Job اضافه کنید.

## ۵. اجرای مستقل (VPS/Docker)

```bash
bun install
bun run build            # خروجی standalone در .next/standalone (هدف Node)
DATABASE_URL=... ENCRYPTION_KEY=... NODE_ENV=production \
  bun .next/standalone/server.js
```

پشت Nginx/Caddy با HTTPS قرار دهید؛ `X-Forwarded-For` را از پروکسی پاس دهید تا Rate Limit بر اساس IP درست کار کند.
