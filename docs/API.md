# مستندات API

## ۱. قواعد کلی

- **پیشوند نسخه:** همه اندپوینت‌های عمومی زیر `/api/v1` هستند.
- **احراز هویت:** هدر `Authorization: Bearer <API_KEY>` یا `X-Api-Key: <API_KEY>`. کلید از پنل مدیریت (بخش کلیدهای API) ساخته می‌شود و باید مجوز مربوط به همان اندپوینت را داشته باشد.
- **قالب پاسخ موفق:**

```json
{
  "success": true,
  "data": { ... },
  "meta": { ... }          // اختیاری: اطلاعات تکمیلی
}
```

- **قالب پاسخ خطا:**

```json
{
  "success": false,
  "error": {
    "code": "validation_error",
    "message": "پیام فارسی قابل فهم",
    "details": [ ... ]     // اختیاری
  }
}
```

- **کدهای خطا:** `bad_request` (400)، `unauthorized` (401)، `forbidden` (403)، `not_found` (404)، `conflict` (409)، `payload_too_large` (413)، `validation_error` (422)، `rate_limited` (429)، `internal_error` (500)، `service_unavailable` (503)
- **Rate Limiting:** به‌ازای کلید (قابل تنظیم: پیش‌فرض ۶۰/دقیقه و ۱۰٬۰۰۰/روز). پاسخ 429 شامل پیام فارسی است.
- **لاگ:** همه درخواست‌های کلیددار در `api_usage_logs` ثبت و در پنل قابل مشاهده‌اند (بدون ذخیره IP خام).
- **زمان‌ها:** ISO 8601 و UTC.

---

## ۲. GET `/api/v1/weather/current`

**مجوز لازم:** `weather.current.view`

وضعیت فعلی اندازه‌گیری‌شده توسط ایستگاه محلی (بدون مخلوط شدن با داده پیش‌بینی).

**پاسخ نمونه:**

```json
{
  "success": true,
  "data": {
    "station": {
      "deviceId": "mahdiabad-station-01",
      "name": "ایستگاه هواشناسی مهدی‌آباد",
      "online": true,
      "isTestDevice": false,
      "lastReadingAt": "2026-12-01T20:30:00.000Z"
    },
    "reading": {
      "temperature": 24.5,
      "humidity": 42.8,
      "pressure": 1013.2,
      "measuredAt": "2026-12-01T20:30:00.000Z",
      "receivedAt": "2026-12-01T20:30:12.000Z",
      "units": { "temperature": "°C", "humidity": "%", "pressure": "hPa" },
      "sources": { "temperature": "AHT20", "humidity": "AHT20", "pressure": "BMP280" },
      "changes": {
        "temperature": 0.3,
        "humidity": -1.2,
        "pressure": 0.1,
        "comparedWith": "2026-12-01T20:00:00.000Z"
      }
    }
  },
  "meta": {
    "timezone": "Asia/Tehran",
    "attribution": {
      "temperature": "سنسور AHT20 ایستگاه محلی",
      "humidity": "سنسور AHT20 ایستگاه محلی",
      "pressure": "سنسور BMP280 ایستگاه محلی"
    }
  }
}
```

وقتی داده‌ای نباشد، `reading: null` و پیام «داده‌ای از ایستگاه محلی در دسترس نیست» — هرگز مقدار ساختگی نیست.

---

## ۳. GET `/api/v1/weather/forecast`

**مجوز لازم:** `weather.forecast.view`

پیش‌بینی Open-Meteo برای مختصات ایستگاه (کش‌شده سمت سرور). **این داده مدل است و اندازه‌گیری محسوب نمی‌شود.**

**پارامتر:** ندارد (مختصات و تعداد روز از تنظیمات پنل خوانده می‌شود).

**پاسخ نمونه (خلاصه):**

