/**
 * Smoke test: Prisma client + PrismaPg driver adapter on Node — the
 * same driver-adapter path the Cloudflare Worker uses (on workerd the
 * same generated client runs on its WASM engine via the "workerd"
 * package conditions; here it runs on Node with the classic engine).
 */
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://postgres@127.0.0.1:55432/mahdiabad";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: DATABASE_URL }),
});

const device = await prisma.device.create({
  data: {
    deviceId: "smoke-test-device",
    name: "Smoke Test",
    status: "active",
    isTest: true,
  },
});

const reading = await prisma.weatherReading.create({
  data: {
    deviceId: device.deviceId,
    temperature: 27.5,
    humidity: 61,
    pressure: 1013.2,
    measuredAt: new Date(),
  },
});

const rows = await prisma.weatherReading.findMany({
  where: { deviceId: device.deviceId },
  orderBy: { measuredAt: "asc" },
});

console.log("created device:", device.deviceId);
console.log("reading round-trip:", JSON.stringify(rows[0]));

// aggregate (query compiler paths)
const agg = await prisma.weatherReading.aggregate({
  where: { deviceId: device.deviceId },
  _count: { _all: true },
  _avg: { temperature: true },
});
console.log("aggregate:", JSON.stringify(agg));

// transaction (used by key-auth usage logging)
await prisma.$transaction([
  prisma.weatherReading.update({
    where: { id: reading.id },
    data: { temperature: 27.6 },
  }),
]);

const rel = await prisma.weatherReading.findFirst({
  where: { id: reading.id },
  include: { device: true },
});
console.log("include relation:", rel?.device?.name);

// cleanup
await prisma.weatherReading.deleteMany({ where: { deviceId: device.deviceId } });
await prisma.device.delete({ where: { deviceId: device.deviceId } });
console.log("cleanup done");
await prisma.$disconnect();
console.log("SMOKE OK");
