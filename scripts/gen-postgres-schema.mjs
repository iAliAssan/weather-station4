#!/usr/bin/env node
/**
 * Generates prisma/schema.postgres.prisma from prisma/schema.prisma.
 *
 * The sandbox/development database is SQLite, while production
 * (Supabase / any PostgreSQL) uses the generated PostgreSQL schema.
 * The models are identical — only the datasource provider differs.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const src = join(__dirname, "..", "prisma", "schema.prisma");
const dst = join(__dirname, "..", "prisma", "schema.postgres.prisma");

let schema = readFileSync(src, "utf8");
// Cloudflare Workers: enable driver adapters and keep the DEFAULT output
// location (node_modules/.prisma/client). The generated client ships
// "workerd" export/import conditions that route to the WASM engine
// (no Rust query-engine binaries, no node:fs) — OpenNext + wrangler rely
// on exactly this layout, so a custom output directory must NOT be set.
schema = schema.replace(
  `generator client {
  provider = "prisma-client-js"
}`,
  `generator client {
  provider = "prisma-client-js"
  previewFeatures = ["driverAdapters"]
}`
);
schema = schema.replace(
  `datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}`,
  `datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}`
);
schema = schema.replace(
  "This schema is provider-portable:",
  "AUTO-GENERATED from schema.prisma (scripts/gen-postgres-schema.mjs).\n// PostgreSQL variant used in production (Supabase). Do not edit directly.\n// Regenerate with: node scripts/gen-postgres-schema.mjs\n// This schema is provider-portable:"
);
writeFileSync(dst, schema);
console.log("✓ prisma/schema.postgres.prisma generated");
