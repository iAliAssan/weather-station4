import Link from "next/link";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { HeaderNav } from "@/components/layout/header-nav";
import { StationPill } from "@/components/layout/station-pill";
import { getSettings } from "@/lib/services/settings";
import { getCurrentReading } from "@/lib/services/weather";

/**
 * Compact frosted header floating on the pale sky gradient —
 * minimal chrome so the hero stays the visual anchor (reference).
 * Mobile navigation lives in the bottom tab bar (bottom-nav.tsx).
 */
export async function SiteHeader() {
  const [settings, { status }] = await Promise.all([
    getSettings(),
    getCurrentReading(),
  ]);

  return (
    <header className="sticky top-0 z-40 bg-white/55 backdrop-blur-xl dark:bg-[#0b1424]/60">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
        {/* Brand */}
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5"
          aria-label={settings.siteName}
        >
          <svg viewBox="0 0 64 64" className="h-9 w-9 shrink-0" aria-hidden>
            <rect width="64" height="64" rx="18" className="fill-primary" />
            <circle cx="24" cy="23" r="9" fill="#FFD9A1" />
            <path
              d="M28 50a8 8 0 0 1 15.5-2.7A6.5 6.5 0 0 1 46 60H32a6 6 0 0 1-4-10z"
              fill="#FFFFFF"
            />
          </svg>
          <div className="min-w-0 leading-tight">
            <div className="truncate text-sm font-bold text-ink">
              {settings.siteTitle}
            </div>
            <div className="hidden truncate text-[11px] text-muted-foreground sm:block">
              {settings.siteName}
            </div>
          </div>
        </Link>

        <div className="flex-1" />

        {/* Desktop nav pills */}
        <HeaderNav />

        {/* Station status (desktop) */}
        <div className="hidden lg:block">
          <StationPill online={status.online} compact />
        </div>

        <ThemeToggle />
      </div>
    </header>
  );
}
