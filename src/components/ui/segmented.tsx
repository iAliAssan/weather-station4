"use client";

import { cn } from "@/lib/utils";

/**
 * Segmented pill control — the reference design's "Today / Week /
 * Month" and "Temperature / Precipitation / ..." filter chips:
 * a soft pill track with the active option as a solid accent pill.
 */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { key: T; label: string; icon?: React.ReactNode }[];
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-white/60 p-1 no-scrollbar backdrop-blur-sm dark:bg-white/[0.06]",
        className
      )}
      style={{ touchAction: "pan-x pan-y" }}
    >
      {options.map((o) => {
        const active = o.key === value;
        return (
          <button
            key={o.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.key)}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors",
              active
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-white/60 hover:text-foreground dark:hover:bg-white/10"
            )}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
