/**
 * Civil-date arithmetic for the Date & Age Calculator.
 *
 * Deliberately dependency-free and time-zone free: every date is treated as a
 * plain calendar triple (year, month, day) and converted to a day serial with
 * Howard Hinnant's civil-from-days algorithm. We never touch `new Date(y, m, d)`
 * because that silently applies the local time zone (and a DST shift can move
 * the result by a day).
 *
 * Honest boundaries:
 *  - February 29 birthdays are treated as Feb 28 in non-leap years, and the
 *    result says so.
 *  - "Business days" counts Monday–Friday only. There is no holiday calendar —
 *    every region is different and inventing one would be wrong.
 */

import { fail, ok, type ResultRow, type ToolOutcome } from "./types";
import { pad, plural } from "./format";

export interface CivilDate {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

/** True for calendar leap years (divisible by 4, except centuries not by 400). */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** Number of days in a month (1-12). */
export function daysInMonth(year: number, month: number): number {
  const table = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12) return 30;
  if (month === 2 && isLeapYear(year)) return 29;
  return table[month - 1];
}

/** Days since 1970-01-01 (may be negative). Pure integer arithmetic. */
export function toDayNumber(date: CivilDate): number {
  const month = date.month;
  const year = month <= 2 ? date.year - 1 : date.year;
  const era = Math.floor(year / 400);
  const yearOfEra = year - era * 400;
  const dayOfYear =
    Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + date.day - 1;
  const dayOfEra =
    yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear;
  return era * 146097 + dayOfEra - 719468;
}

/** Inverse of `toDayNumber`. */
export function fromDayNumber(dayNumber: number): CivilDate {
  const z = dayNumber + 719468;
  const era = Math.floor(z / 146097);
  const dayOfEra = z - era * 146097;
  const yearOfEra = Math.floor(
    (dayOfEra - Math.floor(dayOfEra / 1460) + Math.floor(dayOfEra / 36524) - Math.floor(dayOfEra / 146096)) / 365
  );
  const year = yearOfEra + era * 400;
  const dayOfYear = dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const mp = Math.floor((5 * dayOfYear + 2) / 153);
  const day = dayOfYear - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp + (mp < 10 ? 3 : -9);
  return { year: month <= 2 ? year + 1 : year, month, day };
}

/** 0 = Sunday … 6 = Saturday. */
export function weekdayIndex(date: CivilDate): number {
  // 1970-01-01 was a Thursday (index 4).
  return ((toDayNumber(date) % 7) + 7 + 4) % 7;
}

/** "Monday". */
export function weekdayName(date: CivilDate): string {
  return WEEKDAY_NAMES[weekdayIndex(date)];
}

/** Today's date in UTC as YYYY-MM-DD (see the module note on time zones). */
export function todayIso(): string {
  const now = new Date();
  return toIso({ year: now.getUTCFullYear(), month: now.getUTCMonth() + 1, day: now.getUTCDate() });
}

/** ISO calendar string (YYYY-MM-DD). */
export function toIso(date: CivilDate): string {
  return `${String(date.year).padStart(4, "0")}-${pad(date.month)}-${pad(date.day)}`;
}

/** "March 5, 2026". */
export function toLongDate(date: CivilDate): string {
  return `${MONTH_NAMES[(date.month - 1) % 12] ?? "?"} ${date.day}, ${date.year}`;
}

