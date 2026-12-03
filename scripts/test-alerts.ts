/**
 * Direct test of evaluateAlerts() with controlled inputs for all five
 * alert categories, including expiration behavior. Uses the dev DB,
 * then cleans up the generated rows.
 */
import { evaluateAlerts } from "../src/lib/services/alerts";
import { getSettings } from "../src/lib/services/settings";
import type { ForecastResult } from "../src/lib/services/open-meteo";
import type { CurrentReading, StationStatus } from "../src/lib/services/weather";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

function hourStr(offsetH: number): string {
  const t = new Date(Date.now() + offsetH * 3600_000);
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(t).reduce<Record<string, string>>((a, x) => { a[x.type] = x.value; return a; }, {});
  return `${p.year}-${p.month}-${p.day}T${p.hour === "24" ? "00" : p.hour}:${p.minute}`;
}

async function main() {
  const settings = await getSettings(true);

  const status: StationStatus = {
    online: true,
    lastReadingAt: new Date(),
    lastSeenAt: new Date(),
    deviceName: "test",
    isTestDevice: true,
    deviceId: settings.stationDeviceId,
  };
  const reading: CurrentReading = {
    temperature: 44, // >= 42 → heat (measured)
    humidity: 30,
    pressure: 1010,
    measuredAt: new Date(),
    receivedAt: new Date(),
    source: "device",
  };

  const forecast: ForecastResult = {
    available: true,
    stale: false,
    fetchedAt: new Date().toISOString(),
    payload: {
      current: { time: hourStr(0), temperature: 44, apparentTemperature: 45, humidity: 30, pressure: 1010, weatherCode: 0, isDay: true, windSpeed: 10, windDirection: 0, precipitation: 0, uvIndex: 6 },
      hourly: [
        { time: hourStr(3), temperature: 30, humidity: 40, precipitationProb: 90, weatherCode: 61, windSpeed: 55 }, // rain + wind + swing
        { time: hourStr(6), temperature: 28, humidity: 50, precipitationProb: 80, weatherCode: 63, windSpeed: 50 },
      ],
      daily: [
        { date: hourStr(0).slice(0, 10), weatherCode: 0, tempMin: 3, tempMax: 45, precipitationProb: 90, precipitationSum: 20, windSpeedMax: 55, sunrise: `${hourStr(0).slice(0, 10)}T06:17`, sunset: `${hourStr(0).slice(0, 10)}T16:50` }, // cold via tempMin 3 <= 5
      ],
      timezone: "Asia/Tehran",
      fetchedAt: new Date().toISOString(),
    },
  };

  const alerts = await evaluateAlerts({ settings, reading, status, forecast });
  console.log("== active alerts ==");
  for (const a of alerts) {
    console.log(` [${a.category}] (${a.basis}/${a.severity}) ${a.message} — ${a.periodLabel}`);
  }

  const cats = new Set(alerts.map((a) => a.category));
  const expected = ["heat", "cold", "rain", "wind", "swing"];
  const missing = expected.filter((c) => !cats.has(c));
  console.log(missing.length === 0 ? "ALL 5 CATEGORIES FIRED ✓" : `MISSING: ${missing.join(",")} ✗`);
  console.log("alert count (max 3 shown):", alerts.length);

  // ---- expiration test: force all validUntil into the past, re-eval with calm data
  await db.weatherAlert.updateMany({
    data: { validUntil: new Date(Date.now() - 60_000) },
  });
  const calmForecast: ForecastResult = {
    ...forecast,
    payload: {
      ...forecast.payload!,
      hourly: [
        { time: hourStr(3), temperature: 24, humidity: 40, precipitationProb: 0, weatherCode: 0, windSpeed: 5 },
        { time: hourStr(6), temperature: 25, humidity: 40, precipitationProb: 0, weatherCode: 0, windSpeed: 5 },
      ],
      daily: [{ ...forecast.payload!.daily[0], tempMin: 18, tempMax: 26, precipitationProb: 0, precipitationSum: 0, windSpeedMax: 8 }],
    },
  };
  const calmReading: CurrentReading = { ...reading, temperature: 24 };
  const after = await evaluateAlerts({ settings, reading: calmReading, status, forecast: calmForecast });
  console.log("== after calm data + expiry ==");
  console.log("active alerts:", after.length, after.length === 0 ? "✓ (all expired, none created)" : "✗ still present: " + after.map(a => a.category).join(","));

  const history = await db.weatherAlert.count();
  console.log("history rows retained:", history);

  // cleanup test rows
  await db.weatherAlert.deleteMany({});
  console.log("cleanup done");
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
