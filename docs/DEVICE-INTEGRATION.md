# راهنمای اتصال ایستگاه هواشناسی | Device Integration

این سند نحوه اتصال ایستگاه سخت‌افزاری مهدی‌آباد (Raspberry Pi Pico + RP2040 + MicroPython + AHT20 + BMP280 + SIM800C) به Backend را شرح می‌دهد.

## ۱. تجهیزات و نقش سنسورها

| قطعه | نقش |
| --- | --- |
| Raspberry Pi Pico (RP2040) | جمع‌آوری داده، امضا و ارسال |
| AHT20 | **دمای محیط** و **رطوبت نسبی** — تنها منبع دمای محیط |
| BMP280 | **فشار هوا** (hPa) — دمای داخلی تراشه فقط برای عیب‌یابی |
| SIM800C | ارسال داده به سرور |

> ⚠️ **مهم:** دمای داخلی BMP280 به دلیل گرمای خود تراشه با دمای محیط تفاوت دارد و در هیچ شرایطی به‌عنوان دمای محیط ارسال/ذخیره نمی‌شود. در صورت نیاز می‌توانید آن را در فیلد جداگانه `chip_temperature` برای عیب‌یابی بفرستید؛ سرور آن را ذخیره نمی‌کند.

## ۲. آماده‌سازی روی سرور

1. `ENCRYPTION_KEY` را در `.env` تنظیم کنید (≥۳۲ نویسه تصادفی) — بدون آن ساخت رمز دستگاه غیرفعال است.
2. پنل مدیریت ← «داده‌های هواشناسی» ← بخش دستگاه‌ها ← دستگاه `mahdiabad-station-01` ← **چرخش رمز**.
3. **رمز HMAC نمایش‌داده‌شده را فقط همین یک‌بار ذخیره کنید** (در سرور فقط نسخه رمزنگاری‌شده نگه داشته می‌شود و بازیابی آن ممکن نیست).

## ۳. قرارداد ارسال داده

**اندپوینت:** `POST /api/v1/device/readings`

**هدرها:**

```
Content-Type: application/json
X-Device-Id: mahdiabad-station-01
X-Timestamp: <unix seconds>          # تلورانس ±۶۰۰ ثانیه
X-Nonce: <hex 8..64 chars>           # یک‌بارمصرف — هرگز تکرار نشود
X-Signature: <hex hmac-sha256>
```

**رشته امضا (canonical string):**

```
device_id + "\n" + timestamp + "\n" + nonce + "\n" + sha256_hex(body)
```

`body` باید **دقیقاً همان بایت‌های ارسالی** باشد (فاصله یا ترتیب متفاوت، امضا را باطل می‌کند).

**بدنه نمونه:**

```json
{
  "temperature": 24.5,
  "humidity": 42.8,
  "pressure": 1013.2,
  "device_id": "mahdiabad-station-01",
  "timestamp": "2026-12-01T20:30:00Z"
}
```

- همه فیلدهای سنسوری می‌توانند `null` باشند (خرابی سنسور)؛ حداقل یک مقدار باید موجود باشد.
- `timestamp` اختیاری است؛ اگر فرستاده نشود زمان سرور ثبت می‌شود.
- محدوده‌های پذیرفته‌شده: دما ‎-۵۰..۷۰، رطوبت ۰..۱۰۰، فشار ۳۰۰..۱۱۰۰ hPa.
- داده تکراری (همان `deviceId` + `measuredAt`) به‌صورت `duplicate_ignored` پاسخ می‌گیرد و خطا محسوب نمی‌شود.

## ۴. نمونه کامل MicroPython (بدون وابستگی بیرونی)

