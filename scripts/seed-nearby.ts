/**
 * Seed default nearby locations for the comparison feature.
 *
 * Coordinates verified via the Open-Meteo geocoding API
 * (https://geocoding-api.open-meteo.com/v1/search). Admins can
 * rename / re-coordinate / disable these any time from the admin
 * panel (مناطق اطراف) — this seed only provides sensible defaults.
 *
 *   bun scripts/seed-nearby.ts
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

/** [slug, Persian name, latitude, longitude, sortOrder] — verified coordinates. */
const LOCATIONS: [string, string, number, number, number][] = [
  ["bandar-abbas", "بندرعباس", 27.1865, 56.2808, 1],
  ["qeshm", "قشم", 26.9492, 56.2691, 2],
  ["minab", "میناب", 27.13104, 57.08716, 3],
];

async function main() {
  for (const [slug, name, lat, lon, order] of LOCATIONS) {
    await db.nearbyLocation.upsert({
      where: { slug },
      create: {
        slug,
        name,
        latitude: lat,
        longitude: lon,
        sortOrder: order,
        isActive: true,
      },
      update: { name, latitude: lat, longitude: lon, sortOrder: order },
    });
    console.log(`✓ ${name} (${slug}) — ${lat}, ${lon}`);
  }
  console.log("Done. این موارد از پنل مدیریت قابل ویرایش هستند.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
