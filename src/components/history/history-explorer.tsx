"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ArrowDownUp, Inbox } from "lucide-react";
import { faNumber } from "@/lib/i18n/format";
import { formatJalaliDateTime } from "@/lib/i18n/jalali";
import {
  JalaliDatePicker,
  jalaliValueToUtc,
  todayJalali,
  daysAgoJalali,
  type JalaliDateValue,
} from "@/components/history/jalali-date-picker";

type Metric = "temperature" | "humidity" | "pressure";
type Order = "asc" | "desc";

interface ReadingItem {
  id: string;
  temperature: number | null;
  humidity: number | null;
  pressure: number | null;
  measuredAt: string;
  source: string;
}

interface Summary {
  count: number;
  tempMin: number | null;
  tempMax: number | null;
  humidityMin: number | null;
  humidityMax: number | null;
  pressureMin: number | null;
  pressureMax: number | null;
}

interface ApiResponse {
  success: boolean;
  data: {
    summary: Summary;
    timezone: string;
    items: ReadingItem[];
  };
  meta: { page: number; pageSize: number; total: number; totalPages: number };
  error?: { message: string };
}

const METRICS: { key: Metric; label: string; unit: string; color: string }[] = [
  { key: "temperature", label: "دما", unit: "°C", color: "var(--temp)" },
  { key: "humidity", label: "رطوبت", unit: "٪", color: "var(--hum)" },
  { key: "pressure", label: "فشار", unit: "hPa", color: "var(--press)" },
];

const CARD =
  "card-flat rounded-[1.25rem] sm:rounded-[1.4rem] shadow-soft";

