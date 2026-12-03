/**
 * API key lifecycle: generation, hashing, lookup and verification.
 *
 * Security model:
 *  - Full key format: mws_<43 url-safe chars> (32 bytes of entropy)
 *  - Only SHA-256(key) is stored (keyHash); the full key is shown once.
 *  - keyPrefix (first 12 chars) is stored for lookup and display.
 *  - Verification: lookup by prefix, then constant-time hash compare.
 *
 * Hashing runs on the Web Crypto API (see src/lib/crypto.ts) so the
 * same code works on Node.js and Cloudflare Workers.
 */
import { randomToken, safeEqual, sha256 } from "@/lib/crypto";

export const API_KEY_PREFIX = "mws_";
export const KEY_PREFIX_DISPLAY_LEN = 12; // e.g. "mws_a1b2c3d4"

export interface GeneratedApiKey {
  fullKey: string;
  keyPrefix: string;
  keyHash: string;
}

export async function generateApiKey(): Promise<GeneratedApiKey> {
  const secret = randomToken(32); // 43 url-safe chars
  const fullKey = `${API_KEY_PREFIX}${secret}`;
  return {
    fullKey,
    keyPrefix: fullKey.slice(0, KEY_PREFIX_DISPLAY_LEN),
    keyHash: await sha256(fullKey),
  };
}

export async function hashApiKey(fullKey: string): Promise<string> {
  return sha256(fullKey);
}

/** Extract the key from an Authorization: Bearer header. */
export function extractBearerKey(req: Request): string | null {
  const header = req.headers.get("authorization");
  if (!header) return null;
  const m = header.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : null;
}

/** Extract the key from an X-Api-Key header (alternative). */
export function extractHeaderKey(req: Request): string | null {
  const v = req.headers.get("x-api-key");
  return v ? v.trim() : null;
}

/** Verify a presented key against the stored hash (constant time). */
export async function verifyKeyHash(fullKey: string, keyHash: string): Promise<boolean> {
  return safeEqual(await sha256(fullKey), keyHash);
}
