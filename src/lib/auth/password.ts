/**
 * Password hashing — Cloudflare Workers compatible.
 *
 * New hashes: PBKDF2-SHA256 via the Web Crypto API (`crypto.subtle`).
 * Workers forbids `WebAssembly.compile()` at runtime ("Wasm code
 * generation disallowed by embedder"), so hash-wasm (runtime-compiled
 * WASM) and the native @node-rs/argon2 addon cannot run there; the
 * KDF therefore moved to native WebCrypto. Same code runs on Node.
 *
 * Legacy hashes: admins created before the migration carry Argon2id
 * PHC strings (`$argon2id$v=19$m=19456,t=2,p=1$…`). They are still
 * verified with the pure-JavaScript Argon2 from @noble/hashes (no
 * WASM, no native addon) and transparently upgraded to PBKDF2 on the
 * next successful login (see src/app/api/admin/auth/login/route.ts),
 * so no administrator loses access due to the migration.
 *
 * CPU-time note: a KDF is deliberately expensive. On the Workers FREE
 * plan (10 ms CPU/invocation) an admin login may exceed the CPU
 * budget; the Workers Paid plan ($5/mo) removes that limit. Admin
 * logins are rare and protected by a per-account lock after 5 failed
 * attempts, which keeps online brute-force impractical either way.
 */
import { argon2idAsync } from "@noble/hashes/argon2.js";
import { safeEqual } from "@/lib/crypto";

// --- PBKDF2 (new hashes) ---------------------------------------------

const PBKDF2_ITERATIONS = 600_000; // OWASP PBKDF2-HMAC-SHA256 guidance
const PBKDF2_SALT_BYTES = 16;
const PBKDF2_KEY_BYTES = 32;
const PBKDF2_PREFIX = "pbkdf2$sha256";

function toB64(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function fromB64(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Base64 decode tolerating missing padding (PHC strings are unpadded). */
function fromB64Loose(s: string): Uint8Array<ArrayBuffer> {
  return fromB64(s + "=".repeat((4 - (s.length % 4)) % 4));
}

function randomBytes(n: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(n);
  crypto.getRandomValues(out);
  return out;
}

async function pbkdf2Derive(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    key,
    PBKDF2_KEY_BYTES * 8
  );
  return new Uint8Array(bits);
}

/** Hash a password → `pbkdf2$sha256$<iters>$<salt-b64>$<hash-b64>`. */
export async function hashPassword(plain: string): Promise<string> {
  const salt = randomBytes(PBKDF2_SALT_BYTES);
  const hash = await pbkdf2Derive(plain, salt, PBKDF2_ITERATIONS);
  return `${PBKDF2_PREFIX}$${PBKDF2_ITERATIONS}$${toB64(salt)}$${toB64(hash)}`;
}

async function verifyPbkdf2(
  parts: string[],
  plain: string
): Promise<boolean> {
  const iterations = Number(parts[2]);
  const saltB64 = parts[3];
  const hashB64 = parts[4];
  if (!Number.isFinite(iterations) || iterations < 100_000) return false;
  if (!saltB64 || !hashB64) return false;
  try {
    const derived = toB64(
      await pbkdf2Derive(plain, fromB64(saltB64), iterations)
    );
    return safeEqual(derived, hashB64);
  } catch {
    return false;
  }
}

// --- Argon2 PHC (legacy hashes, verification only) --------------------

// $argon2id$v=19$m=19456,t=2,p=1$<salt-b64>$<hash-b64>
// (b64 segments may appear padded or unpadded — both are tolerated)
const PHC_RE =
  /^\$argon2(id|i|d)\$v=(\d+)\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/=]+)\$([A-Za-z0-9+/=]+)$/;

async function verifyArgon2Phc(
  hashValue: string,
  plain: string
): Promise<boolean> {
  const m = PHC_RE.exec(hashValue);
  if (!m) return false;
  const [, variant, , mem, time, parallel, saltB64, outB64] = m;
  if (variant !== "id") return false; // app only ever produced argon2id
  try {
    const salt = fromB64Loose(saltB64);
    const expected = fromB64Loose(outB64);
    const derived = await argon2idAsync(plain, salt, {
      t: Number(time),
      m: Number(mem),
      p: Number(parallel),
      dkLen: expected.length,
    });
    // constant-time comparison of the base64 renderings
    return safeEqual(toB64(derived), toB64(expected));
  } catch {
    return false;
  }
}

// --- Public API --------------------------------------------------------

export async function verifyPassword(
  hashValue: string,
  plain: string
): Promise<boolean> {
  if (hashValue.startsWith(PBKDF2_PREFIX)) {
    return verifyPbkdf2(hashValue.split("$"), plain);
  }
  if (hashValue.startsWith("$argon2")) {
    return verifyArgon2Phc(hashValue, plain);
  }
  return false;
}

/**
 * Whether this hash predates the Workers migration ($argon2id…). The
 * login flow upgrades such hashes to PBKDF2 after a successful login.
 */
export function isLegacyPasswordHash(hashValue: string): boolean {
  return hashValue.startsWith("$argon2");
}

/** Minimum password policy for admin accounts. */
export function validatePasswordStrength(pw: string): string | null {
  if (pw.length < 10) return "رمز عبور باید حداقل ۱۰ نویسه باشد.";
  if (!/[a-zA-Z]/.test(pw)) return "رمز عبور باید حداقل یک حرف انگلیسی داشته باشد.";
  if (!/[0-9]/.test(pw)) return "رمز عبور باید حداقل یک رقم داشته باشد.";
  if (/^(?:password|12345|qwerty|admin)/i.test(pw))
    return "رمز عبور خیلی رایج و قابل حدس است.";
  return null;
}
