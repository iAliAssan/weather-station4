/**
 * One-off: switch the stored accent setting to the new default
 * ("coral" — the Weatherly reference accent). Idempotent.
 *
 * Usage: bunx tsx scripts/set-accent-coral.ts
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  await db.siteSetting.upsert({
    where: { key: "accent" },
    update: { value: "coral" },
    create: { key: "accent", value: "coral" },
  });
  console.log("accent -> coral");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
