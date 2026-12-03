/**
 * Demo/test data seeding — OPT-IN, clearly labeled.
 *
 * Creates a device explicitly flagged as TEST (test-station-99) and
 * generates 7 days of synthetic readings (30-minute interval) so the
 * site can be evaluated end-to-end before the real station goes live.
 * While this device is active as the station source, the site shows a
 * prominent "demo data" badge — demo data is NEVER presented as real.
 *
 *   bun scripts/seed-test-data.ts   — insert demo data
 *   bun scripts/purge-test-data.ts  — remove it completely
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

const TEST_DEVICE_ID = "test-station-99";
const DAYS = 7;

/** Realistic Hormozgan-December-like pattern (purely synthetic). */
function syntheticReading(t: Date, i: number) {
  const hourOfDay = t.getUTCHours() + 3.5; // approx local (UTC+3:30)
  const dayCycle = Math.sin(((hourOfDay - 9) / 24) * 2 * Math.PI);
  const temperature = 20 + 5 * dayCycle + Math.sin(i / 37) * 1.2;
  const humidity = 55 - 18 * dayCycle + Math.cos(i / 53) * 4;
  const pressure = 1012 + Math.sin(i / 140) * 3.5;
  const clamp = (v: number, lo: number, hi: number) =>
    Math.min(hi, Math.max(lo, v));
  return {
    temperature: Number(clamp(temperature, 8, 45).toFixed(1)),
    humidity: Number(clamp(humidity, 10, 100).toFixed(1)),
    pressure: Number(clamp(pressure, 980, 1050).toFixed(1)),
  };
}

async function main() {
  console.log("→ Registering TEST device…");
  const device = await db.device.upsert({
    where: { deviceId: TEST_DEVICE_ID },
    create: {
      deviceId: TEST_DEVICE_ID,
      name: "دستگاه آزمایشی (داده ساختگی)",
      description:
        "دستگاه تست برای ارزیابی رابط کاربری — داده‌های این دستگاه ساختگی و صرفاً آزمایشی است.",
      status: "active",
      isTest: true,
    },
    update: {},
  });

  const existing = await db.weatherReading.count({
    where: { deviceId: TEST_DEVICE_ID },
  });
  if (existing > 0) {
    console.log(`✓ Test data already present (${existing} readings). Nothing to do.`);
    return;
  }

  console.log(`→ Generating ${DAYS} days of synthetic readings…`);
  const now = Date.now();
  const stepMs = 30 * 60_000;
  const count = (DAYS * 24 * 3600_000) / stepMs;
  let last = new Date(0);
  const rows: {
    deviceId: string;
    temperature: number;
    humidity: number;
    pressure: number;
    measuredAt: Date;
    receivedAt: Date;
    source: string;
  }[] = [];
  for (let i = count; i >= 0; i -= 1) {
    const t = new Date(now - i * stepMs);
    last = t;
    rows.push({
      deviceId: device.deviceId,
      ...syntheticReading(t, i),
      measuredAt: t,
      receivedAt: t,
      source: "device",
    });
  }
  // Chunked createMany (SQLite parameter limit: 999 -> max ~90 rows).
  // skipDuplicates is NOT supported on SQLite; the pre-check above
  // guarantees the rows are inserted at most once.
  for (let i = 0; i < rows.length; i += 50) {
    await db.weatherReading.createMany({
      data: rows.slice(i, i + 50),
    });
  }
  await db.device.update({
    where: { deviceId: TEST_DEVICE_ID },
    data: { lastReadingAt: last, lastSeenAt: new Date() },
  });

  // Point the site at the test device so the demo is visible.
  await db.siteSetting.upsert({
    where: { key: "stationDeviceId" },
    create: { key: "stationDeviceId", value: TEST_DEVICE_ID },
    update: { value: TEST_DEVICE_ID },
  });

  console.log(`✓ Inserted ${rows.length} synthetic readings for ${TEST_DEVICE_ID}.`);
  console.log("  توجه: داده‌ها کاملاً آزمایشی هستند و روی سایت با برچسب «داده آزمایشی» مشخص می‌شوند.");
  console.log("  برای حذف: bun scripts/purge-test-data.ts");
}

main()
  .catch((e) => {
    console.error("Test seed failed:", e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
