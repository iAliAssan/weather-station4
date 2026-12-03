/**
 * Prisma client initialization — dual-runtime:
 *
 * 1) Cloudflare Workers (workerd — production + `wrangler dev` preview):
 *    Prisma is kept external to the Next bundle (serverExternalPackages
 *    in next.config.ts) and resolves, through the generated client's
 *    "workerd" package conditions, to the WASM engine — no Rust
 *    query-engine binaries and no node:fs inside the Worker. It runs on
 *    the @prisma/adapter-pg driver adapter with the connection string
 *    from the HYPERDRIVE binding (pooled Postgres access, free tier)
 *    or, when Hyperdrive is not bound, from the DATABASE_URL secret.
 *
 *    A NEW client is created per request (cached on the per-request
 *    Cloudflare context object). Reusing one client/connection across
 *    requests is not allowed on Workers — it makes subsequent requests
 *    fail; `maxUses: 1` retires connections after each use (see the
 *    OpenNext "Database & ORM" how-to).
 *
 * 2) Node.js (`next dev`, scripts, tests): the classic client with the
 *    Rust engine is generated from `prisma/schema.prisma` (SQLite) —
 *    the existing local workflow is unchanged (one global instance).
 *
 * The two generated clients occupy the same import path
 * (`node_modules/.prisma/client`), so the environment that generates
 * last determines which one runs; each build step generates the right
 * one explicitly (see package.json scripts: `dev`/`build` generate the
 * SQLite client, `cf:build` generates the PostgreSQL client).
 *
 * `db` is a lazy proxy so every existing call site (db.model.findMany…)
 * keeps working unchanged; the client is constructed at first use,
 * inside a request where the Cloudflare context is available.
 */
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { isStaticBuildPhase } from "@/lib/env";

interface CloudflareEnvLike {
  HYPERDRIVE?: { connectionString: string };
  DATABASE_URL?: string;
}

/**
 * Per-request store: on the Worker, the Cloudflare context object (an
 * AsyncLocalStorage store created by OpenNext's worker entry) lives
 * exactly as long as one request — caching the Prisma client on it
 * yields one client per request.
 */
type WorkerStore = {
  env?: CloudflareEnvLike;
  __mwsPrisma?: PrismaClient;
};

function tryGetWorkerStore(): WorkerStore | null {
  try {
    // Throws outside a Workers request context (i.e. in plain Node).
    return getCloudflareContext() as unknown as WorkerStore;
  } catch {
    return null;
  }
}

function createWorkerClient(env: CloudflareEnvLike): PrismaClient {
  const connectionString = env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "Database is not configured on the Worker: bind a HYPERDRIVE binding (recommended) or set the DATABASE_URL secret. See docs/DEPLOYMENT.md."
    );
  }
  // maxUses: 1 — a Postgres connection must not be reused across
  // requests on Workers (causes hangs/failures); Hyperdrive pools
  // connections on the Cloudflare side anyway.
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString, maxUses: 1 }),
    log: ["error"],
  } as ConstructorParameters<typeof PrismaClient>[0]) as PrismaClient;
}

function getClient(): PrismaClient {
  const store = tryGetWorkerStore();
  if (store) {
    // --- Cloudflare Workers: engine-less client + pg driver adapter,
    //     one instance per request. ---
    if (!store.__mwsPrisma) {
      store.__mwsPrisma = createWorkerClient(store.env ?? {});
    }
    return store.__mwsPrisma;
  }

  // --- `next build` static generation (no Workers request context,
  //     no DATABASE_URL on CI/build machines): fail fast with a clear
  //     error instead of letting Prisma throw its generic
  //     "Environment variable not found: DATABASE_URL". Callers that
  //     legitimately render at build time (root layout / 404) catch this
  //     and fall back to defaults; everything else is force-dynamic and
  //     only ever runs at runtime. ---
  if (isStaticBuildPhase()) {
    throw new Error(
      "Database is not available during static generation (build phase): " +
        "this app serves all routes at runtime. On the Cloudflare Worker the " +
        "connection comes from the HYPERDRIVE binding (or the DATABASE_URL " +
        "secret) — see docs/DEPLOYMENT.md."
    );
  }

  // --- Node.js: classic client (SQLite dev DB), one global instance. ---
  const g = globalThis as typeof globalThis & { __mwsPrismaNode?: PrismaClient };
  if (!g.__mwsPrismaNode) {
    g.__mwsPrismaNode = new PrismaClient({
      log:
        process.env.NODE_ENV === "development"
          ? ["warn", "error"]
          : ["error"],
    });
  }
  return g.__mwsPrismaNode;
}

/**
 * Lazy proxy: defers client construction to the first property access
 * (which happens inside a request handler, where the Cloudflare
 * context exists). This preserves the synchronous `db.model.…` API.
 */
export const db: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getClient();
    const value = Reflect.get(client, prop);
    return typeof value === "function" ? value.bind(client) : value;
  },
});

if (process.env.NODE_ENV !== "production") {
  // Keep a dev reference so hot-reload in `next dev` reuses the client.
  const g = globalThis as typeof globalThis & { prisma?: unknown };
  g.prisma = db;
}
