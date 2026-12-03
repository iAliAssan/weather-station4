import Link from "next/link";
import { getSettings } from "@/lib/services/settings";
import { OPEN_METEO_ATTRIBUTION } from "@/lib/constants";
import { formatJalaliDate } from "@/lib/i18n/jalali";

/**
 * Short, elegant footer floating on the sky gradient —
 * a warm title, one calm description line, the forecast
 * attribution, and two quiet links. Nothing more.
 */
export async function SiteFooter() {
  const settings = await getSettings();
  const year = formatJalaliDate(new Date(), settings.stationTimezone).slice(0, 4);

  return (
    <footer className="border-t hairline bg-white/40 backdrop-blur-md dark:border-white/10 dark:bg-[#0b1424]/40">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex min-w-0 flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          {/* Title + one calm description line */}
          <div className="min-w-0 max-w-sm">
            <div className="text-sm font-bold text-ink">{settings.siteName}</div>
            <p className="mt-2 text-xs leading-6 text-muted-foreground">
              {settings.footerText}
            </p>
            <p className="mt-1 text-xs leading-6 text-muted-foreground">
              {settings.siteDescription}
            </p>
          </div>

          {/* Links + attribution, right-aligned on wide screens */}
          <div className="flex min-w-0 flex-col gap-2.5 text-xs text-muted-foreground sm:items-end">
            <div className="flex items-center gap-2.5">
              <Link
                href="/about"
                className="text-foreground/80 underline-offset-4 hover:text-primary hover:underline"
              >
                درباره ایستگاه
              </Link>
              <span aria-hidden className="text-muted-foreground/50">
                ·
              </span>
              <Link
                href="/admin"
                className="text-foreground/80 underline-offset-4 hover:text-primary hover:underline"
              >
                ورود مدیران
              </Link>
            </div>
            <p>
              پیش‌بینی هوا با کمک{" "}
              <a
                href={OPEN_METEO_ATTRIBUTION.url}
                target="_blank"
                rel="noopener noreferrer"
                className="underline-offset-4 hover:text-primary hover:underline"
              >
                داده‌های Open-Meteo
              </a>{" "}
              انجام می‌شود.
            </p>
            <p className="text-[11px] text-muted-foreground/70">
              © {year} — ساخته‌شده برای اهالی مهدی‌آباد
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
