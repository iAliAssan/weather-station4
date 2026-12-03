/**
 * Environment variable access with validation.
 * Secrets are ONLY read from environment variables — never from code.
 * Works in both Node.js (process.env from .env) and Cloudflare Workers
 * (OpenNext maps vars/secrets into process.env).
 */

function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v || v.trim() === "") {
    throw new Error(
      `Missing required environment variable: ${name}. Copy .env.example to .env (or .dev.vars.example to .dev.vars) and fill it in.`
    );
  }
  return v;
}

/**
 * Whether the AES key is configured (length check only — actual key
 * derivation lives in src/lib/crypto.ts on Web Crypto).
 */
export function hasEncryptionKey(): boolean {
  const raw = process.env.ENCRYPTION_KEY;
  return Boolean(raw && raw.length >= 32);
}

/**
 * Secret used to derive the IP hashing salt. Falls back to the encryption
 * key material so that no additional secret is strictly required, while
 * still avoiding storage of raw IP addresses.
 */
export function getIpSalt(): string {
  return process.env.IP_HASH_SALT ?? process.env.ENCRYPTION_KEY ?? "mws-dev-ip-salt";
}

/** Random secret used for the first-run setup flow. */
export function getSetupSecret(): string {
  // Optional in development; required in production for /admin/setup.
  return process.env.SETUP_SECRET_KEY ?? "";
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/**
 * True only while `next build` prerenders pages (static generation), i.e.
 * NEXT_PHASE === "phase-production-build". DATABASE_URL/secrets are usually
 * absent on CI/build machines (Cloudflare Workers Builds), so database
 * access must be avoided in this phase: every route of this app is
 * force-dynamic and serves at runtime, where the Worker resolves the
 * connection through the HYPERDRIVE binding (or the DATABASE_URL secret).
 * See docs/DEPLOYMENT.md (§ Cloudflare Workers — build-time behavior).
 */
export function isStaticBuildPhase(): boolean {
  return process.env.NEXT_PHASE === "phase-production-build";
}

export { requireEnv };