export function HistoryExplorer({ timeZone }: { timeZone: string }) {
  const [from, setFrom] = useState<JalaliDateValue>(() => daysAgoJalali(6, timeZone));
  const [to, setTo] = useState<JalaliDateValue>(() => todayJalali(timeZone));
  const [metric, setMetric] = useState<Metric>("temperature");
  const [order, setOrder] = useState<Order>("desc");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ApiResponse | null>(null);
  const [series, setSeries] = useState<{ time: string; [k: string]: number | string | null }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fromIso = useMemo(
    () => jalaliValueToUtc(from, timeZone).toISOString(),
    [from, timeZone]
  );
  const toIso = useMemo(
    () => jalaliValueToUtc(to, timeZone, true).toISOString(),
    [to, timeZone]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const url = `/api/site/history?from=${encodeURIComponent(fromIso)}&to=${encodeURIComponent(
        toIso
      )}&page=${page}&pageSize=24&order=${order}`;
      const res = await fetch(url, { cache: "no-store" });
      const json = (await res.json()) as ApiResponse;
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message ?? "خطا در دریافت داده");
      }
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت داده");
    } finally {
      setLoading(false);
    }
  }, [fromIso, toIso, page, order]);

  useEffect(() => {
    void load();
  }, [load]);

  // Chart series derives from table items (window ≤ 366 days, fine on mobile)
  useEffect(() => {
    if (data?.data.items) {
      const sorted = [...data.data.items].sort(
        (a, b) => new Date(a.measuredAt).getTime() - new Date(b.measuredAt).getTime()
      );
      setSeries(
        sorted.map((r) => ({
          time: r.measuredAt,
          temperature: r.temperature,
          humidity: r.humidity,
          pressure: r.pressure,
          label: formatJalaliDateTime(new Date(r.measuredAt), timeZone),
        }))
      );
    }
  }, [data, timeZone]);

  const meta = METRICS.find((m) => m.key === metric)!;
  const summary = data?.data.summary;
  const totalPages = data?.meta.totalPages ?? 1;

  const preset = (days: number) => {
    setFrom(daysAgoJalali(days, timeZone));
    setTo(todayJalali(timeZone));
    setPage(1);
  };

  return (
    <div className="flex min-w-0 flex-col gap-5">
      {/* Range controls */}
      <div className={`${CARD} p-4`}>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-36">
            <label className="mb-1.5 block text-[11px] text-muted-foreground">از تاریخ</label>
            <JalaliDatePicker
              value={from}
              onChange={(v) => {
                setFrom(v);
                setPage(1);
              }}
              timeZone={timeZone}
              label="از تاریخ"
            />
          </div>
          <div className="w-36">
            <label className="mb-1.5 block text-[11px] text-muted-foreground">تا تاریخ</label>
            <JalaliDatePicker
              value={to}
              onChange={(v) => {
                setTo(v);
                setPage(1);
              }}
              timeZone={timeZone}
              label="تا تاریخ"
            />
          </div>
          <div className="flex gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className="h-10 border-white/50 bg-white/50 text-[11px] backdrop-blur dark:bg-white/10"
              onClick={() => preset(0)}
            >
              امروز
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-10 border-white/50 bg-white/50 text-[11px] backdrop-blur dark:bg-white/10"
              onClick={() => preset(6)}
            >
              ۷ روز
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-10 border-white/50 bg-white/50 text-[11px] backdrop-blur dark:bg-white/10"
              onClick={() => preset(29)}
            >
              ۳۰ روز
            </Button>
          </div>
        </div>
      </div>

      {/* Summary */}
      <div className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="تعداد ثبت‌ها" value={summary ? faNumber(summary.count, 0) : "…"} />
        <Stat
          label="دما (کمینه / بیشینه)"
          value={
            summary
              ? summary.tempMin === null
                ? "—"
                : `${faNumber(summary.tempMin, 1)} / ${faNumber(summary.tempMax, 1)} °C`
              : "…"
          }
        />
        <Stat
          label="رطوبت (کمینه / بیشینه)"
          value={
            summary
              ? summary.humidityMin === null
                ? "—"
                : `${faNumber(summary.humidityMin, 0)} / ${faNumber(summary.humidityMax, 0)} ٪`
              : "…"
          }
        />
        <Stat
          label="فشار (کمینه / بیشینه)"
          value={
            summary
              ? summary.pressureMin === null
                ? "—"
                : `${faNumber(summary.pressureMin, 0)} / ${faNumber(summary.pressureMax, 0)} hPa`
              : "…"
          }
        />
      </div>

      {/* Chart */}
      <div className={`${CARD} p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold">نمودار این بازه</h3>
          <Segmented
            ariaLabel="انتخاب سنجه"
            value={metric}
            onChange={(v) => setMetric(v as Metric)}
            options={METRICS.map((m) => ({ key: m.key, label: m.label }))}
          />
        </div>
        <div className="mt-4 h-60 w-full min-w-0 sm:h-72" dir="ltr">
          {loading ? (
            <div className="flex h-full items-end gap-1 px-2 pb-8" aria-hidden>
              {Array.from({ length: 20 }).map((_, i) => (
                <Skeleton
                  key={i}
                  className="w-full rounded-t-md"
                  style={{ height: `${25 + Math.abs(Math.cos(i / 2.5)) * 55}%` }}
                />
              ))}
            </div>
          ) : series.length === 0 || series.every((p) => p[metric] === null) ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
              <Inbox className="h-8 w-8 text-muted-foreground/50" aria-hidden />
              <p className="text-sm font-bold text-muted-foreground">
                برای این بازه هنوز اطلاعاتی ثبت نشده است.
              </p>
              <p className="text-xs text-muted-foreground">
                بازه دیگری را انتخاب کنید.
              </p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 8, right: 6, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id={`hist-${metric}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={meta.color} stopOpacity={0.3} />
                    <stop offset="100%" stopColor={meta.color} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={40}
                  reversed
                />
                <YAxis
                  domain={["auto", "auto"]}
                  tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                  width={42}
                  orientation="right"
                />
                <Tooltip
                  cursor={{ stroke: "var(--border)", strokeWidth: 1 }}
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: 14,
                    fontSize: 12,
                    color: "var(--popover-foreground)",
                    boxShadow: "0 8px 24px rgb(10 30 60 / 0.14)",
                  }}
                  labelStyle={{ color: "var(--muted-foreground)", fontSize: 11 }}
                  formatter={(value) => [
                    typeof value === "number" ? `${faNumber(value, 1)} ${meta.unit}` : "—",
                    meta.label,
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey={metric}
                  stroke={meta.color}
                  strokeWidth={2.5}
                  fill={`url(#hist-${metric})`}
                  connectNulls
                  dot={false}
                  activeDot={{ r: 4.5, strokeWidth: 0 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Table */}
      <div className={`${CARD} overflow-hidden`}>
        <div className="flex items-center justify-between border-b hairline px-4 py-3">
          <h3 className="text-sm font-bold">داده‌های ثبت‌شده</h3>
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 text-[11px] text-muted-foreground"
            onClick={() => setOrder(order === "desc" ? "asc" : "desc")}
            aria-label="تغییر ترتیب زمانی"
          >
            <ArrowDownUp className="h-3.5 w-3.5" aria-hidden />
            {order === "desc" ? "جدیدترین اول" : "قدیمی‌ترین اول"}
          </Button>
        </div>
        {error ? (
          <p className="px-4 py-6 text-center text-xs text-destructive">{error}</p>
        ) : loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full rounded-xl" />
            ))}
          </div>
        ) : !data || data.data.items.length === 0 ? (
          <p className="px-4 py-8 text-center text-xs leading-6 text-muted-foreground">
            برای این بازه هنوز اطلاعاتی ثبت نشده است.
          </p>
        ) : (
          <>
            <div className="w-full overflow-x-auto">
              <Table className="min-w-[560px]">
                <TableHeader>
                  <TableRow className="text-[11px]">
                    <TableHead className="text-right">زمان ثبت</TableHead>
                    <TableHead className="text-right">دما (°C)</TableHead>
                    <TableHead className="text-right">رطوبت (٪)</TableHead>
                    <TableHead className="text-right">فشار (hPa)</TableHead>
                    <TableHead className="text-right">منبع</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.data.items.map((r) => (
                    <TableRow key={r.id} className="text-xs tabular-nums">
                      <TableCell className="whitespace-nowrap">
                        {formatJalaliDateTime(new Date(r.measuredAt), timeZone)}
                      </TableCell>
                      <TableCell>
                        {r.temperature === null ? "—" : faNumber(r.temperature, 1)}
                      </TableCell>
                      <TableCell>
                        {r.humidity === null ? "—" : faNumber(r.humidity, 1)}
                      </TableCell>
                      <TableCell>
                        {r.pressure === null ? "—" : faNumber(r.pressure, 1)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {r.source === "device" ? "ایستگاه" : "ثبت دستی"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="flex items-center justify-between border-t hairline px-4 py-3 text-[11px] text-muted-foreground">
              <span>
                صفحه {faNumber(data.meta.page)} از {faNumber(totalPages)} · {" "}
                {faNumber(data.meta.total)} ثبت
              </span>
              <div className="flex gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 border-white/50 bg-white/50 text-[11px] dark:bg-white/10"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  قبلی
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 border-white/50 bg-white/50 text-[11px] dark:bg-white/10"
                  disabled={page >= totalPages || loading}
                  onClick={() => setPage((p) => p + 1)}
                >
                  بعدی
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card-flat rounded-2xl p-3.5 shadow-soft">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="mt-1 text-sm font-bold tabular-nums">{value}</div>
    </div>
  );
}
