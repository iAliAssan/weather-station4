import { Trophy } from "lucide-react";
import type { RecordsView } from "@/lib/services/records";
import { cn } from "@/lib/utils";

/**
 * «رکوردهای آب‌وهوایی مهدی‌آباد» — compact records grid computed
 * from real station measurements. Insufficient tiles show an honest
 * «داده کافی ثبت نشده» state instead of invented values. Kept
 * deliberately small and quiet — not visually dominant.
 */
export function RecordsSection({ records }: { records: RecordsView }) {
  if (!records.available) return null;

  return (
    <section aria-labelledby="records-title" className="rise-in">
      <h2 id="records-title" className="text-base font-bold text-ink">
        رکوردهای آب‌وهوایی مهدی‌آباد
      </h2>
      <div className="card-flat mt-3 min-w-0 rounded-[1.25rem] p-3 shadow-soft sm:rounded-[1.4rem] sm:p-4">
        <div className="grid min-w-0 grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-2.5">
          {records.tiles.map((t) => (
            <div
              key={t.key}
              className="flex min-w-0 flex-col items-center gap-1 rounded-2xl bg-[#F3F7FC] px-1.5 py-3 text-center dark:bg-white/[0.05]"
            >
              <span className="max-w-full truncate text-[10px] font-medium leading-4 text-muted-foreground sm:text-[11px]">
                {t.label}
              </span>
              {t.insufficient || t.value === null ? (
                <span
                  className="text-[10px] font-medium leading-5 text-muted-foreground/70"
                  title="هنوز داده کافی برای محاسبه این رکورد ثبت نشده است"
                >
                  داده کافی
                  <br />
                  ثبت نشده
                </span>
              ) : (
                <>
                  <span className="tabular-nums">
                    <span className="text-lg font-black tracking-tight text-ink sm:text-xl">
                      {t.value}
                    </span>
                    <span className="text-[11px] font-bold text-muted-foreground">
                      {" "}
                      {t.unit}
                    </span>
                  </span>
                  {t.dateLabel ? (
                    <span className="text-[10px] leading-4 text-muted-foreground/80">
                      {t.dateLabel}
                    </span>
                  ) : (
                    <span className="text-[10px] leading-4 text-muted-foreground/80">
                      این ماه
                    </span>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
        <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[10px] leading-5 text-muted-foreground/80">
          <Trophy className="h-3 w-3 shrink-0" aria-hidden />
          محاسبه‌شده از اندازه‌گیری‌های ایستگاه مهدی‌آباد
          {records.firstReadingDate ? ` (از ${records.firstReadingDate})` : ""}
        </p>
        {records.isTestData ? (
          <p className="mt-1.5 text-center text-[10px] leading-5 text-amber-700 dark:text-amber-400">
            داده‌های فعلی نمایش آزمایشی است؛ با راه‌اندازی ایستگاه اصلی، رکوردها از
            داده واقعی محاسبه می‌شوند.
          </p>
        ) : null}
      </div>
    </section>
  );
}
