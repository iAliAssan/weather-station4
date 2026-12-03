/**
 * WMO weather interpretation codes (used by Open-Meteo) mapped to
 * Persian labels and internal icon keys.
 * Reference: https://open-meteo.com/en/docs
 */

export type WeatherIconKey =
  | "clear-day"
  | "clear-night"
  | "partly-day"
  | "partly-night"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "rain"
  | "snow"
  | "showers"
  | "thunder";

export interface WeatherCondition {
  code: number;
  label: string; // Persian label
  iconKey: WeatherIconKey;
  group:
    | "clear"
    | "partly"
    | "cloudy"
    | "fog"
    | "drizzle"
    | "rain"
    | "snow"
    | "thunder";
}

const TABLE: Record<number, Omit<WeatherCondition, "code">> = {
  0: { label: "صاف", iconKey: "clear-day", group: "clear" },
  1: { label: "عمدتاً صاف", iconKey: "clear-day", group: "clear" },
  2: { label: "نیمه‌ابری", iconKey: "partly-day", group: "partly" },
  3: { label: "ابری", iconKey: "cloudy", group: "cloudy" },
  45: { label: "مه", iconKey: "fog", group: "fog" },
  48: { label: "مه یخ‌زده", iconKey: "fog", group: "fog" },
  51: { label: "نم‌نم باران خفیف", iconKey: "drizzle", group: "drizzle" },
  53: { label: "نم‌نم باران", iconKey: "drizzle", group: "drizzle" },
  55: { label: "نم‌نم باران شدید", iconKey: "drizzle", group: "drizzle" },
  56: { label: "نم‌نم باران یخ‌زده", iconKey: "drizzle", group: "drizzle" },
  57: { label: "نم‌نم باران یخ‌زده شدید", iconKey: "drizzle", group: "drizzle" },
  61: { label: "باران خفیف", iconKey: "rain", group: "rain" },
  63: { label: "باران", iconKey: "rain", group: "rain" },
  65: { label: "باران شدید", iconKey: "rain", group: "rain" },
  66: { label: "باران یخ‌زده", iconKey: "rain", group: "rain" },
  67: { label: "باران یخ‌زده شدید", iconKey: "rain", group: "rain" },
  71: { label: "برف سبک", iconKey: "snow", group: "snow" },
  73: { label: "برف", iconKey: "snow", group: "snow" },
  75: { label: "برف سنگین", iconKey: "snow", group: "snow" },
  77: { label: "دانه‌های برف", iconKey: "snow", group: "snow" },
  80: { label: "رگبار خفیف", iconKey: "showers", group: "rain" },
  81: { label: "رگبار", iconKey: "showers", group: "rain" },
  82: { label: "رگبار شدید", iconKey: "showers", group: "rain" },
  85: { label: "رگبار برف", iconKey: "snow", group: "snow" },
  86: { label: "رگبار برف شدید", iconKey: "snow", group: "snow" },
  95: { label: "رعدوبرق", iconKey: "thunder", group: "thunder" },
  96: { label: "رعدوبرق با تندباد", iconKey: "thunder", group: "thunder" },
  99: { label: "رعدوبرق شدید با تندباد", iconKey: "thunder", group: "thunder" },
};

/** Get the Persian condition for a WMO code. Unknown codes degrade gracefully. */
export function getWeatherCondition(code: number | null | undefined): WeatherCondition {
  if (code === null || code === undefined) {
    return {
      code: -1,
      label: "نامشخص",
      iconKey: "cloudy",
      group: "cloudy",
    };
  }
  const entry = TABLE[code];
  if (entry) return { code, ...entry };
  return {
    code,
    label: `کد ${code}`,
    iconKey: "cloudy",
    group: "cloudy",
  };
}

/** Pick the day/night icon variant. */
export function resolveIconKey(
  condition: WeatherCondition,
  isDay: boolean
): WeatherIconKey {
  if (isDay) return condition.iconKey;
  switch (condition.iconKey) {
    case "clear-day":
      return "clear-night";
    case "partly-day":
      return "partly-night";
    default:
      return condition.iconKey;
  }
}
