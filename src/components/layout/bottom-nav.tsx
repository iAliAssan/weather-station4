"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { History, Home, LayoutGrid, Info } from "lucide-react";

const ITEMS = [
  { href: "/", label: "خانه", icon: Home },
  { href: "/history", label: "تاریخچه", icon: History },
  { href: "/compare", label: "مقایسه", icon: LayoutGrid },
  { href: "/about", label: "درباره", icon: Info },
];

/**
 * Bottom tab bar — the reference app's navigation: a full-width
 * opaque white bar with a hairline top border; the active item is
 * red (icon + label), the others gray. Respects the iOS safe area.
 */
export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-50 border-t hairline bg-card pb-[max(env(safe-area-inset-bottom),0.35rem)] pt-1.5 md:hidden"
      aria-label="ناوبری موبایل"
    >
      <div className="mx-auto flex w-full max-w-md items-stretch justify-around gap-1 px-3">
        {ITEMS.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 transition-colors ${
                active
                  ? "text-primary"
                  : "text-muted-foreground active:bg-black/[0.04] dark:active:bg-white/10"
              }`}
              style={{ touchAction: "manipulation" }}
            >
              <Icon
                className="h-[1.2rem] w-[1.2rem]"
                aria-hidden
                strokeWidth={active ? 2.4 : 2}
              />
              <span className="text-[10px] font-bold leading-none">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
