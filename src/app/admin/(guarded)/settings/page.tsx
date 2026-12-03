"use client";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";

interface Settings {
  siteName: string;
  siteTitle: string;
  siteDescription: string;
  siteAbout: string;
  siteContact: string;
  footerText: string;
  stationDeviceId: string;
  stationLatitude: number;
  stationLongitude: number;
  stationTimezone: string;
  coordsConfirmed: boolean;
  onlineThresholdMinutes: number;
  forecastCacheTtlMinutes: number;
  forecastDays: number;
  showForecast: boolean;
  showComparison: boolean;
  showCharts: boolean;
  showAbout: boolean;
  accent: string;
  homeHeroText: string;
}

export default function AdminSettingsPage() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/admin/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => j.success && setSettings(j.data.settings));
  }, []);

  const save = async () => {
    if (!settings) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          siteName: settings.siteName,
          siteTitle: settings.siteTitle,
          siteDescription: settings.siteDescription,
          siteAbout: settings.siteAbout,
          siteContact: settings.siteContact,
          footerText: settings.footerText,
          stationDeviceId: settings.stationDeviceId,
          stationLatitude: Number(settings.stationLatitude),
          stationLongitude: Number(settings.stationLongitude),
          stationTimezone: settings.stationTimezone,
          coordsConfirmed: settings.coordsConfirmed,
          onlineThresholdMinutes: Number(settings.onlineThresholdMinutes),
          forecastCacheTtlMinutes: Number(settings.forecastCacheTtlMinutes),
          forecastDays: Number(settings.forecastDays),
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message ?? "خطا");
      toast({ description: "تنظیمات ذخیره شد." });
      if (json.data.settings) setSettings(json.data.settings);
    } catch (e) {
      toast({ description: e instanceof Error ? e.message : "خطا", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  if (!settings) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-48 rounded-2xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-black">تنظیمات سایت</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            اطلاعات پایه، ایستگاه و پیش‌بینی هوا
          </p>
        </div>
        <Button size="sm" className="gap-1.5" onClick={save} disabled={busy}>
          <Save className="h-4 w-4" />
          ذخیره تنظیمات
        </Button>
      </div>

      <Card className="rounded-2xl border-border/70 p-5 shadow-sm">
        <h2 className="mb-4 text-sm font-bold">اطلاعات پایه</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="نام سایت" value={settings.siteName} onChange={(v) => setSettings({ ...settings, siteName: v })} />
          <Field label="عنوان نمایشی (هدر)" value={settings.siteTitle} onChange={(v) => setSettings({ ...settings, siteTitle: v })} />
          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-xs">توضیحات (برای موتورهای جست‌وجو)</Label>
            <Textarea
              className="min-h-16 text-sm"
              value={settings.siteDescription}
              onChange={(e) => setSettings({ ...settings, siteDescription: e.target.value })}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-xs">متن درباره ما</Label>
            <Textarea
              className="min-h-28 text-sm"
              value={settings.siteAbout}
              onChange={(e) => setSettings({ ...settings, siteAbout: e.target.value })}
            />
          </div>
          <Field label="اطلاعات تماس (اختیاری)" value={settings.siteContact} onChange={(v) => setSettings({ ...settings, siteContact: v })} />
          <Field label="متن فوتر" value={settings.footerText} onChange={(v) => setSettings({ ...settings, footerText: v })} />
        </div>
      </Card>

      <Card className="rounded-2xl border-border/70 p-5 shadow-sm">
        <h2 className="mb-4 text-sm font-bold">ایستگاه محلی</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="شناسه دستگاه ایستگاه" value={settings.stationDeviceId} onChange={(v) => setSettings({ ...settings, stationDeviceId: v })} ltr />
          <Field label="منطقه زمانی" value={settings.stationTimezone} onChange={(v) => setSettings({ ...settings, stationTimezone: v })} ltr />
          <Field
            label="عرض جغرافیایی (Latitude)"
            type="number"
            value={String(settings.stationLatitude)}
            onChange={(v) => setSettings({ ...settings, stationLatitude: Number(v) })}
            ltr
          />
          <Field
            label="طول جغرافیایی (Longitude)"
            type="number"
            value={String(settings.stationLongitude)}
            onChange={(v) => setSettings({ ...settings, stationLongitude: Number(v) })}
            ltr
          />
          <Field
            label="حداکثر زمان بدون داده برای «آفلاین» (دقیقه)"
            type="number"
            value={String(settings.onlineThresholdMinutes)}
            onChange={(v) => setSettings({ ...settings, onlineThresholdMinutes: Number(v) })}
            ltr
          />
        </div>
        <div className="mt-4 flex items-center justify-between rounded-xl border border-border/60 px-4 py-3">
          <div>
            <div className="text-xs font-bold">تأیید مختصات ایستگاه</div>
            <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">
              مختصات دقیق روستا را وارد و سپس این گزینه را فعال کنید. تا زمان تأیید، هشدار در
              داشبورد نمایش داده می‌شود.
            </p>
          </div>
          <Switch
            checked={settings.coordsConfirmed}
            onCheckedChange={(v) => setSettings({ ...settings, coordsConfirmed: v })}
            aria-label="تأیید مختصات"
          />
        </div>
      </Card>

      <Card className="rounded-2xl border-border/70 p-5 shadow-sm">
        <h2 className="mb-4 text-sm font-bold">پیش‌بینی هوا (Open-Meteo)</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="مدت اعتبار Cache (دقیقه، بین ۵ تا ۳۶۰)"
            type="number"
            value={String(settings.forecastCacheTtlMinutes)}
            onChange={(v) => setSettings({ ...settings, forecastCacheTtlMinutes: Number(v) })}
            ltr
          />
          <Field
            label="تعداد روزهای پیش‌بینی (۱ تا ۱۶)"
            type="number"
            value={String(settings.forecastDays)}
            onChange={(v) => setSettings({ ...settings, forecastDays: Number(v) })}
            ltr
          />
        </div>
        <p className="mt-3 text-[11px] leading-5 text-muted-foreground">
          زمان پیشنهادی Cache بین ۳۰ تا ۶۰ دقیقه است. اطلاعات Open-Meteo در سمت سرور دریافت و
          ذخیره می‌شود تا درخواست غیرضروری به سرویس بیرونی ارسال نشود.
        </p>
      </Card>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  ltr = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  ltr?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <Input
        dir={ltr ? "ltr" : undefined}
        type={type}
        step={type === "number" ? "any" : undefined}
        className={`h-10 text-sm ${ltr ? "text-left" : ""}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
