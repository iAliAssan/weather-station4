/**
 * Device authentication for POST /api/v1/device/readings.
 *
 * The Raspberry Pi Pico signs every request with HMAC-SHA256:
 *   signature = HMAC_SHA256(deviceSecret, canonicalString)
 *   canonicalString = deviceId + "\n" + timestamp + "\n" + nonce + "\n" + sha256hex(body)
 *
 * Headers:
 *   X-Device-Id   — device identifier
 *   X-Timestamp   — unix seconds, ±10 min tolerance
 *   X-Nonce       — random hex string, single-use (replay protection)
 *   X-Signature   — hex HMAC-SHA256 signature
 *
 * IMPORTANT: HMAC provides authenticity and integrity, NOT
 * confidentiality. The shared secret is never transmitted. Over plain
 * HTTP this still prevents forgery and replay of station data (public,
 * non-sensitive data), but TLS must be enabled as soon as the module
 * supports it. See docs/SECURITY.md and docs/DEVICE-INTEGRATION.md.
 */
import { hmacSha256, safeEqual, sha256 } from "@/lib/crypto";
import { DEVICE_AUTH_TIMESTAMP_TOLERANCE_SEC } from "@/lib/constants";

export interface DeviceAuthInput {
  deviceId: string;
  timestamp: number; // unix seconds
  nonce: string;
  bodySha256: string; // hex sha256 of the raw request body
  signature: string; // hex HMAC
}

export interface DeviceAuthHeaders {
  deviceId: string | null;
  timestamp: number | null;
  nonce: string | null;
  signature: string | null;
}

export function parseDeviceAuthHeaders(req: Request): DeviceAuthHeaders {
  const raw = {
    deviceId: req.headers.get("x-device-id"),
    timestamp: req.headers.get("x-timestamp"),
    nonce: req.headers.get("x-nonce"),
    signature: req.headers.get("x-signature"),
  };
  return {
    deviceId: raw.deviceId ? raw.deviceId.trim() : null,
    timestamp: raw.timestamp ? Number(raw.timestamp.trim()) : null,
    nonce: raw.nonce ? raw.nonce.trim() : null,
    signature: raw.signature ? raw.signature.trim().toLowerCase() : null,
  };
}

export function canonicalString(
  deviceId: string,
  timestamp: number,
  nonce: string,
  bodySha256: string
): string {
  return `${deviceId}\n${timestamp}\n${nonce}\n${bodySha256}`;
}

export async function bodySha256Hex(body: string): Promise<string> {
  return sha256(body);
}

export async function computeDeviceSignature(
  secret: string,
  deviceId: string,
  timestamp: number,
  nonce: string,
  bodySha256: string
): Promise<string> {
  return hmacSha256(secret, canonicalString(deviceId, timestamp, nonce, bodySha256));
}

export interface TimestampCheck {
  valid: boolean;
  skewSec: number;
}

export function checkTimestamp(timestamp: number, nowSec = Math.floor(Date.now() / 1000)): TimestampCheck {
  const skew = nowSec - timestamp;
  return {
    valid: Math.abs(skew) <= DEVICE_AUTH_TIMESTAMP_TOLERANCE_SEC,
    skewSec: skew,
  };
}

export async function verifySignature(input: DeviceAuthInput, secret: string): Promise<boolean> {
  const expected = await computeDeviceSignature(
    secret,
    input.deviceId,
    input.timestamp,
    input.nonce,
    input.bodySha256
  );
  return safeEqual(expected, input.signature);
}

/** Nonce format validation: 8..64 hex chars. */
export function isValidNonce(nonce: string): boolean {
  return /^[0-9a-f]{8,64}$/i.test(nonce);
}
