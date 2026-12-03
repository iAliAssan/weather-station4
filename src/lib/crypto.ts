/**
 * Cryptographic helpers: random tokens, hashing, HMAC, AES-256-GCM,
 * constant-time comparison and salted IP hashing.
 *
 * Runtime portability: implemented on the Web Crypto API so the exact
 * same code runs on Node.js (next dev / scripts) and on Cloudflare
 * Workers (workerd). Node's `node:crypto` is NOT used because workerd's
 * Node.js compatibility layer does not implement `createCipheriv`
 * (AES-GCM ciphers).
 *
 * Output formats are byte-for-byte compatible with the previous
 * node:crypto implementation:
 *   - AES-256-GCM payload layout: base64(iv[12] | tag[16] | ciphertext)
 *   - key material: SHA-256(ENCRYPTION_KEY string) as raw AES-256 key
 * so previously encrypted values (device HMAC secrets) stay readable.
 */
import { getIpSalt } from "@/lib/env";

const te = new TextEncoder();
const td = new TextDecoder();

function subtle(): SubtleCrypto {
  // Available on both runtimes as `crypto.subtle` (Node >= 19, workerd).
  return crypto.subtle;
}

function toHex(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let out = "";
  for (const b of bytes) out += b.toString(16).padStart(2, "0");
  return out;
}

function randomBytes(bytes: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(bytes);
  crypto.getRandomValues(out);
  return out;
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  // btoa is available in workerd and Node (>=16 as global in 18+).
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function toBase64(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function fromBase64(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Cryptographically secure random token (url-safe base64). */
export function randomToken(bytes = 32): string {
  return toBase64Url(randomBytes(bytes));
}

/** SHA-256 hex digest (Web Crypto — async on all runtimes). */
export async function sha256(input: string): Promise<string> {
  const digest = await subtle().digest("SHA-256", te.encode(input));
  return toHex(digest);
}

/** Constant-time string comparison (length check first, as before). */
export function safeEqual(a: string, b: string): boolean {
  const ab = te.encode(a);
  const bb = te.encode(b);
  if (ab.length !== bb.length) return false;
  // Constant-time XOR over equal-length buffers.
  let diff = 0;
  for (let i = 0; i < ab.length; i++) diff |= ab[i] ^ bb[i];
  return diff === 0;
}

/** HMAC-SHA256 hex signature. */
export async function hmacSha256(secret: string, payload: string): Promise<string> {
  const key = await subtle().importKey(
    "raw",
    te.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await subtle().sign("HMAC", key, te.encode(payload));
  return toHex(sig);
}

/** Salted one-way hash of an IP address (privacy-preserving logging). */
export async function hashIp(ip: string): Promise<string> {
  return (await hmacSha256(getIpSalt(), ip)).slice(0, 32);
}

/** Cached AES-256 CryptoKey derived from ENCRYPTION_KEY (SHA-256 of the raw string). */
let cachedKey: CryptoKey | null = null;

async function getAesKey(): Promise<CryptoKey> {
  if (cachedKey) return cachedKey;
  const raw = process.env.ENCRYPTION_KEY;
  if (!raw || raw.length < 32) {
    throw new Error(
      "ENCRYPTION_KEY must be set to a random string of at least 32 characters (see .env.example / .dev.vars.example)."
    );
  }
  // Same derivation as before: SHA-256(ENCRYPTION_KEY) → 32-byte AES key.
  const keyBytes = await subtle().digest("SHA-256", te.encode(raw));
  cachedKey = await subtle().importKey("raw", keyBytes, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
  return cachedKey;
}

/**
 * AES-256-GCM encryption of a short secret (e.g. device HMAC secrets)
 * at rest. Output format: base64(iv[12] | tag[16] | ciphertext) —
 * identical layout to the previous node:crypto implementation.
 */
export async function encryptSecret(plaintext: string): Promise<string> {
  const key = await getAesKey();
  const iv = randomBytes(12);
  // WebCrypto returns ciphertext || tag (tag appended at the end).
  const sealed = new Uint8Array(
    await subtle().encrypt({ name: "AES-GCM", iv, tagLength: 128 }, key, te.encode(plaintext))
  );
  const ct = sealed.subarray(0, sealed.length - 16);
  const tag = sealed.subarray(sealed.length - 16);
  const out = new Uint8Array(12 + 16 + ct.length);
  out.set(iv, 0);
  out.set(tag, 12);
  out.set(ct, 28);
  return toBase64(out);
}

/** AES-256-GCM decryption; returns null when the payload is invalid. */
export async function decryptSecret(payload: string): Promise<string | null> {
  try {
    const key = await getAesKey();
    const raw = fromBase64(payload);
    if (raw.length < 12 + 16 + 1) return null;
    // slice() (not subarray()) keeps Uint8Array<ArrayBuffer> typing for
    // WebCrypto's BufferSource.
    const iv = raw.slice(0, 12);
    const tag = raw.slice(12, 28);
    const ct = raw.slice(28);
    // WebCrypto expects ciphertext || tag.
    const data = new Uint8Array(ct.length + tag.length);
    data.set(ct, 0);
    data.set(tag, ct.length);
    const plain = await subtle().decrypt({ name: "AES-GCM", iv, tagLength: 128 }, key, data);
    return td.decode(plain);
  } catch {
    return null;
  }
}

/**
 * Generate a device HMAC secret: 32 random bytes, url-safe base64.
 */
export function generateDeviceSecret(): string {
  return randomToken(32);
}

// WebCrypto typings for older TS lib targets.
declare const btoa: (s: string) => string;
declare const atob: (s: string) => string;
