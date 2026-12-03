"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceDot,
} from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { Segmented } from "@/components/ui/segmented";
import { faNumber } from "@/lib/i18n/format";
import { formatTimeOnly, formatJalaliDate } from "@/lib/i18n/jalali";
type Range = "24h" | "7d" | "30d";
type Metric = "temperature" | "humidity" | "pressure";

interface Point {
  time: string;
  temperature: number | null;
  humidity: number | null;
  pressure: number | null;
}

const RANGES: { key: Range; label: string }[] = [
  { key: "24h", label: "۲۴ ساعت" },
  { key: "7d", label: "۷ روز" },
  { key: "30d", label: "۱ ماه" },
];

const METRICS: {
  key: Metric;
  label: string;
  unit: string;
  color: string;
}[] = [
  { key: "temperature", label: "دما", unit: "°C", color: "var(--temp)" },
  { key: "humidity", label: "رطوبت", unit: "٪", color: "var(--hum)" },
  { key: "pressure", label: "فشار", unit: "hPa", color: "var(--press)" },
];

/**
 * Measurement charts — reference chart style: smooth accent-red curve
 * with a soft gradient fill fading downward, red dot on the active
 * point and a red tooltip bubble. No gridlines, minimal axes.
 * Data comes exclusively from the local station's own measurements.
 */