```python
import network, urequests, ujson, uos, utime, uhashlib, uhmac

SERVER   = "https://your-domain.example"      # آدرس سایت
DEVICE_ID = "mahdiabad-station-01"
SECRET    = "paste-the-hmac-secret-here"      # از پنل مدیریت

def sha256_hex(data: bytes) -> str:
    return uhashlib.sha256(data).hexdigest()

def send_reading(temperature, humidity, pressure):
    body = ujson.dumps({
        "temperature": temperature,
        "humidity": humidity,
        "pressure": pressure,
        "device_id": DEVICE_ID,
    })
    ts = str(int(utime.time()))
    nonce = sha256_hex(str(utime.ticks_us()) + DEVICE_ID)[:24]  # hex, یک‌بارمصرف
    canonical = DEVICE_ID + "\n" + ts + "\n" + nonce + "\n" + sha256_hex(body.encode())
    signature = uhmac.new(SECRET.encode(), canonical.encode(), uhashlib.sha256).hexdigest()

    res = urequests.post(
        SERVER + "/api/v1/device/readings",
        data=body.encode(),
        headers={
            "Content-Type": "application/json",
            "X-Device-Id": DEVICE_ID,
            "X-Timestamp": ts,
            "X-Nonce": nonce,
            "X-Signature": signature,
        },
    )
    print(res.status_code, res.text)
    res.close()

# نمونه: هر ۱۰ دقیقه
# while True:
#     t, h = aht20.read()          # دما و رطوبت از AHT20
#     p = bmp280.pressure_hpa()    # فشار از BMP280
#     send_reading(t, h, p)
#     utime.sleep(600)
```

**تست سریع سمت سرور (Node/Bun):** `bun scripts/test-device-send.ts` — پنج سناریو (درست، تکراری، امضای غلط، مقدار خارج از محدوده، بدون احراز هویت) را اجرا می‌کند.

## ۵. وضعیت HTTPS و SIM800C — محدودیت شناخته‌شده

تا امروز پشتیبانی قطعی SIM800C از TLS 1.2 (مخصوصاً با گواهی‌های سرورهای مدرن) تضمین‌شده نیست و باید روی سیم‌کارت/اپراتور و فریم‌ور ماژول تست شود. بر همین اساس:

1. **حالت امن (پیش‌فرض و توصیه‌شده):** ارسال روی HTTPS. اگر ماژول TLS برقرار نکرد:
2. **حالت HTTP + HMAC:** پروتکل این پروژه طوری طراحی شده که **رمز مشترک، رمز عبور یا اطلاعات مدیریتی هرگز روی شبکه ارسال نمی‌شود**؛ فقط داده عمومی آب‌وهوا + امضا منتقل می‌شود. با HMAC:
   - جعل داده ممکن نیست (نیاز به رمز مشترک دارد)
   - Replay ممکن نیست (Nonce + Timestamp)
   - محرمانگی لازم نیست (داده آب‌وهوا عمومی است)
   اما **دقت کنید HMAC رمزنگاری نیست**؛ اگر در آینده داده خصوصی ارسال شود، HTTPS الزامی است.
3. **تا تأیید نهایی روش ارتباطی:** از پنل، دستگاه را در وضعیت `maintenance` نگه دارید یا ارسال را محدود کنید تا داده مشکوک/آزمایشی با داده واقعی اشتباه نشود.

> پیشنهاد برای بررسی: به‌روزرسانی فریم‌ور SIM800C به آخرین نسخه (پشتیبانی TLS 1.2 + SNI)، استفاده از `Connection: close`، و در صورت شکست کامل TLS، جایگزینی ماژول با SIM7600/A7670 یا ESP8266/ESP32 (WiFi) — معماری Backend مستقل از روش ارسال است و فقط همین اندپوینت را صدا می‌زند.

## ۶. همگام‌سازی زمان

تلورانس زمان سرور ±۱۰ دقیقه است. Pico RTC را هنگام بوت (مثلاً از پاسخ سرور یا NTP از طریق SIM800C) تنظیم کنید؛ در غیر این صورت درخواست‌ها با خطای «زمان ارسال درخواست خارج از بازه مجاز است» رد می‌شوند. راه حل ساده: اگر `timestamp` را نفرستید، سرور زمان خود را ثبت می‌کند (دقت چند ثانیه کافی است).

## ۷. عیب‌یابی

| خطا | علت رایج | راه‌حل |
| --- | --- | --- |
| 401 امضای نامعتبر | تفاوت بایت‌های body، ترتیب رشته امضا، رمز قدیمی | body دقیقاً همان امضاشده باشد؛ رمز را از پنل دوباره بگیرید |
| 401 Nonce تکراری | Nonce دوباره استفاده شده | Nonce از ردیف تصادفی/زمان‌بندی منحصربه‌فرد |
| 401 خارج از بازه زمانی | ساعت دستگاه ناهماهنگ | بند ۶ |
| 403 دستگاه فعال نیست | وضعیت دستگاه در پنل | فعال‌سازی از پنل |
| 422 | مقدار خارج از محدوده یا فیلد نامعتبر | بازبینی مقادیر سنسور |
| 413 | بدنه > 8KB | فرمت جمع‌وجور JSON |
