/**
 * One-time data fix:
 *  1. Persist the exact Mahdiabad coordinates (27.560109, 55.445915)
 *     as site settings (confirmed).
 *  2. Purge Open-Meteo caches + normalized ForecastData rows that
 *     were fetched with the old approximate coordinates.
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  await db.siteSetting.upsert({
    where: { key: "stationLatitude" },
    create: {
      key: "stationLatitude",
      value: "27.560109",
      category: "station",
    },
    update: { value: "27.560109" },
  });
  await db.siteSetting.upsert({
    where: { key: "stationLongitude" },
    create: {
      key: "stationLongitude",
      value: "55.445915",
      category: "station",
    },
    update: { value: "55.445915" },
  });
  await db.siteSetting.upsert({
    where: { key: "coordsConfirmed" },
    create: { key: "coordsConfirmed", value: "true", category: "station" },
    update: { value: "true" },
  });

  const purgedCache = await db.cacheEntry.deleteMany({
    where: { key: { startsWith: "open-meteo:" } },
  });
  const purgedForecast = await db.forecastData.deleteMany({});

  console.log(
    JSON.stringify({
      settingsWritten: true,
      purgedCache: purgedCache.count,
      purgedForecastRows: purgedForecast.count,
    })
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
