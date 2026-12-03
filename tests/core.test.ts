import { describe, expect, test } from "bun:test";
import {
  generateApiKey,
  hashApiKey,
  verifyKeyHash,
  extractBearerKey,
  API_KEY_PREFIX,
} from "@/lib/api/api-key";
import { rateLimit, resetRateLimits } from "@/lib/api/rate-limit";
import { toPersianDigits, toLatinDigits, faNumber, faRelativeTime, windDirectionFa } from "@/lib/i18n/format";
import { deviceReadingSchema } from "@/lib/validation/schemas";

describe("API key lifecycle", () => {
  test("generated key has expected shape", async () => {
    const k = await generateApiKey();
    expect(k.fullKey.startsWith(API_KEY_PREFIX)).toBe(true);
    expect(k.fullKey.length).toBeGreaterThan(40);
    expect(k.keyPrefix).toBe(k.fullKey.slice(0, 12));
    expect(k.keyHash).toHaveLength(64); // sha256 hex
  });

  test("hash is deterministic and verifiable", async () => {
    const k = await generateApiKey();
    expect(await hashApiKey(k.fullKey)).toBe(k.keyHash);
    expect(await verifyKeyHash(k.fullKey, k.keyHash)).toBe(true);
    expect(await verifyKeyHash(k.fullKey + "x", k.keyHash)).toBe(false);
  });

  test("bearer extraction", () => {
    const req = new Request("https://x.example/api", {
      headers: { authorization: "Bearer mws_abc123" },
    });
    expect(extractBearerKey(req)).toBe("mws_abc123");
    const req2 = new Request("https://x.example/api");
    expect(extractBearerKey(req2)).toBeNull();
  });
});

describe("rate limiter", () => {
  test("allows up to limit then blocks", () => {
    resetRateLimits();
    const key = "unit-test-key";
    for (let i = 0; i < 3; i += 1) {
      expect(rateLimit(key, 3, 60_000).allowed).toBe(true);
    }
    const blocked = rateLimit(key, 3, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
  });

  test("dryRun does not consume", () => {
    resetRateLimits();
    const key = "dry-key";
    expect(rateLimit(key, 1, 60_000, true).allowed).toBe(true);
    expect(rateLimit(key, 1, 60_000, true).allowed).toBe(true); // still allowed
  });
});

describe("Persian formatting", () => {
  test("digit conversion", () => {
    expect(toPersianDigits("1405/09/10")).toBe("۱۴۰۵/۰۹/۱۰");
    expect(toPersianDigits(42)).toBe("۴۲");
    expect(toLatinDigits("۱۴۰۵")).toBe("1405");
  });

  test("faNumber", () => {
    expect(faNumber(24.56, 1)).toBe("۲۴٫۶");
    expect(faNumber(17, 1)).toBe("۱۷");
    expect(faNumber(null)).toBe("—");
  });

  test("relative time", () => {
    const now = new Date();
    expect(faRelativeTime(new Date(now.getTime() - 5 * 60_000), now)).toContain("۵ دقیقه پیش");
    expect(faRelativeTime(new Date(now.getTime() - 3 * 3600_000), now)).toContain("۳ ساعت پیش");
  });

  test("wind direction", () => {
    expect(windDirectionFa(0)).toBe("شمالی");
    expect(windDirectionFa(90)).toBe("شرقی");
    expect(windDirectionFa(45)).toBe("شمال‌شرقی");
    expect(windDirectionFa(null)).toBe("—");
  });
});

describe("device reading validation", () => {
  test("accepts a valid reading", () => {
    const r = deviceReadingSchema.safeParse({
      temperature: 24.5,
      humidity: 42.8,
      pressure: 1013.2,
      device_id: "mahdiabad-station-01",
      timestamp: "2026-12-01T20:30:00Z",
    });
    expect(r.success).toBe(true);
  });

  test("rejects out-of-range temperature", () => {
    const r = deviceReadingSchema.safeParse({
      temperature: 120,
      humidity: 42,
      pressure: 1013,
      device_id: "dev-1",
    });
    expect(r.success).toBe(false);
  });

  test("rejects out-of-range humidity", () => {
    const r = deviceReadingSchema.safeParse({
      temperature: 20,
      humidity: 150,
      pressure: 1013,
      device_id: "dev-1",
    });
    expect(r.success).toBe(false);
  });

  test("rejects unrealistic pressure", () => {
    const r = deviceReadingSchema.safeParse({
      temperature: 20,
      humidity: 50,
      pressure: 2000,
      device_id: "dev-1",
    });
    expect(r.success).toBe(false);
  });

  test("rejects invalid device id", () => {
    const r = deviceReadingSchema.safeParse({
      temperature: 20,
      device_id: "دستگاه با فاصله!",
    });
    expect(r.success).toBe(false);
  });

  test("accepts nullable sensor values (sensor failure)", () => {
    const r = deviceReadingSchema.safeParse({
      temperature: null,
      humidity: 40,
      pressure: null,
      device_id: "dev-1",
    });
    expect(r.success).toBe(true);
  });
});
