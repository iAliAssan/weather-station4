import type { Metadata } from "next";
import { PublicShell } from "@/components/layout/public-shell";
import { CloudSun, MapPin, Thermometer } from "lucide-react";
import { getSettings } from "@/lib/services/settings";
import { OPEN_METEO_ATTRIBUTION } from "@/lib/constants";
import { faNumber } from "@/lib/i18n/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "درباره ایستگاه",
  description: "آشنایی با ایستگاه هواشناسی مهدی‌آباد",
};

export default async function AboutPage() {
  const settings = await getSettings();

  return (
    <PublicShell>
      <div className="min-w-0">
        <h1 className="text-xl font-black">درباره ایستگاه</h1>

        <div className="card-flat mt-4 rounded-[1.25rem] p-5 shadow-soft sm:rounded-[1.4rem] sm:p-6">
          <p className="text-sm leading-8 text-foreground/90">{settings.siteAbout}</p>
          {settings.siteContact ? (
            <p className="mt-4 text-xs text-muted-foreground">{settings.siteContact}</p>
          ) : null}
        </div>

        <h2 className="mt-8 text-base font-bold">داده‌های سایت از کجا می‌آید؟</h2>
        <div className="mt-3 grid min-w-0 gap-3 sm:grid-cols-2">
          <InfoCard
            icon={<Thermometer className="h-5 w-5" aria-hidden />}
            tone="text-temp bg-temp/10"
            title="هوای اندازه‌گیری‌شده"
          >
            دما، رطوبت و فشار هوا در خود مهدی‌آباد اندازه‌گیری می‌شود — همان هوایی که
            در روستا جریان دارد.
          </InfoCard>
          <InfoCard
            icon={<CloudSun className="h-5 w-5" aria-hidden />}
            tone="text-primary bg-primary/10"
            title="پیش‌بینی هوا"
          >
            پیش‌بینی روزهای آینده با کمک{" "}
            <a
              href={OPEN_METEO_ATTRIBUTION.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-primary hover:underline"
            >
              داده‌های Open-Meteo
            </a>{" "}
            انجام می‌شود.
          </InfoCard>
        </div>

        <h2 className="mt-8 text-base font-bold">موقعیت ایستگاه</h2>
        <div className="card-flat mt-3 rounded-[1.25rem] p-5 shadow-soft sm:rounded-[1.4rem]">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-primary" aria-hidden />
              مهدی‌آباد، هرمزگان
            </span>
            <span className="tabular-nums">
              عرض: {faNumber(settings.stationLatitude, 4)} · طول:{" "}
              {faNumber(settings.stationLongitude, 4)}
            </span>
          </div>
          {!settings.coordsConfirmed ? (
            <p className="mt-3 rounded-xl bg-amber-400/12 px-3 py-2 text-[11px] leading-5 text-amber-700 dark:text-amber-400">
              مختصات ایستگاه هنوز نهایی نشده است.
            </p>
          ) : null}
        </div>
      </div>
    </PublicShell>
  );
}

function InfoCard({
  icon,
  tone,
  title,
  children,
}: {
  icon: React.ReactNode;
  tone: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="card-flat flex items-start gap-3.5 rounded-[1.25rem] p-4 shadow-soft sm:rounded-[1.4rem]">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${tone}`}>
        {icon}
      </span>
      <div className="min-w-0">
        <div className="text-sm font-bold">{title}</div>
        <p className="mt-1 text-xs leading-6 text-muted-foreground">{children}</p>
      </div>
    </div>
  );
}
