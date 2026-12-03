import { describe, expect, test } from "bun:test";
import {
  toJalali,
  toGregorian,
  jalaliMonthLength,
  isLeapJalaliYear,
  jalaliToUtcDate,
  formatJalaliDate,
  dateToJalaliParts,
} from "@/lib/i18n/jalali";

describe("Jalali conversion", () => {
  test("known date: 2026-12-01 -> 1405-09-10", () => {
    expect(toJalali(2026, 12, 1)).toEqual({ jy: 1405, jm: 9, jd: 10 });
  });

  test("known date: 2025-03-21 (Nowruz) -> 1404-01-01", () => {
    expect(toJalali(2025, 3, 21)).toEqual({ jy: 1404, jm: 1, jd: 1 });
  });

  test("round trip stays stable", () => {
    for (const [gy, gm, gd] of [
      [2024, 1, 1],
      [2026, 6, 15],
      [2026, 12, 31],
      [2020, 2, 29],
    ]) {
      const j = toJalali(gy, gm, gd);
      const g = toGregorian(j.jy, j.jm, j.jd);
      expect(g).toEqual({ gy, gm, gd });
    }
  });

  test("first half of year has 31-day months", () => {
    for (let m = 1; m <= 6; m += 1) {
      expect(jalaliMonthLength(1404, m)).toBe(31);
    }
  });

  test("months 7-11 have 30 days", () => {
    for (let m = 7; m <= 11; m += 1) {
      expect(jalaliMonthLength(1404, m)).toBe(30);
    }
  });

  test("1403 is a leap year (Esfand 30 days), 1404 is not", () => {
    expect(isLeapJalaliYear(1403)).toBe(true);
    expect(jalaliMonthLength(1403, 12)).toBe(30);
    expect(isLeapJalaliYear(1404)).toBe(false);
    expect(jalaliMonthLength(1404, 12)).toBe(29);
  });

  test("jalaliToUtcDate maps to start of day in Tehran", () => {
    const d = jalaliToUtcDate(1405, 9, 10, "Asia/Tehran");
    // Tehran is UTC+3:30 -> 00:00 local = 20:30 previous day UTC
    expect(d.toISOString()).toBe("2026-11-30T20:30:00.000Z");
  });

  test("formatJalaliDate renders Persian digits", () => {
    const d = new Date("2026-12-01T08:00:00Z"); // 11:30 local Tehran
    expect(formatJalaliDate(d, "Asia/Tehran")).toBe("۱۴۰۵/۰۹/۱۰");
  });

  test("dateToJalaliParts handles timezone correctly", () => {
    // 2026-11-30T21:00Z == 2026-12-01 00:30 in Tehran
    const parts = dateToJalaliParts(new Date("2026-11-30T21:00:00Z"), "Asia/Tehran");
    expect(parts.jd).toBe(10);
    expect(parts.hour).toBe(0);
    expect(parts.minute).toBe(30);
  });
});

describe("Open-Meteo local wall-clock helpers", () => {
  test("formatLocalTimeOnly formats local time directly (no tz re-conversion)", async () => {
    const { formatLocalTimeOnly } = await import("@/lib/i18n/jalali");
    // 06:17 local Tehran must stay ۰۶:۱۷ — the old double-offset bug
    // turned it into 09:47.
    expect(formatLocalTimeOnly("2026-12-02T06:17")).toBe("۰۶:۱۷");
    expect(formatLocalTimeOnly("2026-12-02T16:50")).toBe("۱۶:۵۰");
    expect(formatLocalTimeOnly(null)).toBeNull();
    expect(formatLocalTimeOnly("garbage")).toBeNull();
  });

  test("localTimeToUtc converts Tehran wall-clock to the right instant", async () => {
    const { localTimeToUtc } = await import("@/lib/i18n/jalali");
    // Tehran is UTC+03:30 in December (no DST since 2022).
    const utc = localTimeToUtc("2026-12-02T06:17", "Asia/Tehran");
    expect(utc).not.toBeNull();
    expect(utc!.toISOString()).toBe("2026-12-02T02:47:00.000Z");
    // Round-trip back through formatTimeOnly must yield the same clock time.
    const { formatTimeOnly } = await import("@/lib/i18n/jalali");
    expect(formatTimeOnly(utc!, "Asia/Tehran")).toBe("۰۶:۱۷");
  });
});
