"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CloudSun,
  Database,
  KeyRound,
  Radio,
  ServerCrash,
  Thermometer,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { faNumber } from "@/lib/i18n/format";
import { faRelativeTime } from "@/lib/i18n/format";

interface Stats {
  site: {
    stationDeviceId: string;
    stationOnline: boolean;
    stationDeviceFound: boolean;
    coordsConfirmed: boolean;
    encryptionKeyConfigured: boolean;
    timezone: string;
  };
  database: { totalReadings: number; readings24h: number; readings7d: number };
  devices: {
    deviceId: string;
    name: string;
    status: string;
    isTest: boolean;
    hasSecret: boolean;
    lastSeenAt: string | null;
    lastReadingAt: string | null;
  }[];
  latestReading: {
    deviceId: string;
    temperature: number | null;
    humidity: number | null;
    pressure: number | null;
    measuredAt: string;
  } | null;
  forecast: {
    available: boolean;
    stale: boolean;
    fetchedAt: string | null;
    cacheTtlMinutes: number;
  };
  api: { activeKeys: number; totalKeys: number; requests24h: number };
  recentErrors: { id: string; category: string; message: string; createdAt: string }[];
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = () =>
      fetch("/api/admin/stats", { cache: "no-store" })
        .then(async (r) => {
          const j = await r.json();
          if (!r.ok || !j.success) throw new Error(j?.error?.message ?? "خطا");
          setStats(j.data as Stats);
        })
        .catch((e) => setError(e.message));
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, []);

  if (error) {
    return <p className="text-sm text-destructive">{error}</p>;
  }

  if (!stats) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-black">داشبورد مدیریت</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          وضعیت کلی سایت، ایستگاه و سرویس‌ها
        </p>
      </div>

      {/* Alerts */}
      {!stats.site.coordsConfirmed ? (
        <Alert
          tone="amber"
          icon={<AlertTriangle className="h-4 w-4" />}
          title="مختصات ایستگاه تأیید نشده است"
          action={
            <Link href="/admin/settings">
              <Button size="sm" variant="outline" className="h-7 text-[11px]">
                اصلاح مختصات
              </Button>
            </Link>
          }
        >
          مختصات فعلی تقریبی است؛ برای دقت پیش‌بینی، مختصات دقیق روستا را در تنظیمات وارد و
          تأیید کنید.
        </Alert>
      ) : null}
      {!stats.site.encryptionKeyConfigured ? (
        <Alert
          tone="red"
          icon={<ServerCrash className="h-4 w-4" />}
          title="ENCRYPTION_KEY تنظیم نشده است"
        >
          بدون این کلید، ساخت و چرخش رمز HMAC دستگاه و ثبت داده از ایستگاه غیرفعال است.
        </Alert>
      ) : null}

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          icon={<Radio className="h-4 w-4" />}
          label="وضعیت ایستگاه"
          value={
            <span className="flex items-center gap-2">
              {stats.site.stationOnline ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-500" />
              ) : (
                <XCircle className="h-5 w-5 text-stone-400" />
              )}
              {stats.site.stationOnline ? "متصل" : "آفلاین"}
            </span>
          }
          hint={`دستگاه: ${stats.site.stationDeviceId}`}
        />
        <Kpi
          icon={<Database className="h-4 w-4" />}
          label="کل خوانش‌ها"
          value={faNumber(stats.database.totalReadings, 0)}
          hint={`${faNumber(stats.database.readings24h, 0)} خوانش در ۲۴ ساعت`}
        />
        <Kpi
          icon={<Activity className="h-4 w-4" />}
          label="درخواست API (۲۴ ساعت)"
          value={faNumber(stats.api.requests24h, 0)}
          hint={`${faNumber(stats.api.activeKeys, 0)} کلید فعال از ${faNumber(stats.api.totalKeys, 0)}`}
        />
        <Kpi
          icon={<CloudSun className="h-4 w-4" />}
          label="سرویس پیش‌بینی"
          value={
            stats.forecast.available
              ? stats.forecast.stale
                ? "کش‌شده (قطع سرویس)"
                : "فعال"
              : "در دسترس نیست"
          }
          hint={
            stats.forecast.fetchedAt
              ? `آخرین واکشی ${faRelativeTime(new Date(stats.forecast.fetchedAt))}`
              : "واکشی موفقی ثبت نشده"
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Latest reading */}
        <Card className="rounded-2xl border-border/70 p-5 shadow-sm">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
            <Thermometer className="h-4 w-4 text-primary" />
            آخرین داده ثبت‌شده
          </h2>
          {stats.latestReading ? (
            <div className="grid grid-cols-3 gap-3 text-center">
              <Metric label="دما (°C)" value={stats.latestReading.temperature} decimals={1} />
              <Metric label="رطوبت (٪)" value={stats.latestReading.humidity} decimals={1} />
              <Metric label="فشار (hPa)" value={stats.latestReading.pressure} decimals={1} />
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">هنوز داده‌ای ثبت نشده است.</p>
          )}
          {stats.latestReading ? (
            <p className="mt-3 text-[11px] text-muted-foreground">
              دستگاه {stats.latestReading.deviceId} · زمان اندازه‌گیری{" "}
              {faRelativeTime(new Date(stats.latestReading.measuredAt))}
            </p>
          ) : null}
        </Card>

        {/* Devices */}
        <Card className="rounded-2xl border-border/70 p-5 shadow-sm">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
            <Radio className="h-4 w-4 text-primary" />
            دستگاه‌ها و وضعیت سنسورها
          </h2>
          <div className="space-y-2.5">
            {stats.devices.map((d) => (
              <div
                key={d.deviceId}
                className="flex items-center justify-between rounded-xl border border-border/60 px-3 py-2.5"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold" dir="ltr">
                    {d.deviceId}
                    {d.isTest ? (
                      <Badge variant="outline" className="h-4 border-amber-400/60 px-1.5 text-[9px] text-amber-600">
                        آزمایشی
                      </Badge>
                    ) : null}
                  </div>
                  <div className="mt-0.5 text-[10px] text-muted-foreground">
                    {d.name} · رمز HMAC: {d.hasSecret ? "تنظیم‌شده" : "ندارد"}
                  </div>
                </div>
                <div className="text-left text-[10px] text-muted-foreground">
                  <Badge
                    variant="secondary"
                    className={
                      d.status === "active"
                        ? "text-[9px] text-emerald-600"
                        : "text-[9px] text-stone-500"
                    }
                  >
                    {d.status === "active" ? "فعال" : d.status === "maintenance" ? "تعمیرات" : "غیرفعال"}
                  </Badge>
                  <div className="mt-1">
                    {d.lastReadingAt
                      ? `آخرین داده: ${faRelativeTime(new Date(d.lastReadingAt))}`
                      : "بدون داده"}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Recent errors */}
      <Card className="rounded-2xl border-border/70 p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            خطاهای اخیر (۷ روز)
          </h2>
          <Link href="/admin/logs">
            <Button size="sm" variant="ghost" className="h-7 text-[11px]">
              همه گزارش‌ها
            </Button>
          </Link>
        </div>
        {stats.recentErrors.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            خطایی در ۷ روز گذشته ثبت نشده است.
          </p>
        ) : (
          <ul className="space-y-2">
            {stats.recentErrors.map((e) => (
              <li
                key={e.id}
                className="flex items-center justify-between rounded-lg bg-destructive/5 px-3 py-2 text-[11px]"
              >
                <span className="truncate">
                  <Badge variant="outline" className="ml-2 h-4 px-1.5 text-[9px]">
                    {e.category}
                  </Badge>
                  {e.message}
                </span>
                <span className="shrink-0 text-muted-foreground">
                  {faRelativeTime(new Date(e.createdAt))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Kpi({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  hint: string;
}) {
  return (
    <Card className="rounded-2xl border-border/70 p-4 shadow-sm">
      <div className="flex items-center gap-2 text-muted-foreground">
        <span className="text-primary">{icon}</span>
        <span className="text-[11px]">{label}</span>
      </div>
      <div className="mt-2 text-xl font-black">{value}</div>
      <div className="mt-1 text-[10px] text-muted-foreground">{hint}</div>
    </Card>
  );
}

function Metric({
  label,
  value,
  decimals,
}: {
  label: string;
  value: number | null;
  decimals: number;
}) {
  return (
    <div className="rounded-xl bg-muted/50 p-3">
      <div className="text-[10px] text-muted-foreground">{label}</div>
      <div className="mt-1 text-lg font-black tabular-nums">
        {value === null ? "—" : faNumber(value, decimals)}
      </div>
    </div>
  );
}

function Alert({
  tone,
  icon,
  title,
  children,
  action,
}: {
  tone: "amber" | "red";
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  const cls =
    tone === "amber"
      ? "border-amber-400/50 bg-amber-400/10 text-amber-800 dark:text-amber-300"
      : "border-destructive/50 bg-destructive/10 text-destructive";
  return (
    <div className={`flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 ${cls}`}>
      <span>{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold">{title}</div>
        <div className="mt-0.5 text-[11px] leading-5 opacity-90">{children}</div>
      </div>
      {action}
    </div>
  );
}
