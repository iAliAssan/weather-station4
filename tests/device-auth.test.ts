import { beforeAll, describe, expect, test } from "bun:test";
import {
  canonicalString,
  computeDeviceSignature,
  verifySignature,
  checkTimestamp,
  isValidNonce,
  bodySha256Hex,
} from "@/lib/api/device-auth";
import { encryptSecret, decryptSecret, generateDeviceSecret } from "@/lib/crypto";

const SECRET = "test-secret-0123456789abcdef";

describe("device HMAC authentication", () => {
  const body = JSON.stringify({
    temperature: 24.5,
    humidity: 42.8,
    pressure: 1013.2,
    device_id: "mahdiabad-station-01",
  });
  const ts = Math.floor(Date.now() / 1000);
  const nonce = "aabbccdd11223344";
  let bodyHash: string;

  beforeAll(async () => {
    bodyHash = await bodySha256Hex(body);
  });

  test("canonical string format", () => {
    expect(canonicalString("dev", 123, "n", "h")).toBe("dev\n123\nn\nh");
  });

  test("valid signature verifies", async () => {
    const sig = await computeDeviceSignature(SECRET, "mahdiabad-station-01", ts, nonce, bodyHash);
    expect(
      await verifySignature(
        { deviceId: "mahdiabad-station-01", timestamp: ts, nonce, bodySha256: bodyHash, signature: sig },
        SECRET
      )
    ).toBe(true);
  });

  test("tampered body fails verification", async () => {
    const sig = await computeDeviceSignature(SECRET, "mahdiabad-station-01", ts, nonce, bodyHash);
    expect(
      await verifySignature(
        { deviceId: "mahdiabad-station-01", timestamp: ts, nonce, bodySha256: await bodySha256Hex("{}"), signature: sig },
        SECRET
      )
    ).toBe(false);
  });

  test("wrong secret fails", async () => {
    const sig = await computeDeviceSignature(SECRET, "mahdiabad-station-01", ts, nonce, bodyHash);
    expect(
      await verifySignature(
        { deviceId: "mahdiabad-station-01", timestamp: ts, nonce, bodySha256: bodyHash, signature: sig },
        "other-secret"
      )
    ).toBe(false);
  });

  test("timestamp within tolerance passes", () => {
    expect(checkTimestamp(Math.floor(Date.now() / 1000) - 500).valid).toBe(true);
    expect(checkTimestamp(Math.floor(Date.now() / 1000) + 500).valid).toBe(true);
  });

  test("timestamp outside tolerance fails", () => {
    expect(checkTimestamp(Math.floor(Date.now() / 1000) - 4000).valid).toBe(false);
  });

  test("nonce validation", () => {
    expect(isValidNonce("aabbccdd11223344")).toBe(true);
    expect(isValidNonce("short")).toBe(false);
    expect(isValidNonce("xyz-not-hex-123")).toBe(false);
    expect(isValidNonce("a".repeat(65))).toBe(false);
  });
});

describe("secret encryption at rest", () => {
  process.env.ENCRYPTION_KEY = "test-encryption-key-0123456789abcdef";

  test("round-trip encrypt/decrypt", async () => {
    const secret = generateDeviceSecret();
    const enc = await encryptSecret(secret);
    expect(enc).not.toContain(secret);
    expect(await decryptSecret(enc)).toBe(secret);
  });

  test("corrupted payload returns null", async () => {
    const enc = await encryptSecret(SECRET);
    expect(await decryptSecret(enc.slice(0, -4) + "AAAA")).toBeNull();
  });
});
