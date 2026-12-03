/**
 * Persian number formatting utilities.
 * Used everywhere in the UI so that all digits are rendered as
 * Persian numerals consistently on the server and the client.
 */

const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

/** Convert Latin digits in a string to Persian digits. */
export function toPersianDigits(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

/** Convert Persian/Arabic digits in a string to Latin digits. */
export function toLatinDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

/**
 * Format a number with Persian digits and a fixed number of decimals.
 * Trailing ".0" is trimmed for integers unless `alwaysDecimals` is set.
 */
export function faNumber(
  value: number | null | undefined,
  decimals = 1,
  options: { alwaysDecimals?: boolean } = {}
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  let text: string;
  if (Number.isInteger(value) && !options.alwaysDecimals) {
    text = String(value);
  } else {
    text = value.toFixed(decimals).replace(".", "٫"); // Persian decimal separator
  }
  return toPersianDigits(text);
}

/** Format an integer as Persian digits (e.g. counts, ids). */
export function faInt(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return toPersianDigits(Math.round(value).toLocaleString("en-US"));
}

/** Relative time in Persian, e.g. «۳ دقیقه پیش». */
export function faRelativeTime(
  date: Date,
  now: Date = new Date()
): string {
  const diffMs = now.getTime() - date.getTime();
  const past = diffMs >= 0;
  const abs = Math.abs(diffMs);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;

  let text: string;
  if (abs < minute) {
    text = "چند لحظه";
  } else if (abs < hour) {
    text = `${toPersianDigits(Math.floor(abs / minute))} دقیقه`;
  } else if (abs < day) {
    text = `${toPersianDigits(Math.floor(abs / hour))} ساعت`;
  } else if (abs < 30 * day) {
    text = `${toPersianDigits(Math.floor(abs / day))} روز`;
  } else {
    text = `${toPersianDigits(Math.floor(abs / (30 * day)))} ماه`;
  }
  return past ? `${text} پیش` : `${text} بعد`;
}

/** Persian ordinal temperature delta, e.g. «+۰٫۵ درجه» */
export function faDelta(value: number, decimals = 1): string {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${toPersianDigits(Math.abs(value).toFixed(decimals))}`;
}

/** Wind direction (degrees) to Persian compass label. */
export function windDirectionFa(deg: number | null | undefined): string {
  if (deg === null || deg === undefined) return "—";
  const dirs = [
    "شمالی",
    "شمال‌شرقی",
    "شرقی",
    "جنوب‌شرقی",
    "جنوبی",
    "جنوب‌غربی",
    "غربی",
    "شمال‌غربی",
  ];
  const idx = Math.round(((deg % 360) / 45)) % 8;
  return dirs[idx];
}
