"use client";

import { useEffect, useState } from "react";
import { BellRing, History, Save } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { formatJalaliDateTime } from "@/lib/i18n/jalali";

interface AlertSettings {
  alertsEnabled: boolean;
  alertHeatEnabled: boolean;
  alertHeatThreshold: number;
  alertColdEnabled: boolean;
  alertColdThreshold: number;
  alertRainEnabled: boolean;
  alertRainProbThreshold: number;
  alertRainAmountThreshold: number;
  alertWindEnabled: boolean;
  alertWindThreshold: number;
  alertSwingEnabled: boolean;
  alertSwingThreshold: number;
  alertValidHours: number;
}

interface AlertRow {
  id: string;
  category: string;
  basis: string;
  severity: string;
  message: string;
  validFrom: string;
  validUntil: string;
  createdAt?: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  heat: "گرمای شدید",
  cold: "سرمای غیرمعمول",
  rain: "بارش و رگبار",
  wind: "باد شدید",
  swing: "تغییر ناگهانی",
};

const BASIS_LABELS: Record<string, string> = {
  measured: "اندازه‌گیری ایستگاه",
  forecast: "پیش‌بینی هوا",
};

export default function AdminAlertsPage() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<AlertSettings | null>(null);
  const [active, setActive] = useState<AlertRow[] | null>(null);
  const [history, setHistory] = useState<AlertRow[] | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    fetch("/api/admin/alerts", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (j.success) {
          setSettings(j.data.settings);
          setActive(j.data.active);
          setHistory(j.data.history);
        }
      });
  };

  useEffect(load, []);

  const save = async () => {
    if (!settings) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/alerts", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          alertsEnabled: settings.alertsEnabled,
          alertHeatEnabled: settings.alertHeatEnabled,
          alertHeatThreshold: Number(settings.alertHeatThreshold),
          alertColdEnabled: settings.alertColdEnabled,
          alertColdThreshold: Number(settings.alertColdThreshold),
          alertRainEnabled: settings.alertRainEnabled,
          alertRainProbThreshold: Number(settings.alertRainProbThreshold),
          alertRainAmountThreshold: Number(settings.alertRainAmountThreshold),
          alertWindEnabled: settings.alertWindEnabled,
          alertWindThreshold: Number(settings.alertWindThreshold),
          alertSwingEnabled: settings.alertSwingEnabled,
          alertSwingThreshold: Number(settings.alertSwingThreshold),
          alertValidHours: Number(settings.alertValidHours),
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message ?? "خطا");
      if (json.data.settings) setSettings(json.data.settings);
      toast({ description: "تنظیمات هشدارها ذخیره شد." });
    } catch (e) {
      toast({
        description: e instanceof Error ? e.message : "خطا",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  if (!settings || !active || !history) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-44 rounded-2xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-black">هشدارهای هوشمند</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            تنظیم آستانه‌ها و پیگیری هشدارهای فعال و گذشته
          </p>
        </div>
        <Button size="sm" className="gap-1.5" onClick={save} disabled={busy}>
          <Save className="h-4 w-4" />
          ذخیره تنظیمات
        </Button>
      </div>

      {/* Master switch */}
      <Card className="flex items-center justify-between rounded-2xl border-border/70 p-4 shadow-sm">
        <div className="min-w-0">
          <div className="text-sm font-bold">نمایش هشدارها در سایت</div>
          <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">
            با خاموش‌کردن این گزینه هیچ هشداری در صفحه اصلی نمایش داده نمی‌شود.
          </p>
        </div>
        <Switch
          checked={settings.alertsEnabled}
          onCheckedChange={(v) => setSettings({ ...settings, alertsEnabled: v })}
          aria-label="فعال‌بودن هشدارها"
        />
      </Card>

      {/* Thresholds */}
      <Card className="rounded-2xl border-border/70 p-5 shadow-sm">
        <h2 className="mb-4 text-sm font-bold">دسته‌ها و آستانه‌ها</h2>
        <div className="space-y-4">
          <CategoryRow
            title="گرمای شدید"
            hint="دمای محیط یا بیشینه پیش‌بینی امروز (درجه سانتیگراد)"
            enabled={settings.alertHeatEnabled}
            onEnabled={(v) => setSettings({ ...settings, alertHeatEnabled: v })}
          >
            <ThresholdField
              label="آستانه دما"
              unit="°C"
              value={settings.alertHeatThreshold}
              onChange={(v) => setSettings({ ...settings, alertHeatThreshold: v })}
            />
          </CategoryRow>
          <CategoryRow
            title="سرمای غیرمعمول"
            hint="دمای محیط یا کمینه پیش‌بینی (درجه سانتیگراد)"
            enabled={settings.alertColdEnabled}
            onEnabled={(v) => setSettings({ ...settings, alertColdEnabled: v })}
          >
            <ThresholdField
              label="آستانه دما"
              unit="°C"
              value={settings.alertColdThreshold}
              onChange={(v) => setSettings({ ...settings, alertColdThreshold: v })}
            />
          </CategoryRow>
          <CategoryRow
            title="بارش و رگبار"
            hint="احتمال بارش در ساعات پیش‌رو یا مجموع بارش روز"
            enabled={settings.alertRainEnabled}
            onEnabled={(v) => setSettings({ ...settings, alertRainEnabled: v })}
          >
            <ThresholdField
              label="احتمال بارش"
              unit="٪"
              value={settings.alertRainProbThreshold}
              onChange={(v) => setSettings({ ...settings, alertRainProbThreshold: v })}
            />
            <ThresholdField
              label="مجموع بارش روز"
              unit="mm"
              value={settings.alertRainAmountThreshold}
              onChange={(v) => setSettings({ ...settings, alertRainAmountThreshold: v })}
            />
          </CategoryRow>
          <CategoryRow
            title="باد شدید"
            hint="بیشترین سرعت باد در ساعات پیش‌رو"
            enabled={settings.alertWindEnabled}
            onEnabled={(v) => setSettings({ ...settings, alertWindEnabled: v })}
          >
            <ThresholdField
              label="آستانه سرعت"
              unit="km/h"
              value={settings.alertWindThreshold}
              onChange={(v) => setSettings({ ...settings, alertWindThreshold: v })}
            />
          </CategoryRow>
          <CategoryRow
            title="تغییر ناگهانی هوا"
            hint="اختلاف دمای فعلی با ۶ ساعت بعد"
            enabled={settings.alertSwingEnabled}
            onEnabled={(v) => setSettings({ ...settings, alertSwingEnabled: v })}
          >
            <ThresholdField
              label="آستانه تغییر"
              unit="°C"
              value={settings.alertSwingThreshold}
              onChange={(v) => setSettings({ ...settings, alertSwingThreshold: v })}
            />
          </CategoryRow>
          <div className="grid gap-4 sm:grid-cols-2">
            <ThresholdField
              label="مدت اعتبار هر هشدار (ساعت)"
              unit="ساعت"
              value={settings.alertValidHours}
              onChange={(v) => setSettings({ ...settings, alertValidHours: v })}
            />
          </div>
        </div>
        <p className="mt-3 text-[11px] leading-5 text-muted-foreground">
          هشدارها فقط بر پایه داده تازه ایستگاه یا پیش‌بینی معتبر ساخته می‌شوند و با
          پایان زمان اعتبار خودبه‌خود حذف می‌شوند.
        </p>
      </Card>

      {/* Active alerts */}
      <Card className="rounded-2xl border-border/70 p-5 shadow-sm">
        <h2 className="mb-3 flex items-center gap-1.5 text-sm font-bold">
          <BellRing className="h-4 w-4 text-primary" aria-hidden />
          هشدارهای فعال
        </h2>
        {active.length === 0 ? (
          <p className="py-3 text-center text-xs text-muted-foreground">
            در حال حاضر هشدار فعالی وجود ندارد.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {active.map((a) => (
              <li key={a.id} className="rounded-xl border border-border/60 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={a.severity === "high" ? "destructive" : "secondary"}>
                    {a.severity === "high" ? "فوری" : "عادی"}
                  </Badge>
                  <span className="text-xs font-bold">{CATEGORY_LABELS[a.category] ?? a.category}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {BASIS_LABELS[a.basis] ?? a.basis}
                  </span>
                  <span className="ms-auto text-[10px] text-muted-foreground">
                    تا {formatJalaliDateTime(new Date(a.validUntil))}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-6">{a.message}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* History */}
      <Card className="rounded-2xl border-border/70 p-5 shadow-sm">
        <h2 className="mb-3 flex items-center gap-1.5 text-sm font-bold">
          <History className="h-4 w-4 text-muted-foreground" aria-hidden />
          هشدارهای اخیر
        </h2>
        {history.length === 0 ? (
          <p className="py-3 text-center text-xs text-muted-foreground">
            هنوز هشداری ثبت نشده است.
          </p>
        ) : (
          <ul className="max-h-96 space-y-2.5 overflow-y-auto pl-1">
            {history.map((a) => (
              <li key={a.id} className="rounded-xl border border-border/50 bg-muted/30 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold">{CATEGORY_LABELS[a.category] ?? a.category}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {BASIS_LABELS[a.basis] ?? a.basis}
                  </span>
                  <span className="ms-auto text-[10px] text-muted-foreground">
                    {formatJalaliDateTime(new Date(a.createdAt ?? a.validFrom))}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-6 text-muted-foreground">{a.message}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function CategoryRow({
  title,
  hint,
  enabled,
  onEnabled,
  children,
}: {
  title: string;
  hint: string;
  enabled: boolean;
  onEnabled: (v: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border/60 p-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-bold">{title}</div>
          <p className="mt-0.5 text-[10px] leading-4 text-muted-foreground">{hint}</p>
        </div>
        <Switch checked={enabled} onCheckedChange={onEnabled} aria-label={title} />
      </div>
      {enabled ? <div className="mt-3 grid gap-3 sm:grid-cols-2">{children}</div> : null}
    </div>
  );
}

function ThresholdField({
  label,
  unit,
  value,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">
        {label} <span className="text-muted-foreground">({unit})</span>
      </Label>
      <Input
        dir="ltr"
        type="number"
        step="any"
        className="h-9 text-left text-sm"
        value={String(value)}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}
