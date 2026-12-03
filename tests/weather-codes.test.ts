import { describe, expect, test } from "bun:test";
import { getWeatherCondition, resolveIconKey } from "@/lib/weather-codes";

describe("WMO weather codes", () => {
  test("clear sky", () => {
    const c = getWeatherCondition(0);
    expect(c.label).toBe("صاف");
    expect(c.iconKey).toBe("clear-day");
  });

  test("partly cloudy", () => {
    const c = getWeatherCondition(2);
    expect(c.label).toBe("نیمه‌ابری");
    expect(c.group).toBe("partly");
  });

  test("fog codes", () => {
    expect(getWeatherCondition(45).label).toBe("مه");
    expect(getWeatherCondition(48).group).toBe("fog");
  });

  test("rain and showers", () => {
    expect(getWeatherCondition(63).group).toBe("rain");
    expect(getWeatherCondition(81).label).toBe("رگبار");
    expect(getWeatherCondition(82).group).toBe("rain");
  });

  test("thunderstorm", () => {
    expect(getWeatherCondition(95).label).toBe("رعدوبرق");
    expect(getWeatherCondition(96).group).toBe("thunder");
  });

  test("snow", () => {
    expect(getWeatherCondition(73).group).toBe("snow");
    expect(getWeatherCondition(86).group).toBe("snow");
  });

  test("unknown code degrades gracefully", () => {
    const c = getWeatherCondition(42);
    expect(c.label).toContain("42");
    expect(c.iconKey).toBe("cloudy");
  });

  test("null code shows نامشخص", () => {
    expect(getWeatherCondition(null).label).toBe("نامشخص");
  });

  test("night icon variants", () => {
    const clear = getWeatherCondition(0);
    expect(resolveIconKey(clear, true)).toBe("clear-day");
    expect(resolveIconKey(clear, false)).toBe("clear-night");
    const partly = getWeatherCondition(2);
    expect(resolveIconKey(partly, false)).toBe("partly-night");
    // cloudy has no night variant
    expect(resolveIconKey(getWeatherCondition(3), false)).toBe("cloudy");
  });
});
