"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  CloudSun,
  MapPin,
  Settings,
  Palette,
  Users,
  KeyRound,
  ScrollText,
  LogOut,
  Menu,
  ExternalLink,
  BellRing,
  MessageSquareText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { cn } from "@/lib/utils";

const ICONS: Record<string, React.ElementType> = {
  "/admin": LayoutDashboard,
  "/admin/readings": CloudSun,
  "/admin/locations": MapPin,
  "/admin/settings": Settings,
  "/admin/appearance": Palette,
  "/admin/admins": Users,
  "/admin/api-keys": KeyRound,
  "/admin/logs": ScrollText,
  "/admin/alerts": BellRing,
  "/admin/reports": MessageSquareText,
};

export interface NavItem {
  href: string;
  label: string;
}

function NavLinks({
  nav,
  pathname,
  onNavigate,
}: {
  nav: NavItem[];
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav className="flex flex-col gap-1" aria-label="ناوبری مدیریت">
      {nav.map((item) => {
        const Icon = ICONS[item.href] ?? LayoutDashboard;
        const active =
          item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] transition-colors",
              active
                ? "bg-primary text-primary-foreground font-bold"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            )}
            aria-current={active ? "page" : undefined}
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminShell({
  admin,
  nav,
  children,
}: {
  admin: { username: string; displayName: string; roleName: string; isSuperAdmin: boolean };
  nav: NavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const logout = async () => {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.replace("/admin/login");
  };

  return (
    <div className="min-h-screen bg-muted/30">
      <div className="mx-auto flex w-full max-w-7xl">
        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-l border-border/70 bg-card px-3 py-4 lg:flex">
          <Link href="/admin" className="mb-4 flex items-center gap-2.5 px-2">
            <svg viewBox="0 0 64 64" className="h-8 w-8 shrink-0" aria-hidden>
              <rect width="64" height="64" rx="14" className="fill-primary" />
              <circle cx="24" cy="24" r="9" className="fill-amber-400" />
              <path d="M28 50a8 8 0 0 1 15.5-2.7A6.5 6.5 0 0 1 46 60H32a6 6 0 0 1-4-10z" className="fill-background" />
            </svg>
            <div className="leading-tight">
              <div className="text-[13px] font-bold">پنل مدیریت</div>
              <div className="text-[10px] text-muted-foreground">ایستگاه مهدی‌آباد</div>
            </div>
          </Link>
          <NavLinks nav={nav} pathname={pathname} />
          <div className="mt-auto space-y-2">
            <Link
              href="/"
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-[11px] text-muted-foreground hover:bg-accent"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              مشاهده سایت
            </Link>
            <div className="rounded-lg border border-border/70 p-3">
              <div className="text-xs font-bold">{admin.displayName}</div>
              <div className="mt-0.5 text-[10px] text-muted-foreground">
                {admin.roleName}
                {admin.isSuperAdmin ? " · دسترسی کامل" : ""}
              </div>
              <Button
                variant="outline"
                size="sm"
                className="mt-2.5 h-7 w-full gap-1.5 text-[11px]"
                onClick={logout}
              >
                <LogOut className="h-3 w-3" />
                خروج
              </Button>
            </div>
          </div>
        </aside>

        {/* Main */}
        <div className="flex min-h-screen w-full flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border/70 bg-background/90 px-4 backdrop-blur-md">
            {/* Mobile menu */}
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" className="h-9 w-9 lg:hidden" aria-label="منوی مدیریت">
                  <Menu className="h-4.5 w-4.5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-72">
                <SheetTitle className="text-base">پنل مدیریت</SheetTitle>
                <div className="mt-3">
                  <NavLinks nav={nav} pathname={pathname} onNavigate={() => setOpen(false)} />
                </div>
                <Button variant="outline" size="sm" className="mt-4 w-full gap-1.5 text-xs" onClick={logout}>
                  <LogOut className="h-3.5 w-3.5" />
                  خروج از حساب {admin.displayName}
                </Button>
              </SheetContent>
            </Sheet>
            <div className="text-sm font-bold">مدیریت ایستگاه هواشناسی مهدی‌آباد</div>
            <div className="flex-1" />
            <Link href="/" className="hidden sm:block">
              <Button variant="ghost" size="sm" className="gap-1.5 text-[11px] text-muted-foreground">
                <ExternalLink className="h-3.5 w-3.5" />
                مشاهده سایت
              </Button>
            </Link>
            <ThemeToggle />
          </header>
          <main className="flex-1 px-4 py-6 lg:px-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
