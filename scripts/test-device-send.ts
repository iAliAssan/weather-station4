/**
 * Device HMAC signing test client.
 * Simulates exactly what the Raspberry Pi Pico does:
 *   1. Build the JSON payload
 *   2. Compute sha256(body) + timestamp + nonce
 *   3. Sign with HMAC-SHA256(deviceSecret, canonicalString)
 *   4. POST with X-Device-Id / X-Timestamp / X-Nonce / X-Signature
 *
 * Usage: bun scripts/test-device-send.ts
 */
import { createHash, createHmac, randomBytes } from "node:crypto";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const DEVICE_ID = process.env.DEVICE_ID ?? "mahdiabad-station-01";
const SECRET = process.env.DEVICE_SECRET ?? "";

if (!SECRET) {
  console.error("DEVICE_SECRET env is required");
  process.exit(1);
}

function send(reading: object, opts: { replay?: boolean; badSig?: boolean } = {}) {
  const body = JSON.stringify(reading);
  const timestamp = Math.floor(Date.now() / 1000);
  const nonce = randomBytes(12).toString("hex");
  const bodyHash = createHash("sha256").update(body, "utf8").digest("hex");
  const canonical = `${DEVICE_ID}\n${timestamp}\n${nonce}\n${bodyHash}`;
  const signature = opts.badSig
    ? "0".repeat(64)
    : createHmac("sha256", SECRET).update(canonical, "utf8").digest("hex");

  const payload = {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-device-id": DEVICE_ID,
      "x-timestamp": String(timestamp),
      "x-nonce": nonce,
      "x-signature": signature,
    },
    body,
  };
  return fetch(`${BASE}/api/v1/device/readings`, payload)
    .then(async (r) => ({ status: r.status, body: await r.json() }))
    .catch((e) => ({ status: 0, body: { error: e.message } }));
}

async function main() {
  const now = new Date();

  console.log("1) Valid signed reading:");
  console.log(
    await send({
      temperature: 24.6,
      humidity: 41.2,
      pressure: 1012.8,
      device_id: DEVICE_ID,
      timestamp: now.toISOString(),
    })
  );

  console.log("\n2) Same payload again (duplicate — must be ignored):");
  console.log(
    await send({
      temperature: 24.6,
      humidity: 41.2,
      pressure: 1012.8,
      device_id: DEVICE_ID,
      timestamp: now.toISOString(),
    })
  );

  console.log("\n3) Invalid signature (must be 401):");
  console.log(
    await send(
      {
        temperature: 25,
        humidity: 40,
        pressure: 1010,
        device_id: DEVICE_ID,
      },
      { badSig: true }
    )
  );

  console.log("\n4) Out-of-range values (must be 422):");
  console.log(
    await send({
      temperature: 99,
      humidity: 40,
      pressure: 1010,
      device_id: DEVICE_ID,
      timestamp: new Date().toISOString(),
    })
  );

  console.log("\n5) No auth headers (must be 401):");
  const res = await fetch(`${BASE}/api/v1/device/readings`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ temperature: 20, device_id: DEVICE_ID }),
  });
  console.log({ status: res.status, body: await res.json() });
}

main();