export function WeatherCharts({ initial }: { initial: { range: Range; series: Point[] } }) {
  const [range, setRange] = useState<Range>(initial.range);
  const [metric, setMetric] = useState<Metric>("temperature");
  const [series, setSeries] = useState<Point[]>(initial.series);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (r: Range) => {
      if (r === initial.range) {
        setSeries(initial.series);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/site/charts?range=${r}`, { cache: "no-store" });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json?.error?.message ?? "خطا در دریافت داده");
        }
        setSeries(json.data.series as Point[]);
      } catch {
        setError("دریافت داده ناموفق بود؛ لطفاً دوباره تلاش کنید.");
      } finally {
        setLoading(false);
      }
    },
    [initial]
  );

  useEffect(() => {
    if (range !== initial.range) void load(range);
  }, [range, initial.range, load]);

  const meta = METRICS.find((m) => m.key === metric)!;
  const data = useMemo(
    () =>
      series.map((p) => ({
        ...p,
        label:
          range === "24h"
            ? formatTimeOnly(new Date(p.time))
            : formatJalaliDate(new Date(p.time)),
        [metric]: p[metric],
      })),
    [series, metric, range]
  );

  const hasData = data.some((d) => d[metric] !== null);

  // Latest measured point — gets the reference's static accent dot +
  // value bubble pinned to the curve (like the "28°" bubble).
  const lastIdx = (() => {
    for (let i = data.length - 1; i >= 0; i -= 1) {
      if (data[i][metric] !== null && data[i][metric] !== undefined) return i;
    }
    return -1;
  })();
  const lastPoint = lastIdx >= 0 ? data[lastIdx] : null;

  return (
    <section aria-labelledby="charts-title" className="rise-in">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="charts-title" className="text-base font-bold text-ink">
          تغییرات هوا
        </h2>
      </div>

      <div className="card-flat min-w-0 rounded-[1.25rem] p-3 shadow-soft sm:rounded-[1.4rem] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <Segmented
            ariaLabel="انتخاب سنجه"
            value={metric}
            onChange={(v) => setMetric(v as Metric)}
            options={METRICS.map((m) => ({ key: m.key, label: m.label }))}
          />
          <Segmented
            ariaLabel="انتخاب بازه زمانی"
            value={range}
            onChange={(v) => setRange(v as Range)}
            options={RANGES}
          />
        </div>

        <div className="mt-4 h-52 w-full min-w-0 sm:h-64" dir="ltr">
          {loading ? (
            <div className="flex h-full items-end gap-1 px-2 pb-8" aria-hidden>
              {Array.from({ length: 24 }).map((_, i) => (
                <Skeleton
                  key={i}
                  className="w-full rounded-t-md"
                  style={{ height: `${20 + Math.abs(Math.sin(i / 3)) * 60}%` }}
                />
              ))}
            </div>
          ) : !hasData ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
              <p className="text-sm font-bold text-muted-foreground">
                هنوز داده کافی برای نمودار نداریم
              </p>
              <p className="max-w-xs text-xs leading-6 text-muted-foreground">
                به‌محض رسیدن داده‌های جدید، نمودار همین‌جا نمایش داده می‌شود.
              </p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 8, right: 6, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id={`fill-${metric}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={meta.color} stopOpacity={0.3} />
                    <stop offset="100%" stopColor={meta.color} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={32}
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
                  cursor={{ stroke: "var(--primary)", strokeWidth: 1, strokeDasharray: "4 4" }}
                  content={<ChartBubble unit={meta.unit} label={meta.label} />}
                />
                <Area
                  type="monotone"
                  dataKey={metric}
                  stroke={meta.color}
                  strokeWidth={2.5}
                  fill={`url(#fill-${metric})`}
                  connectNulls
                  dot={false}
                  isAnimationActive={false}
                  activeDot={{
                    r: 4.5,
                    strokeWidth: 0,
                    fill: "var(--primary)",
                  }}
                />
                {lastPoint ? (
                  <ReferenceDot
                    x={lastPoint.label}
                    y={lastPoint[metric] as number}
                    r={4.5}
                    fill="var(--primary)"
                    stroke="#fff"
                    strokeWidth={2}
                    isFront
                    label={{
                      position: "top",
                      content: (
                        <StaticBubble
                          text={`${faNumber(lastPoint[metric] as number, 0)} ${meta.unit}`}
                        />
                      ),
                    }}
                  />
                ) : null}
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
        {error ? (
          <p className="mt-3 rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    </section>
  );
}

/**
 * Reference-style static bubble pinned to the latest point on the
 * curve (like the "28°" bubble in the Dribbble shot).
 */
function StaticBubble(props: {
  x?: number | string;
  y?: number | string;
  text: string;
}) {
  const { x = 0, y = 0, text } = props;
  const cx = typeof x === "number" ? x : 0;
  const cy = typeof y === "number" ? y : 0;
  const w = Math.max(44, text.length * 7.2 + 14);
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <rect
        x={-w / 2}
        y={-34}
        width={w}
        height={22}
        rx={9}
        fill="var(--primary)"
      />
      <text
        x={0}
        y={-19}
        textAnchor="middle"
        fill="#fff"
        fontSize={11}
        fontWeight={800}
      >
        {text}
      </text>
      <path d="M-4 -12 L0 -6 L4 -12 Z" fill="var(--primary)" />
    </g>
  );
}

/**
 * Reference-style tooltip: a small accent rounded bubble with a tiny
 * tail, white bold value + gray label — like the "28°" bubble pinned
 * to the curve in the Dribbble shot.
 */
function ChartBubble({
  active,
  payload,
  unit,
  label,
}: {
  active?: boolean;
  payload?: { value?: number | string; payload?: { label?: string } }[];
  unit: string;
  label: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const v = payload[0]?.value;
  return (
    <div className="pointer-events-none min-w-0">
      <div
        className="rounded-xl px-3 py-1.5 text-center shadow-lg"
        style={{ background: "var(--primary)", color: "#fff" }}
        dir="rtl"
      >
        <div className="text-[13px] font-extrabold tabular-nums leading-5">
          {typeof v === "number" ? `${faNumber(v, 1)} ${unit}` : "—"}
        </div>
        <div className="text-[9px] font-medium leading-4 opacity-85">
          {label} · {String(payload[0]?.payload?.label ?? "")}
        </div>
      </div>
      {/* tail */}
      <div
        className="mx-auto -mt-1 h-2 w-2 rotate-45 rounded-[2px]"
        style={{ background: "var(--primary)" }}
      />
    </div>
  );
}
