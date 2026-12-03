/**
 * Removes ALL demo/test data and restores the real station device.
 * Run this before going live:
 *   bun scripts/purge-test-data.ts
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const TEST_DEVICE_ID = "test-station-99";

async function main() {
  console.log("→ Deleting test readings…");
  const deleted = await db.weatherReading.deleteMany({
    where: { deviceId: TEST_DEVICE_ID },
  });
  console.log(`  ${deleted.count} readings removed.`);

  console.log("→ Deleting test device…");
  await db.device.deleteMany({ where: { deviceId: TEST_DEVICE_ID } });

  console.log("→ Restoring station device to mahdiabad-station-01…");
  await db.siteSetting.upsert({
    where: { key: "stationDeviceId" },
    create: { key: "stationDeviceId", value: "mahdiabad-station-01" },
    update: { value: "mahdiabad-station-01" },
  });

  console.log("→ Clearing forecast cache…");
  await db.cacheEntry.deleteMany({
    where: { key: { startsWith: "open-meteo:" } },
  });

  console.log("✓ Test data purged. The site now shows real station data only.");
}

main()
  .catch((e) => {
    console.error("Purge failed:", e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