/** Parse `YYYY-MM-DD` (the only format an `<input type="date">` emits). */
export function parseIsoDate(input: string, label = "date"): ToolOutcome<CivilDate> {
  const trimmed = (input || "").trim();
  if (!trimmed) return fail(`Enter a ${label} (YYYY-MM-DD).`);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    return fail(`"${trimmed}" is not a valid ${label}. Use the YYYY-MM-DD format.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) {
    return fail(`${trimmed} is not a real calendar date (month must be 01–12).`);
  }
  if (day < 1 || day > daysInMonth(year, month)) {
    return fail(
      `${trimmed} is not a real calendar date — ${MONTH_NAMES[month - 1]} ${year} has ${daysInMonth(
        year,
        month
      )} days.`
    );
  }
  return ok({ year, month, day });
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: CivilDate, to: CivilDate): number {
  return toDayNumber(to) - toDayNumber(from);
}

/**
 * Calendar difference expressed as years / months / days, always positive
 * (pass the earlier date as `from`).
 */
export function calendarDiff(
  from: CivilDate,
  to: CivilDate
): { years: number; months: number; days: number } {
  let years = to.year - from.year;
  let months = to.month - from.month;
  let days = to.day - from.day;

  if (days < 0) {
    // Borrow one month from the previous calendar month relative to `to`.
    const borrowMonth = to.month === 1 ? 12 : to.month - 1;
    const borrowYear = to.month === 1 ? to.year - 1 : to.year;
    days += daysInMonth(borrowYear, borrowMonth);
    months -= 1;
  }
  if (months < 0) {
    months += 12;
    years -= 1;
  }
  return { years, months, days };
}

/** Count Monday–Friday days in the half-open interval [from, to). */
export function businessDaysBetween(from: CivilDate, to: CivilDate): number {
  let start = toDayNumber(from);
  let end = toDayNumber(to);
  if (end < start) [start, end] = [end, start];
  const total = end - start;
  const fullWeeks = Math.floor(total / 7);
  let workdays = fullWeeks * 5;
  let cursor = start + fullWeeks * 7;
  while (cursor < end) {
    const index = ((cursor % 7) + 7 + 4) % 7;
    if (index !== 0 && index !== 6) workdays += 1;
    cursor += 1;
  }
  return workdays;
}

export interface AgeInfo {
  years: number;
  months: number;
  days: number;
  totalDays: number;
  totalWeeks: number;
  totalMonths: number;
  totalHours: number;
}

/** Age on a given day, plus the common alternative units. */
export function ageOn(birth: CivilDate, asOf: CivilDate): AgeInfo {
  const { years, months, days } = calendarDiff(birth, asOf);
  const totalDays = daysBetween(birth, asOf);
  return {
    years,
    months,
    days,
    totalDays,
    totalWeeks: Math.floor(totalDays / 7),
    totalMonths: years * 12 + months,
    totalHours: totalDays * 24,
  };
}

export interface NextBirthdayInfo {
  /** Days until the next birthday (0 when it is today). */
  daysAway: number;
  date: CivilDate;
  weekday: string;
  /** Set when the birth date is Feb 29 and the target year is not a leap year. */
  note?: string;
}

/** The next birthday on or after `asOf`. */
export function nextBirthday(birth: CivilDate, asOf: CivilDate): NextBirthdayInfo {
  const build = (year: number): { date: CivilDate; note?: string } => {
    if (birth.month === 2 && birth.day === 29 && !isLeapYear(year)) {
      return {
        date: { year, month: 2, day: 28 },
        note: `${year} is not a leap year, so the February 29 birthday falls on February 28.`,
      };
    }
    return { date: { year, month: birth.month, day: birth.day } };
  };

  let candidate = build(asOf.year);
  if (daysBetween(asOf, candidate.date) < 0) {
    candidate = build(asOf.year + 1);
  }
  return {
    daysAway: daysBetween(asOf, candidate.date),
    date: candidate.date,
    weekday: weekdayName(candidate.date),
    note: candidate.note,
  };
}

/**
 * The `FieldCalcShell` entry point: turn the three form values into result
 * rows. Every branch returns readable English, never an empty table.
 */
export function computeDateAge(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const birthResult = parseIsoDate(values.birth, "birth date");
  if (!birthResult.ok) return birthResult;
  // An empty reference date means "today". The default is resolved here rather
  // than at render time so the server-rendered HTML and the hydrated page agree.
  const asOfInput = (values.asOf || "").trim() || todayIso();
  const asOfResult = parseIsoDate(asOfInput, "reference date");
  if (!asOfResult.ok) return asOfResult;

  const birth = birthResult.value;
  const asOf = asOfResult.value;

  if (daysBetween(birth, asOf) < 0) {
    return fail(
      `The birth date (${toIso(birth)}) is after the reference date (${toIso(
        asOf
      )}). Swap them to see the gap in the other direction.`
    );
  }

  const age = ageOn(birth, asOf);
  const next = nextBirthday(birth, asOf);
  const gap = calendarDiff(birth, asOf);
  const workdays = businessDaysBetween(birth, asOf);

  const rows: ResultRow[] = [
    {
      label: "Age",
      value: `${plural(age.years, "year")}, ${plural(age.months, "month")}, ${plural(age.days, "day")}`,
      hint: "calendar years, months and days",
    },
    {
      label: "Next birthday",
      value: next.daysAway === 0 ? "Today" : `in ${plural(next.daysAway, "day")}`,
      hint: `${toLongDate(next.date)} (${next.weekday})`,
    },
    { label: "Total days between the two dates", value: String(age.totalDays) },
    { label: "Total weeks", value: `${age.totalWeeks} (${age.totalDays - age.totalWeeks * 7} days left over)` },
    { label: "Total months", value: String(age.totalMonths) },
    { label: "Total hours", value: String(age.totalHours) },
    {
      label: "Monday–Friday days in that span",
      value: String(workdays),
      hint: "calendar weekdays only, no holiday calendar",
    },
    {
      label: "Gap from start to end",
      value: `${gap.years}y ${gap.months}m ${gap.days}d`,
    },
  ];

  if (next.note) {
    rows.push({ label: "Leap-day note", value: next.note });
  }

  return ok(rows);
}
