"use client";

import { useEffect, useState } from "react";
import { CloudOff, Signal } from "lucide-react";
import { faRelativeTime } from "@/lib/i18n/format";

/**
 * Station online/offline pill. Compact variant for the desktop
 * header; full variant used elsewhere.
 */
export function StationPill({
  online,
  lastReadingAt,
  compact = false,
}: {
  online: boolean;
  lastReadingAt?: string | Date | null;
  compact?: boolean;
}) {
  const [, setTick] = useState(0);

  // refresh relative time once a minute
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 60_000);
    return () => clearInterval(t);
  }, []);

  const last = lastReadingAt ? (
    <span>
      {" "}
      · آخرین داده {faRelativeTime(new Date(lastReadingAt))}
    </span>
  ) : null;

  if (compact) {
    return (
      <span
        className="flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1 text-[11px] font-medium text-muted-foreground shadow-soft dark:bg-white/5 dark:shadow-none"
        title={online ? "ایستگاه متصل است" : "ایستگاه آفلاین است"}
      >
        <span
          className={`h-2 w-2 rounded-full ${online ? "bg-emerald-500" : "bg-stone-400"}`}
          aria-hidden
        />
        {online ? "ایستگاه متصل" : "ایستگاه آفلاین"}
      </span>
    );
  }

  return (
    <span
      className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium ${
        online
          ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
          : "bg-stone-500/10 text-stone-600 dark:text-stone-400"
      }`}
    >
      {online ? (
        <Signal className="h-3.5 w-3.5" aria-hidden />
      ) : (
        <CloudOff className="h-3.5 w-3.5" aria-hidden />
      )}
      {online ? "ایستگاه متصل" : "ایستگاه آفلاین"}
      {last}
    </span>
  );
}
