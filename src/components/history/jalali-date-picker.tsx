"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { toPersianDigits } from "@/lib/i18n/format";
import {
  JALALI_MONTHS,
  dateToJalaliParts,
  jalaliMonthLength,
  jalaliToUtcDate,
} from "@/lib/i18n/jalali";

export interface JalaliDateValue {
  jy: number;
  jm: number;
  jd: number;
}

const WEEKDAY_HEADERS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

function formatValue(v: JalaliDateValue): string {
  const pad = (n: number) => toPersianDigits(String(n).padStart(2, "0"));
  return `${toPersianDigits(v.jy)}/${pad(v.jm)}/${pad(v.jd)}`;
}

/**
 * Lightweight Jalali (Solar Hijri) date picker — pure, dependency-free.
 * The picked day maps to a UTC instant at start-of-day in the site
 * timezone (or end-of-day when `endOfDay` is set).
 */
export function JalaliDatePicker({
  value,
  onChange,
  timeZone = "Asia/Tehran",
  endOfDay = false,
  label,
}: {
  value: JalaliDateValue;
  onChange: (v: JalaliDateValue) => void;
  timeZone?: string;
  endOfDay?: boolean;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<JalaliDateValue>(value);

  const days = jalaliMonthLength(view.jy, view.jm);
  const firstGregorian = new Date(
    jalaliToUtcDate(view.jy, view.jm, 1, timeZone).getTime() +
      12 * 3600_000
  );
  // JS getDay: 0=Sunday; Persian week starts Saturday
  const firstWeekday = (firstGregorian.getUTCDay() + 1) % 7;

  const today = dateToJalaliParts(new Date(), timeZone);

  const moveMonth = (delta: number) => {
    let jm = view.jm + delta;
    let jy = view.jy;
    if (jm < 1) {
      jm = 12;
      jy -= 1;
    } else if (jm > 12) {
      jm = 1;
      jy += 1;
    }
    setView({ ...view, jy, jm });
  };

  const select = (jd: number) => {
    onChange({ jy: view.jy, jm: view.jm, jd });
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="h-10 w-full justify-start gap-2 text-xs font-normal tabular-nums"
          aria-label={label}
        >
          <CalendarDays className="h-4 w-4 text-muted-foreground" />
          {formatValue(value)}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3" align="start">
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => moveMonth(-1)} aria-label="ماه قبل">
            <ChevronRight className="h-4 w-4" />
          </Button>
          <div className="text-xs font-bold">
            {JALALI_MONTHS[view.jm - 1]} {toPersianDigits(view.jy)}
          </div>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => moveMonth(1)} aria-label="ماه بعد">
            <ChevronLeft className="h-4 w-4" />
          </Button>
        </div>
        <div className="mt-2 grid grid-cols-7 gap-0.5 text-center">
          {WEEKDAY_HEADERS.map((w) => (
            <div key={w} className="py-1 text-[10px] text-muted-foreground">
              {w}
            </div>
          ))}
          {Array.from({ length: firstWeekday }).map((_, i) => (
            <div key={`pad-${i}`} />
          ))}
          {Array.from({ length: days }).map((_, i) => {
            const jd = i + 1;
            const isToday = today.jy === view.jy && today.jm === view.jm && today.jd === jd;
            const selected = value.jy === view.jy && value.jm === view.jm && value.jd === jd;
            return (
              <button
                key={jd}
                type="button"
                onClick={() => select(jd)}
                className={`h-7 rounded-md text-[11px] tabular-nums transition-colors ${
                  selected
                    ? "bg-primary text-primary-foreground font-bold"
                    : isToday
                      ? "border border-primary/50 text-primary"
                      : "hover:bg-accent"
                }`}
              >
                {toPersianDigits(jd)}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Convert a Jalali day to a UTC Date (start or end of day in tz). */
export function jalaliValueToUtc(
  v: JalaliDateValue,
  timeZone: string,
  endOfDay = false
): Date {
  const start = jalaliToUtcDate(v.jy, v.jm, v.jd, timeZone);
  if (!endOfDay) return start;
  return new Date(start.getTime() + 24 * 3600_000 - 1);
}

/** Today's Jalali value in the given timezone. */
export function todayJalali(timeZone: string): JalaliDateValue {
  const p = dateToJalaliParts(new Date(), timeZone);
  return { jy: p.jy, jm: p.jm, jd: p.jd };
}

/** Jalali value N days before today. */
export function daysAgoJalali(days: number, timeZone: string): JalaliDateValue {
  const d = new Date(Date.now() - days * 86_400_000);
  const p = dateToJalaliParts(d, timeZone);
  return { jy: p.jy, jm: p.jm, jd: p.jd };
}