```json
{
  "success": true,
  "data": {
    "available": true,
    "current": {
      "time": "2026-12-01T20:00",
      "temperature": 23.1,
      "apparentTemperature": 22.8,
      "humidity": 48,
      "pressure": 1012.6,
      "weatherCode": 1,
      "isDay": false,
      "windSpeed": 8.4,
      "windDirection": 315,
      "precipitation": 0
    },
    "hourly": [ { "time": "2026-12-01T21:00", "temperature": 22.4, "humidity": 50, "precipitationProb": 5, "weatherCode": 1, "windSpeed": 7.9 } ],
    "daily": [ { "date": "2026-12-02", "weatherCode": 0, "tempMin": 15.2, "tempMax": 26.8, "precipitationProb": 0, "precipitationSum": 0, "windSpeedMax": 14.2, "sunrise": "2026-12-02T06:31", "sunset": "2026-12-02T17:12" } ],
    "timezone": "Asia/Tehran",
    "fetchedAt": "2026-12-01T20:05:00.000Z"
  },
  "meta": {
    "source": "پیش‌بینی مدل هواشناسی Open-Meteo",
    "stale": false,
    "attribution": "Open-Meteo (https://open-meteo.com/)",
    "cacheTtlMinutes": 45
  }
}
```

**حالت قطع سرویس:** `stale: true` یعنی آخرین داده کش‌شده معتبر سرو می‌شود. `available: false` یعنی هیچ داده‌ای (حتی کش) وجود ندارد.

---

## ۴. GET `/api/v1/weather/history`

**مجوز لازم:** `weather.history.view`

| پارامتر | نوع | پیش‌فرض | توضیح |
| --- | --- | --- | --- |
| `from` | ISO 8601 | ۷ روز قبل | شروع بازه |
| `to` | ISO 8601 | الان | پایان بازه |
| `range` | `24h`/`7d`/`30d` | — | جایگزین from/to |
| `page` | عدد ۱..۱۰۰۰۰ | ۱ | صفحه |
| `pageSize` | ۱..۲۰۰ | ۵۰ | تعداد ردیف |
| `order` | `asc`/`desc` | `desc` | ترتیب زمانی |
| `series` | `24h`/`7d`/`30d` | — | اگر ست شود، سری نمودار (حداکثر ۳۰۰ نقطه) برمی‌گردد |

**محدودیت:** بازه حداکثر ۳۶۶ روز.

**پاسخ نمونه:**

```json
{
  "success": true,
  "data": {
    "from": "2026-11-24T00:00:00.000Z",
    "to": "2026-12-01T23:59:59.000Z",
    "items": [
      {
        "id": "cmx...",
        "deviceId": "mahdiabad-station-01",
        "temperature": 24.1,
        "humidity": 43.0,
        "pressure": 1012.8,
        "measuredAt": "2026-12-01T20:30:00.000Z",
        "receivedAt": "2026-12-01T20:30:12.000Z",
        "source": "device"
      }
    ],
    "summary": {
      "count": 336,
      "tempMin": 14.8, "tempMax": 27.9,
      "humidityMin": 34, "humidityMax": 76,
      "pressureMin": 1009.1, "pressureMax": 1016.3
    }
  },
  "meta": { "page": 1, "pageSize": 50, "total": 336, "totalPages": 7, "sources": { "...": "..." } }
}
```

---

## ۵. GET `/api/v1/weather/comparison`

**مجوز لازم:** `weather.comparison.view`

مقایسه مهدی‌آباد (اندازه‌گیری محلی) با مناطق اطراف (مدل Open-Meteo). هر ردیف `sourceLabel` صریح دارد.

```json
{
  "success": true,
  "data": {
    "available": true,
    "allStale": false,
    "fetchedAt": "2026-12-01T20:05:00.000Z",
    "rows": [
      {
        "key": "station",
        "name": "مهدی‌آباد",
        "isStation": true,
        "sourceLabel": "اندازه‌گیری ایستگاه محلی",
        "temperature": 24.1, "humidity": 43.0, "pressure": 1012.8,
        "skyCondition": null, "weatherCode": null,
        "rainProbability": null, "windSpeed": null,
        "updatedAt": "2026-12-01T20:30:00.000Z",
        "stale": false
      },
      {
        "key": "bandarabbas",
        "name": "بندرعباس",
        "isStation": false,
        "sourceLabel": "پیش‌بینی مدل هواشناسی (Open-Meteo)",
        "temperature": 25.4, "humidity": 55, "pressure": 1011.9,
        "skyCondition": "صاف", "weatherCode": 0,
        "rainProbability": null, "windSpeed": 9.6,
        "updatedAt": "2026-12-01T20:05:00.000Z",
        "stale": false
      }
    ]
  },
  "meta": { "sources": { "station": "اندازه‌گیری ایستگاه محلی (AHT20 / BMP280)", "nearby": "پیش‌بینی مدل هواشناسی Open-Meteo" } }
}
```

