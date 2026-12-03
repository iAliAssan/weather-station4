"use client";

import { useEffect, useState } from "react";
import { formatJalaliLong, formatTimeOnly } from "@/lib/i18n/jalali";

/**
 * Live local clock + Jalali date. Renders after mount (via rAF, so
 * server and client HTML match) and updates every 30 seconds.
 */
export function LiveClock({ timeZone }: { timeZone: string }) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const update = () => setNow(new Date());
    const raf = requestAnimationFrame(update);
    const t = setInterval(update, 30_000);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(t);
    };
  }, []);

  if (!now) {
    return (
      <div className="text-xs text-muted-foreground" aria-hidden>
        <span className="inline-block h-3.5 w-24 rounded bg-muted animate-pulse" />
      </div>
    );
  }

  return (
    <div className="text-xs leading-5 text-muted-foreground" suppressHydrationWarning>
      <time dateTime={now.toISOString()}>
        {formatJalaliLong(now, timeZone, true)}
      </time>
      <span className="mx-1.5 text-border" aria-hidden>|</span>
      <span className="tabular-nums">{formatTimeOnly(now, timeZone)}</span>
    </div>
  );
}
