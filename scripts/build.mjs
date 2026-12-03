#!/usr/bin/env node
/**
 * Target-aware `prisma generate` wrapper used by the `build` script.
 *
 * OpenNext's build runs the project's own `build` script as its inner
 * Next.js build (`bun run build`), so the same script must generate
 * the RIGHT Prisma client for each target:
 *
 *  - Default (Node / Vercel / VPS standalone): prisma/schema.prisma —
 *    classic client with the Rust engine (SQLite dev DB, or DATABASE_URL
 *    on Node hosts).
 *  - PRISMA_TARGET=workers (Cloudflare Workers via OpenNext):
 *    prisma/schema.postgres.prisma — driver-adapter client whose
 *    "workerd" package conditions route to the WASM engine inside the
 *    Worker (no Rust binaries, no node:fs).
 */
import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";

const workers = process.env.PRISMA_TARGET === "workers";
const schema = workers
  ? "prisma/schema.postgres.prisma"
  : "prisma/schema.prisma";

console.log(
  `> prisma generate --schema ${schema}${workers ? "  (Workers target)" : ""}`
);
const res = spawnSync("bunx", ["prisma", "generate", "--schema", schema], {
  stdio: "inherit",
});
if (res.status) process.exit(res.status ?? 1);

if (workers) {
  // The generator also emits the query-COMPILER wasm (client-engine path,
  // engineType="client"). The Worker only ever runs the WASM ENGINE
  // (workerd → wasm.js → query_engine_bg.wasm); OpenNext's bundler sweeps
  // every wasm it finds in .prisma/client into the worker, so dropping the
  // unreachable compiler wasm saves ~1.9 MB raw (~0.95 MB gzipped) — the
  // difference between fitting the free-tier 3 MB limit and not.
  for (const f of ["query_compiler_bg.js", "query_compiler_bg.wasm"]) {
    try {
      rmSync(`node_modules/.prisma/client/${f}`);
    } catch {}
  }
  console.log("> removed unused query-compiler wasm (Workers target)");
}
