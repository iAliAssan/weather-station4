/**
 * Jalali (Solar Hijri) calendar conversion and formatting.
 *
 * The conversion algorithm is the well-known jalaali algorithm
 * (originally MIT-licensed jalaali-js), implemented in TypeScript.
 *
 * All functions are pure and deterministic: the timezone is always
 * passed explicitly (the site timezone comes from site settings),
 * so server-side rendering and client-side hydration always agree.
 */

const breaks = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060,
  2097, 2192, 2262, 2324, 2394, 2456, 3178,
];

const div = (a: number, b: number) => Math.trunc(a / b);
const mod = (a: number, b: number) => a - Math.trunc(a / b) * b;

export interface JalaliDate {
  jy: number;
  jm: number;
  jd: number;
}

function jalCal(jy: number): { leap: number; gy: number; march: number } {
  const bl = breaks.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = breaks[0];
  let jm = 0;
  let jump = 0;
  if (jy < jp || jy >= breaks[bl - 1]) {
    throw new Error(`Invalid Jalali year: ${jy}`);
  }
  for (let i = 1; i < bl; i += 1) {
    jm = breaks[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}

function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn: number): { gy: number; gm: number; gd: number } {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

export function toJalali(gy: number, gm: number, gd: number): JalaliDate {
  return d2j(g2d(gy, gm, gd));
}

export function toGregorian(
  jy: number,
  jm: number,
  jd: number
): { gy: number; gm: number; gd: number } {
  return d2g(j2d(jy, jm, jd));
}

function j2d(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

function d2j(jdn: number): JalaliDate {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) {
      const jm = 1 + div(k, 31);
      const jd = mod(k, 31) + 1;
      return { jy, jm, jd };
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  const jm = 7 + div(k, 30);
  const jd = mod(k, 30) + 1;
  return { jy, jm, jd };
}

export function isLeapJalaliYear(jy: number): boolean {
  return jalCal(jy).leap === 0;
}

export function jalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isLeapJalaliYear(jy) ? 30 : 29;
}

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

export const JALALI_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

const WEEKDAY_FROM_INDEX = [
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
  "شنبه",
]; // getDay(): 0=Sunday

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekdayIndex: number; // 0 = Sunday (JS getDay convention)
}

/** Extract date-time parts of a Date in an explicit timezone. */
function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
    hour12: false,
  });
  const parts: Record<string, string> = {};
  for (const p of fmt.formatToParts(date)) {
    parts[p.type] = p.value;
  }
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
    second: Number(parts.second),
    weekdayIndex: weekdayMap[parts.weekday] ?? 0,
  };
}

/** Jalali parts of a Date rendered in a given timezone. */
export function dateToJalaliParts(
  date: Date,
  timeZone = "Asia/Tehran"
): JalaliDate & { hour: number; minute: number; weekdayIndex: number } {
  const p = getZonedParts(date, timeZone);
  const j = toJalali(p.year, p.month, p.day);
  return { ...j, hour: p.hour, minute: p.minute, weekdayIndex: p.weekdayIndex };
}

const pad2 = (n: number) => (n < 10 ? `0${n}` : `${n}`);

/** Persian digit conversion for display (site is fa-only). */
const fa = (s: string) =>
  s.replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);

/** e.g. «۱۴۰۵/۰۹/۱۱» (Persian digits) */
export function formatJalaliDate(date: Date, timeZone = "Asia/Tehran"): string {
  const j = dateToJalaliParts(date, timeZone);
  return fa(`${j.jy}/${pad2(j.jm)}/${pad2(j.jd)}`);
}

/** e.g. «۱۱ آذر ۱۴۰۵» */
export function formatJalaliLong(
  date: Date,
  timeZone = "Asia/Tehran",
  withWeekday = false
): string {
  const j = dateToJalaliParts(date, timeZone);
  const base = `${j.jd} ${JALALI_MONTHS[j.jm - 1]} ${j.jy}`;
  if (!withWeekday) return base;
  return `${WEEKDAY_FROM_INDEX[j.weekdayIndex]} ${base}`;
}

/** e.g. «۱۱ آذر» (Persian digits) */
export function formatJalaliDayMonth(date: Date, timeZone = "Asia/Tehran"): string {
  const j = dateToJalaliParts(date, timeZone);
  return fa(`${j.jd} ${JALALI_MONTHS[j.jm - 1]}`);
}

/** e.g. «۱۴۰۵/۰۹/۱۱ - ۲۰:۳۰» (Persian digits) */
export function formatJalaliDateTime(
  date: Date,
  timeZone = "Asia/Tehran"
): string {
  const j = dateToJalaliParts(date, timeZone);
  return fa(`${j.jy}/${pad2(j.jm)}/${pad2(j.jd)} - ${pad2(j.hour)}:${pad2(j.minute)}`);
}

/** e.g. «۲۰:۳۰» (Persian digits) */
export function formatTimeOnly(date: Date, timeZone = "Asia/Tehran"): string {
  const j = dateToJalaliParts(date, timeZone);
  return fa(`${pad2(j.hour)}:${pad2(j.minute)}`);
}

/**
 * Format an Open-Meteo LOCAL wall-clock time string (e.g.
 * "2026-12-02T06:17" — already in the station timezone) directly,
 * WITHOUT any Date parsing or timezone conversion. Re-parsing such a
 * string with `new Date()` and then converting to Asia/Tehran would
 * apply the UTC offset twice (the 09:47 / 20:20 bug).
 */
export function formatLocalTimeOnly(localIso: string | null | undefined): string | null {
  if (!localIso) return null;
  const m = /T(\d{2}):(\d{2})/.exec(localIso);
  if (!m) return null;
  return fa(`${m[1]}:${m[2]}`);
}

/**
 * Convert a LOCAL wall-clock string ("2026-12-02T06:17" in
 * `timeZone`) into the corresponding UTC Date. Use this whenever an
 * Open-Meteo local time string must be compared with real timestamps.
 */
export function localTimeToUtc(
  localIso: string,
  timeZone = "Asia/Tehran"
): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(localIso);
  if (!m) return null;
  const naive = Date.UTC(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
    0,
    0
  );
  const offset = tzOffsetMs(new Date(naive), timeZone);
  return new Date(naive - offset);
}

/** Parse a Jalali date (jy, jm, jd) at a wall-clock time in the given timezone to a UTC Date. */
export function jalaliToUtcDate(
  jy: number,
  jm: number,
  jd: number,
  timeZone = "Asia/Tehran",
  hour = 0,
  minute = 0
): Date {
  const g = toGregorian(jy, jm, jd);
  const naive = new Date(
    Date.UTC(g.gy, g.gm - 1, g.gd, hour, minute, 0, 0)
  );
  const offset = tzOffsetMs(naive, timeZone);
  return new Date(naive.getTime() - offset);
}

function tzOffsetMs(date: Date, timeZone: string): number {
  const p = getZonedParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - date.getTime();
}

/** Weekday name for a Date in the given timezone. */
export function weekdayName(date: Date, timeZone = "Asia/Tehran"): string {
  const j = dateToJalaliParts(date, timeZone);
  return WEEKDAY_FROM_INDEX[j.weekdayIndex];
}
