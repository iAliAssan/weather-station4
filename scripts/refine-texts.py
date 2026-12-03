#!/usr/bin/env python3
"""Remaining text refinements for compare page + history pages (RTL-safe)."""
import io, re, sys

def sub(path, pairs):
    with io.open(path, encoding="utf-8") as f:
        s = f.read()
    for old, new in pairs:
        if old not in s:
            print(f"  !! NOT FOUND in {path}: {old[:60]}...")
            continue
        s = s.replace(old, new, 1)
        print(f"  ok: {old[:50]}... -> {new[:50]}...")
    with io.open(path, "w", encoding="utf-8") as f:
        f.write(s)

# ---------- compare page ----------
sub("src/app/compare/page.tsx", [
    ("مقایسه آب\u200cوهوای مناطق اطراف\",\n  description: \"مقایسه وضعیت آب\u200cوهوای مهدی\u200cآباد با رویدر، فین، بندرعباس و مناطق اطراف",
     "هوای مناطق اطراف\",\n  description: \"مقایسه هوای مهدی\u200cآباد با بندرعباس، قشم، میناب و مناطق اطراف"),
    ("aria-label={`وضعیت ${row.name}`}", "aria-label={`هوای ${row.name}`}"),
    (">کش\u200cشده</span>", ">آخرین داده معتبر</span>"),
])

# ---------- history page ----------
sub("src/app/history/page.tsx", [
    ("title: \"تاریخچه هواشناسی\",\n  description: \"تاریخچه دما، رطوبت و فشار هوای ثبت\u200cشده توسط ایستگاه محلی مهدی\u200cآباد",
     "title: \"تاریخچه هوا\",\n  description: \"تاریخچه دما، رطوبت و فشار هوای ثبت\u200cشده در مهدی\u200cآباد"),
    ("<h1 className=\"text-xl font-black\">تاریخچه هواشناسی</h1>",
     "<h1 className=\"text-xl font-black\">تاریخچه هوا</h1>"),
    ("""داده\u200cهای اندازه\u200cگیری\u200cشده ایستگاه محلی مهدی\u200cآباد — سنسور AHT20 (دما و رطوبت) و
          BMP280 (فشار). تاریخ\u200cها بر اساس تقویم شمسی نمایش داده می\u200cشوند.""",
     """هوای ثبت\u200cشده روستا در روزهای گذشته. تاریخ\u200cها شمسی است."""),
])

# ---------- history explorer ----------
sub("src/components/history/history-explorer.tsx", [
    ('<Stat label="تعداد خوانش"', '<Stat label="تعداد ثبت\u200cها"'),
    ("<h3 className=\"text-sm font-bold\">نمودار بازه انتخابی</h3>",
     "<h3 className=\"text-sm font-bold\">نمودار این بازه</h3>"),
    ("<h3 className=\"text-sm font-bold\">جدول خوانش\u200cها</h3>",
     "<h3 className=\"text-sm font-bold\">داده\u200cهای ثبت\u200cشده</h3>"),
    ("""داده\u200cای برای این بازه ثبت نشده است
              </p>
              <p className="text-xs text-muted-foreground">
                بازه دیگری را انتخاب کنید یا منتظر دریافت داده از ایستگاه بمانید.
              </p>""",
     """برای این بازه هنوز اطلاعاتی ثبت نشده است.
              </p>
              <p className="text-xs text-muted-foreground\">
                بازه دیگری را انتخاب کنید.
              </p>"""),
    ("داده\u200cای برای بازه انتخابی وجود ندارد.",
     "برای این بازه هنوز اطلاعاتی ثبت نشده است."),
    ("صفحه {faNumber(data.meta.page)} از {faNumber(totalPages)} — مجموع{\" \"}\n                {faNumber(data.meta.total)} خوانش",
     "صفحه {faNumber(data.meta.page)} از {faNumber(totalPages)} · {\" \"}\n                {faNumber(data.meta.total)} ثبت"),
    ('label="دمای کمینه / بیشینه"', 'label="دما (کمینه / بیشینه)"'),
    ('label="رطوبت کمینه / بیشینه"', 'label="رطوبت (کمینه / بیشینه)"'),
    ('label="فشار کمینه / بیشینه"', 'label="فشار (کمینه / بیشینه)"'),
])
print("done")
