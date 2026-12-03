import type { Metadata } from "next";
import { PublicShell } from "@/components/layout/public-shell";
import { HistoryExplorer } from "@/components/history/history-explorer";
import { getSettings } from "@/lib/services/settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "تاریخچه هوا",
  description: "تاریخچه دما، رطوبت و فشار هوای ثبت‌شده در مهدی‌آباد",
};

export default async function HistoryPage() {
  const settings = await getSettings();
  return (
    <PublicShell>
      <div className="min-w-0">
        <h1 className="text-xl font-black">تاریخچه هوا</h1>
        <p className="mt-1.5 text-xs leading-6 text-muted-foreground">
          هوای ثبت‌شده روستا در روزهای گذشته. تاریخ‌ها شمسی است.
        </p>
        <div className="mt-5">
          <HistoryExplorer timeZone={settings.stationTimezone} />
        </div>
      </div>
    </PublicShell>
  );
}
