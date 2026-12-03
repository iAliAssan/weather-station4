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
import { cn } from "@/lib/utils";

interface Settings {
  homeHeroText: string;
  showForecast: boolean;
  showComparison: boolean;
  showCharts: boolean;
  showAbout: boolean;
  accent: "coral" | "teal" | "cyan" | "amber" | "green";
}

const ACCENTS: { key: Settings["accent"]; label: string; color: string }[] = [
  { key: "coral", label: "مرجانی (پیش‌فرض)", color: "#D93A3A" },
  { key: "teal", label: "فیروزه‌ای", color: "#0F766E" },
  { key: "cyan", label: "آبی فیروزه", color: "#0E7490" },
  { key: "amber", label: "کهربایی", color: "#B45309" },
  { key: "green", label: "سبز", color: "#15803D" },
];

export default function AdminAppearancePage() {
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
        body: JSON.stringify(settings),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message ?? "خطا");
      toast({ description: "تنظیمات ظاهر ذخیره شد." });
      // Apply accent immediately for a preview
      document.documentElement.setAttribute("data-accent", settings.accent);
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
        {Array.from({ length: 2 }).map((_, i) => (
          <Skeleton key={i} className="h-40 rounded-2xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-black">ظاهر سایت</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            متن‌های عمومی، نمایش بخش‌ها و رنگ — در محدوده طراحی تعریف‌شده
          </p>
        </div>
        <Button size="sm" className="gap-1.5" onClick={save} disabled={busy}>
          <Save className="h-4 w-4" />
          ذخیره
        </Button>
      </div>

      <Card className="rounded-2xl border-border/70 p-5 shadow-sm">
        <h2 className="mb-4 text-sm font-bold">متن‌های عمومی</h2>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs">متن بالای بخش وضعیت فعلی (صفحه اصلی)</Label>
            <Input
              className="h-10 text-sm"
              value={settings.homeHeroText}
              onChange={(e) => setSettings({ ...settings, homeHeroText: e.target.value })}
            />
          </div>
        </div>
      </Card>

      <Card className="rounded-2xl border-border/70 p-5 shadow-sm">
        <h2 className="mb-4 text-sm font-bold">نمایش بخش‌ها</h2>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {(
            [
              ["showForecast", "بخش پیش‌بینی هوا", "نمایش پیش‌بینی ۷ روزه و ساعتی در صفحه اصلی"],
              ["showComparison", "بخش مقایسه مناطق", "نمایش کارت‌های مقایسه در صفحه اصلی"],
              ["showCharts", "بخش نمودارها", "نمایش نمودارهای دما، رطوبت و فشار"],
              ["showAbout", "صفحه درباره", "نمایش لینک درباره ایستگاه در منو"],
            ] as const
          ).map(([key, label, desc]) => (
            <div
              key={key}
              className="flex items-center justify-between gap-3 rounded-xl border border-border/60 px-4 py-3"
            >
              <div>
                <div className="text-xs font-bold">{label}</div>
                <div className="mt-0.5 text-[10px] text-muted-foreground">{desc}</div>
              </div>
              <Switch
                checked={settings[key]}
                onCheckedChange={(v) => setSettings({ ...settings, [key]: v })}
                aria-label={label}
              />
            </div>
          ))}
        </div>
      </Card>

      <Card className="rounded-2xl border-border/70 p-5 shadow-sm">
        <h2 className="mb-1 text-sm font-bold">رنگ اصلی</h2>
        <p className="mb-4 text-[11px] leading-5 text-muted-foreground">
          انتخاب محدود به پالت طراحی سایت برای حفظ یکپارچگی ظاهری.
        </p>
        <div className="flex flex-wrap gap-2.5">
          {ACCENTS.map((a) => (
            <button
              key={a.key}
              type="button"
              onClick={() => setSettings({ ...settings, accent: a.key })}
              className={cn(
                "flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs transition-all",
                settings.accent === a.key
                  ? "border-primary bg-accent font-bold"
                  : "border-border/60 hover:border-primary/40"
              )}
              aria-pressed={settings.accent === a.key}
            >
              <span
                className="h-4 w-4 rounded-full"
                style={{ backgroundColor: a.color }}
                aria-hidden
              />
              {a.label}
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}
