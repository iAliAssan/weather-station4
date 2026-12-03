import { CloudRain, Snowflake, ThermometerSun, Wind, ArrowLeftRight } from "lucide-react";
import type { PublicAlert } from "@/lib/services/alerts";
import { ALERT_CATEGORY_LABELS, type AlertCategory } from "@/lib/constants";
import { cn } from "@/lib/utils";

const CATEGORY_ICONS: Record<AlertCategory, React.ComponentType<{ className?: string }>> = {
  heat: ThermometerSun,
  cold: Snowflake,
  rain: CloudRain,
  wind: Wind,
  swing: ArrowLeftRight,
};

/**
 * Compact alert banners for the homepage — shown ONLY when at least
 * one active alert exists (no empty containers). Amber for medium
 * severity, coral for high; clear Persian wording; measured vs
 * forecast basis is visually distinguished.
 */
export function AlertsBanner({ alerts }: { alerts: PublicAlert[] }) {
  if (alerts.length === 0) return null;

  return (
    <section aria-label="هشدارهای آب‌وهوا" className="rise-in flex flex-col gap-2">
      {alerts.map((alert) => {
        const Icon = CATEGORY_ICONS[alert.category] ?? CloudRain;
        const label =
          ALERT_CATEGORY_LABELS[alert.category] ?? "هشدار آب‌وهوا";
        const isHigh = alert.severity === "high";
        return (
          <div
            key={`${alert.category}-${alert.basis}`}
            role="status"
            className={cn(
              "flex min-w-0 items-start gap-3 rounded-2xl px-4 py-3 shadow-soft",
              isHigh
                ? "bg-primary/10 dark:bg-primary/15"
                : "bg-amber-400/15 dark:bg-amber-400/10"
            )}
          >
            <span
              className={cn(
                "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                isHigh
                  ? "bg-primary/15 text-primary"
                  : "bg-amber-400/20 text-amber-700 dark:text-amber-400"
              )}
            >
              <Icon className="h-[1.15rem] w-[1.15rem]" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                <span
                  className={cn(
                    "text-xs font-black",
                    isHigh ? "text-primary" : "text-amber-700 dark:text-amber-400"
                  )}
                >
                  {isHigh ? "هشدار" : "توجه"} · {label}
                </span>
                {alert.periodLabel ? (
                  <span className="text-[10px] font-medium text-muted-foreground">
                    {alert.periodLabel}
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-[13px] font-medium leading-6 text-foreground/90">
                {alert.message}
              </p>
              <p className="mt-0.5 text-[10px] text-muted-foreground">
                {alert.basis === "measured"
                  ? "بر اساس اندازه‌گیری فعلی ایستگاه"
                  : "بر اساس پیش‌بینی هوا"}
              </p>
            </div>
          </div>
        );
      })}
    </section>
  );
}
