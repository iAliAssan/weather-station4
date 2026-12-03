import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { WeatherGlyph } from "@/components/weather/weather-icons";
import { faNumber } from "@/lib/i18n/format";
import { getWeatherCondition, resolveIconKey } from "@/lib/weather-codes";
import type { ComparisonResult } from "@/lib/services/comparison";
import { cn } from "@/lib/utils";

/** Nearby-locations strip on the home page — warm and minimal. */
export function ComparisonTeaser({ result }: { result: ComparisonResult }) {
  return (
    <section aria-labelledby="compare-teaser-title" className="rise-in">
      <div className="card-flat min-w-0 overflow-hidden rounded-[1.25rem] shadow-soft sm:rounded-[1.4rem]">
        <div className="flex items-center justify-between gap-2 border-b hairline px-4 py-3 sm:px-5">
          <h2 id="compare-teaser-title" className="text-[13px] font-bold text-ink">
            هوای مناطق اطراف
          </h2>
          <Link
            href="/compare"
            className="flex items-center gap-0.5 text-xs font-bold text-primary hover:underline"
          >
            مقایسه کامل
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </Link>
        </div>

        <div
          className={cn(
            "no-scrollbar flex gap-2.5 overflow-x-auto p-3",
            // Grid only fills nicely with multiple rows; with a single
            // row (upstream outage) the flex layout avoids empty space.
            result.rows.length > 1 && "sm:grid sm:grid-cols-3 sm:overflow-visible lg:grid-cols-5"
          )}
          style={{ touchAction: "pan-x pan-y" }}
        >
          {result.rows.slice(0, 5).map((row) => {
            const cond = getWeatherCondition(row.weatherCode);
            return (
              <Link
                key={row.key}
                href="/compare"
                aria-label={`هوای ${row.name}`}
                className={cn(
                  "flex w-[128px] shrink-0 flex-col items-center gap-1 rounded-2xl bg-[#F3F7FC] px-3 py-3.5 text-center transition-colors hover:bg-[#E9F1F9] dark:bg-white/[0.05] dark:hover:bg-white/10",
                  "sm:w-auto"
                )}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate text-xs font-bold">{row.name}</span>
                  {row.isStation ? (
                    <span className="shrink-0 rounded-full bg-primary/10 px-1.5 py-0.5 text-[8px] font-bold text-primary">
                      محلی
                    </span>
                  ) : null}
                </div>
                {row.isStation ? (
                  <span className="text-2xl font-black tabular-nums">
                    {row.temperature !== null ? `${faNumber(row.temperature, 1)}°` : "—"}
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5">
                    <WeatherGlyph
                      iconKey={resolveIconKey(cond, true)}
                      className="h-7 w-7"
                    />
                    <span className="text-xl font-black tabular-nums">
                      {row.temperature !== null ? `${faNumber(row.temperature, 1)}°` : "—"}
                    </span>
                  </span>
                )}
                <span className="text-[9px] leading-4 text-muted-foreground">
                  {row.isStation
                    ? "اندازه‌گیری محلی"
                    : row.skyCondition ?? "پیش‌بینی"}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
