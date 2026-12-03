import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Node standalone output: used by BOTH deployment paths —
  //   a) VPS/self-host: `bun run build` → .next/standalone
  //   b) Cloudflare Workers: `bun run cf:build` (OpenNext wraps the
  //      same Next build output into .open-next/worker.js)
  output: "standalone",
  // Prisma must stay external to the Next server bundle so that, on the
  // Cloudflare build, OpenNext/wrangler can resolve the generated
  // client's "workerd" conditions (WASM engine — no Rust binaries).
  // See https://opennext.js.org/cloudflare/howtos/db
  serverExternalPackages: ["@prisma/client", ".prisma/client"],
  // Hide the floating Next.js dev-tools button ("N" chip) — it
  // overlapped the mobile bottom navigation on preview deployments.
  devIndicators: false,
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  // Prisma's generated client (node_modules/.prisma/client) is produced at
  // build time by `prisma generate` and required at runtime through
  // @prisma/client's stub entry points. Next's output file tracing cannot
  // statically discover it, so it must be included explicitly — otherwise
  // the standalone server crashes with "Cannot find module
  // '.prisma/client/default'" at boot, even though the build succeeded.
  // For Cloudflare, `cf:build` generates the engine-less client (pure JS,
  // no Rust query-engine binaries) from prisma/schema.postgres.prisma, so
  // this include stays equally valid on both flows.
  outputFileTracingIncludes: {
    "/**": ["./node_modules/.prisma/**/*"],
  },
};

export default nextConfig;
