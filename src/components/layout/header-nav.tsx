"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/", label: "خانه" },
  { href: "/history", label: "تاریخچه" },
  { href: "/compare", label: "مقایسه مناطق" },
  { href: "/about", label: "درباره" },
];

/** Desktop pill navigation — active item is a solid accent pill. */
export function HeaderNav() {
  const pathname = usePathname();

  return (
    <nav
      className="hidden items-center gap-1 rounded-full bg-white/45 p-1 dark:bg-white/5 md:flex"
      aria-label="ناوبری اصلی"
    >
      {NAV.map((item) => {
        const active =
          item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={
              active
                ? "rounded-full bg-primary px-4 py-1.5 text-[13px] font-bold text-primary-foreground shadow-sm"
                : "rounded-full px-4 py-1.5 text-[13px] text-muted-foreground transition-colors hover:bg-white/60 hover:text-foreground dark:hover:bg-white/10"
            }
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
