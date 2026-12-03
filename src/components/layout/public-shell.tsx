import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { BottomNav } from "@/components/layout/bottom-nav";

/**
 * Shared shell for all public pages: the full-bleed sky gradient,
 * frosted header, centered content column (overflow-safe:
 * min-w-0 + explicit max-width) and the mobile bottom tab bar.
 */
export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="sky-shell relative flex min-h-dvh w-full max-w-full flex-col">
      <SiteHeader />
      <main className="mx-auto min-w-0 w-full max-w-6xl flex-1 px-4 pb-28 pt-4 sm:px-6 sm:pt-6 md:pb-12">
        {children}
      </main>
      <SiteFooter />
      <BottomNav />
    </div>
  );
}
