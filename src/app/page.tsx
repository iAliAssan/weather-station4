import { PublicShell } from "@/components/layout/public-shell";
import { HeroWeather } from "@/components/weather/hero-weather";
import { MetricCards } from "@/components/weather/metric-cards";
import { ForecastSection } from "@/components/weather/forecast-section";
import { WeatherCharts } from "@/components/weather/weather-charts";
import { ComparisonTeaser } from "@/components/weather/comparison-teaser";
import { AlertsBanner } from "@/components/weather/alerts-banner";
import { RecordsSection } from "@/components/weather/records-section";
import {
  CommunityReports,
  loadCommunityReports,
} from "@/components/weather/community-reports";
import { getSettings } from "@/lib/services/settings";
import {
  getCurrentReading,
  getPreviousReading,
  getChartSeries,
} from "@/lib/services/weather";
import { getForecast } from "@/lib/services/open-meteo";
import { getComparison } from "@/lib/services/comparison";
import { evaluateAlerts } from "@/lib/services/alerts";
import { getStationRecords } from "@/lib/services/records";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const settings = await getSettings();
  const { reading, status } = await getCurrentReading();
  const prev = reading ? await getPreviousReading(reading.measuredAt) : null;
  // Fetch forecast, chart series and comparison in parallel so a slow
  // upstream call cannot stack on top of the others (halves the
  // worst-case cold render time; no visual change).
  const [forecast, series24h, comparison] = await Promise.all([
    getForecast(
      "station",
      settings.stationLatitude,
      settings.stationLongitude,
      settings.stationTimezone
    ),
    getChartSeries("24h"),
    settings.showComparison ? getComparison() : Promise.resolve(null),
  ]);
  const chartSeries = series24h.map((p) => ({
    time: p.time.toISOString(),
    temperature: p.temperature,
    humidity: p.humidity,
    pressure: p.pressure,
  }));
  const omCurrent = forecast.payload?.current ?? null;
  const omWind = omCurrent?.windSpeed ?? null;
  const omUv = omCurrent?.uvIndex ?? null;

  // Feature 1 — smart alerts evaluated from the already-fetched data.
  let alerts: Awaited<ReturnType<typeof evaluateAlerts>> = [];
  try {
    alerts = await evaluateAlerts({ settings, reading, status, forecast });
  } catch {
    alerts = [];
  }

  // Feature 2 — records from real station measurements.
  let records: Awaited<ReturnType<typeof getStationRecords>> | null = null;
  try {
    records = await getStationRecords();
  } catch {
    records = null;
  }

  // Feature 3 — approved community reports.
  const communityReports = await loadCommunityReports();

  return (
    <PublicShell>
      <div className="flex min-w-0 flex-col gap-6 sm:gap-8">
        {alerts.length > 0 ? <AlertsBanner alerts={alerts} /> : null}

        <HeroWeather
          reading={reading}
          prev={prev}
          status={status}
          forecast={forecast}
          heroText={settings.homeHeroText}
          timeZone={settings.stationTimezone}
        />

        <MetricCards reading={reading} windSpeed={omWind} uvIndex={omUv} />

        {settings.showForecast ? (
          <ForecastSection forecast={forecast} timeZone={settings.stationTimezone} />
        ) : null}

        {settings.showCharts ? (
          <WeatherCharts initial={{ range: "24h", series: chartSeries }} />
        ) : null}

        {records ? <RecordsSection records={records} /> : null}

        <CommunityReports initialReports={communityReports} />

        {comparison ? <ComparisonTeaser result={comparison} /> : null}
      </div>
    </PublicShell>
  );
}
