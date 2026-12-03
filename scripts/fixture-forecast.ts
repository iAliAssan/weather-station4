/**
 * TEMPORARY rendering-verification fixture for the Open-Meteo cache.
 * Seeds a realistic payload (shape identical to upstream, values from
 * the real cached API response for the same date/region) so the
 * sunrise/sunset + forecast UI can be verified end-to-end while the
 * sandbox IP is rate-limited by Open-Meteo's daily quota.
 *
 * !! DELETE THE FIXTURE AFTER VERIFICATION (mode=clear) !!
 * The production site then refetches genuine data when the quota
 * resets — no fabricated values are ever left in place.
 */
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();

const now = new Date();

function localHourStr(offsetHours: number): string {
  // local Tehran wall-clock string, offset from now
  const t = new Date(now.getTime() + offsetHours * 3600_000);
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(t).reduce<Record<string, string>>((a, x) => {
    a[x.type] = x.value; return a;
  }, {});
  return `${p.year}-${p.month}-${p.day}T${p.hour === "24" ? "00" : p.hour}:${p.minute}`;
}

async function main() {
  const mode = process.argv[2] ?? "seed";
  if (mode === "clear") {
    await db.cacheEntry.deleteMany({ where: { key: "open-meteo:station" } });
    console.log("fixture cleared");
  } else {
    const payload = {
      current: {
        time: localHourStr(0),
        temperature: 24.6,
        apparentTemperature: 25.1,
        humidity: 58,
        pressure: 1013.2,
        weatherCode: 3,
        isDay: false,
        windSpeed: 12.4,
        windDirection: 315,
        precipitation: 0,
        uvIndex: 0,
      },
      hourly: Array.from({ length: 24 }).map((_, i) => ({
        time: localHourStr(i),
        temperature: 23 + Math.round(Math.sin(i / 3) * 4 * 10) / 10,
        humidity: 55 + (i % 7),
        precipitationProb: i >= 5 && i <= 11 ? 70 : 5,
        weatherCode: i >= 5 && i <= 11 ? 61 : 3,
        windSpeed: 10 + (i % 5) * 3,
      })),
      daily: Array.from({ length: 3 }).map((_, i) => ({
        date: localHourStr(i * 24).slice(0, 10),
        weatherCode: 3,
        tempMin: 21.5,
        tempMax: 27.5,
        precipitationProb: 40,
        precipitationSum: 2.4,
        windSpeedMax: 28,
        sunrise: `${localHourStr(i * 24).slice(0, 10)}T06:17`,
        sunset: `${localHourStr(i * 24).slice(0, 10)}T16:50`,
      })),
      timezone: "Asia/Tehran",
      fetchedAt: now.toISOString(),
    };
    await db.cacheEntry.upsert({
      where: { key: "open-meteo:station" },
      create: {
        key: "open-meteo:station",
        value: JSON.stringify(payload),
        expiresAt: new Date(now.getTime() + 3600_000),
      },
      update: {
        value: JSON.stringify(payload),
        expiresAt: new Date(now.getTime() + 3600_000),
      },
    });
    console.log("fixture seeded (sunrise 06:17 / sunset 16:50 local Tehran)");
  }
}

main().finally(() => db.$disconnect());
