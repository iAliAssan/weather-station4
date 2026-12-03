import type { Metadata } from "next";
import { PublicShell } from "@/components/layout/public-shell";
import { WeatherGlyph } from "@/components/weather/weather-icons";
import { faNumber, faRelativeTime } from "@/lib/i18n/format";
import { getComparison } from "@/lib/services/comparison";
import { getSettings } from "@/lib/services/settings";
import { getWeatherCondition, resolveIconKey } from "@/lib/weather-codes";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "هوای مناطق اطراف",
  description: "مقایسه هوای مهدی‌آباد با بندرعباس، قشم، میناب و مناطق اطراف",
};

export default async function ComparePage() {
  const [settings, result] = await Promise.all([getSettings(), getComparison()]);

  return (
    <PublicShell>
      <div className="min-w-0">
        <h1 className="text-xl font-black">هوای مناطق اطراف</h1>
        <p className="mt-1.5 text-xs leading-6 text-muted-foreground">
          هوای مهدی‌آباد با ایستگاه محلی روستا اندازه‌گیری می‌شود؛ هوای سایر مناطق
          بر اساس پیش‌بینی است.
        </p>

        {result.allStale && result.available ? (
          <p className="mt-4 rounded-xl bg-amber-400/12 px-3 py-2 text-xs leading-6 text-amber-700 dark:text-amber-400">
            پیش‌بینی موقتاً در دسترس نیست؛ آخرین داده معتبر نمایش داده می‌شود.
          </p>
        ) : null}

        {/* Mobile: cards */}
        <div className="mt-5 grid gap-3 sm:hidden">
          {result.rows.map((row) => (
            <div
              key={row.key}
              className="card-flat rounded-[1.25rem] sm:rounded-[1.4rem] p-4 shadow-soft"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-sm font-bold">{row.name}</span>
                  {row.isStation ? (
                    <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[9px] font-bold text-primary">
                      اندازه‌گیری محلی
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-white/50 px-2 py-0.5 text-[9px] text-muted-foreground dark:bg-white/10">
                      پیش‌بینی
                    </span>
                  )}
                </div>
                {row.stale ? (
                  <span className="shrink-0 rounded-full bg-amber-400/15 px-2 py-0.5 text-[9px] font-bold text-amber-700 dark:text-amber-400">
                    آخرین داده معتبر
                  </span>
                ) : null}
              </div>
              <div className="mt-3 grid min-w-0 grid-cols-3 gap-2 text-center">
                <Cell label="دما" value={row.temperature === null ? "—" : `${faNumber(row.temperature, 1)}°`} />
                <Cell label="رطوبت" value={row.humidity === null ? "—" : `${faNumber(row.humidity, 0)}٪`} />
                <Cell
                  label="فشار"
                  value={row.pressure === null ? "—" : faNumber(row.pressure, 0)}
                />
                <Cell
                  label="آسمان"
                  value={row.isStation ? "—" : (row.skyCondition ?? "—")}
                />
                <Cell
                  label="باد"
                  value={
                    row.windSpeed === null ? "—" : `${faNumber(row.windSpeed, 0)} km/h`
                  }
                />
                <Cell
                  label="به‌روزرسانی"
                  value={row.updatedAt ? faRelativeTime(new Date(row.updatedAt)) : "—"}
                />
              </div>
              <p className="mt-3 text-[10px] text-muted-foreground">{row.sourceLabel}</p>
            </div>
          ))}
        </div>

        {/* Desktop: table */}
        <div className="card-flat mt-5 hidden overflow-hidden rounded-[1.25rem] sm:rounded-[1.4rem] shadow-soft sm:block">
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b hairline bg-[#F3F7FC] text-[11px] text-muted-foreground dark:bg-white/[0.04]">
                  <th className="px-4 py-3 text-right font-medium">منطقه</th>
                  <th className="px-4 py-3 text-right font-medium">دما</th>
                  <th className="px-4 py-3 text-right font-medium">رطوبت</th>
                  <th className="px-4 py-3 text-right font-medium">فشار (hPa)</th>
                  <th className="px-4 py-3 text-right font-medium">وضعیت آسمان</th>
                  <th className="px-4 py-3 text-right font-medium">باد</th>
                  <th className="px-4 py-3 text-right font-medium">منبع</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row) => {
                  const cond = getWeatherCondition(row.weatherCode);
                  return (
                    <tr
                      key={row.key}
                      className="border-b border-white/30 last:border-0 hover:bg-[#F3F7FC] dark:border-white/[0.06] dark:hover:bg-white/[0.05]"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-bold">{row.name}</span>
                          {row.stale ? (
                            <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[9px] font-bold text-amber-700 dark:text-amber-400">
                              آخرین داده معتبر
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-lg font-black tabular-nums">
                        {row.temperature === null ? "—" : `${faNumber(row.temperature, 1)}°`}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {row.humidity === null ? "—" : `${faNumber(row.humidity, 0)}٪`}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {row.pressure === null ? "—" : faNumber(row.pressure, 0)}
                      </td>
                      <td className="px-4 py-3">
                        {row.isStation ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          <span className="flex items-center gap-2">
                            <WeatherGlyph
                              iconKey={resolveIconKey(cond, true)}
                              className="h-6 w-6"
                            />
                            {row.skyCondition ?? "—"}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {row.windSpeed === null
                          ? "—"
                          : `${faNumber(row.windSpeed, 0)} km/h`}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            row.isStation
                              ? "rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary"
                              : "rounded-full bg-white/50 px-2 py-0.5 text-[10px] text-muted-foreground dark:bg-white/10"
                          }
                        >
                          {row.sourceLabel}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {result.fetchedAt ? (
          <p className="mt-4 text-[11px] leading-6 text-muted-foreground">
            آخرین به‌روزرسانی: {faRelativeTime(new Date(result.fetchedAt))}
          </p>
        ) : null}
      </div>
    </PublicShell>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-white/35 px-2 py-2 dark:bg-white/[0.05]">
      <div className="text-[10px] text-muted-foreground">{label}</div>
      <div className="mt-0.5 truncate text-xs font-bold tabular-nums">{value}</div>
    </div>
  );
}