---

## ۶. POST `/api/v1/device/readings`

**احراز هویت:** HMAC (نه کلید API) — [راهنمای کامل اتصال دستگاه](DEVICE-INTEGRATION.md)

**هدرها:**

| هدر | توضیح |
| --- | --- |
| `X-Device-Id` | شناسه دستگاه (مثل `mahdiabad-station-01`) |
| `X-Timestamp` | زمان یونیکس‌ثانیه — تلورانس ±۶۰۰ ثانیه |
| `X-Nonce` | هگز تصادفی ۸..۶۴ نویسه، یک‌بارمصرف |
| `X-Signature` | HMAC-SHA256 (hex) روی `deviceId\ntimestamp\nnonce\nsha256hex(body)` |

**بدنه (همه فیلدهای سنسوری nullable — در صورت خرابی سنسور مقدار null بفرستید):**

```json
{
  "temperature": 24.5,
  "humidity": 42.8,
  "pressure": 1013.2,
  "device_id": "mahdiabad-station-01",
  "timestamp": "2026-12-01T20:30:00Z"
}
```

**محدوده‌های معتبر:** دمای محیط ‎-۵۰..۷۰ °C، رطوبت ۰..۱۰۰٪، فشار ۳۰۰..۱۱۰۰ hPa.

**پاسخ‌ها:**
- `201` → `{ "success": true, "data": { "status": "accepted" }, "meta": { "receivedAt": "...", "measuredAt": "..." } }`
- `200` → `status: "duplicate_ignored"` (خوانش تکراری)
- `401` امضای نامعتبر / Nonce تکراری / زمان خارج از بازه
- `403` دستگاه غیرفعال
- `422` خطای اعتبارسنجی + `details`

**نمونه کامل امضا و تست:** `scripts/test-device-send.ts`

---

## ۷. اندپوینت‌های داخلی سایت (بدون کلید، فقط برای کامپوننت‌های خود سایت)

- `GET /api/site/charts?range=24h|7d|30d` — سری نمودار (Rate Limit بر اساس IP)
- `GET /api/site/history?from=..&to=..&page=..&pageSize=..&order=..` — داده صفحه تاریخچه
- `POST /api/site/reports` — ارسال گزارش هوای مردم (multipart: `name`، `description`، `website` هانی‌پات). **ارسال عکس موقتاً غیرفعال است** — فیلد `photo` با پیام خطای فارسی رد می‌شود. Rate Limit: ۳ ارسال در ساعت برای هر IP. همه ارسال‌ها ابتدا `pending` هستند.

این اندپوینت‌ها همان داده عمومی را برمی‌گردانند و برای مصرف بیرونی پشتیبانی نمی‌شوند؛ برای مصرف بیرونی از `/api/v1` با کلید استفاده کنید.

## ۸. اندپوینت‌های مدیریت

زیر `/api/admin/*` و همگی نیازمند Session مدیر هستند (کوکی HttpOnly) + بررسی `Origin` برای متدهای تغییردهنده (CSRF) + مجوز نقش. فهرست کامل در کد و پنل موجود است: `auth/login`، `auth/logout`، `auth/session`، `setup`، `stats`، `readings` (GET/PATCH/DELETE)، `locations` (CRUD)، `settings` (GET/PATCH)، `admins` (GET/POST/PATCH)، `api-keys` (GET/POST/PATCH)، `devices` (GET/POST/PATCH)، `logs` (GET)، `alerts` (GET/PATCH — مدیریت هشدارهای هوشمند، مجوز `alerts.manage`)، `reports` (GET) و `reports/[id]` (PATCH/DELETE — بررسی گزارش‌های مردم، مجوز `gallery.moderate`).
