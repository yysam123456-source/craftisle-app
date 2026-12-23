/**
 * Time arithmetic that people ask about at work — ISO week numbers, billable
 * hours between two stamps, playback speed, running pace, and what time it is
 * somewhere else.
 *
 * Zone conversion uses the platform's `Intl` time-zone database rather than a
 * hand-written offset table: offsets change with daylight saving, and a table
 * would be wrong twice a year in most of Europe.
 */

const DAY_MS = 86400000;

export interface IsoWeek {
  year: number;
  week: number;
  /** 1 = Monday … 7 = Sunday, per ISO 8601. */
  weekday: number;
}

/** ISO 8601 week: the week containing the first Thursday belongs to that year. */
export function isoWeek(date: Date): IsoWeek {
  const utc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const day = new Date(utc);
  const weekday = day.getUTCDay() === 0 ? 7 : day.getUTCDay();
  // Thursday of the current ISO week decides the year.
  const thursday = new Date(utc + (4 - weekday) * DAY_MS);
  const year = thursday.getUTCFullYear();
  const jan1 = Date.UTC(year, 0, 1);
  const week = Math.floor((thursday.getTime() - jan1) / (7 * DAY_MS)) + 1;
  return { year, week, weekday };
}

/** Monday and Sunday of the ISO week containing `date`. */
export function isoWeekRange(date: Date): { monday: Date; sunday: Date } {
  const utc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const weekday = new Date(utc).getUTCDay();
  const shift = weekday === 0 ? 6 : weekday - 1;
  const monday = new Date(utc - shift * DAY_MS);
  return { monday, sunday: new Date(monday.getTime() + 6 * DAY_MS) };
}

/** Weeks in an ISO year: 52 or 53 (a year with 53 has a Thursday on 1 January or a leap year starting on Wednesday). */
export function isoWeeksInYear(year: number): number {
  const dec28 = new Date(Date.UTC(year, 11, 28));
  const weekday = dec28.getUTCDay() === 0 ? 7 : dec28.getUTCDay();
  const thursday = new Date(dec28.getTime() + (4 - weekday) * DAY_MS);
  const jan1 = Date.UTC(year, 0, 1);
  return Math.floor((thursday.getTime() - jan1) / (7 * DAY_MS)) + 1;
}

export interface WorkHoursInput {
  start: Date;
  end: Date;
  /** Skip Saturday and Sunday. */
  skipWeekends: boolean;
  /** Minutes deducted once per day worked (lunch). */
  breakMinutes: number;
  /** Daily ceiling in hours; 0 means no ceiling. */
  maxHoursPerDay: number;
}

export interface WorkHoursResult {
  /** Net hours after breaks and ceilings. */
  hours: number;
  rawHours: number;
  breakHours: number;
  days: number;
  weekendDays: number;
  /** Per-day breakdown, useful when the range spans a weekend. */
  perDay: { date: string; hours: number; skipped: boolean }[];
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Hours between two stamps, split per calendar day so breaks and ceilings apply daily. */
export function workHours(input: WorkHoursInput): WorkHoursResult {
  const { start, end } = input;
  const perDay: { date: string; hours: number; skipped: boolean }[] = [];
  let rawHours = 0;
  let breakHours = 0;
  let days = 0;
  let weekendDays = 0;

  if (end.getTime() <= start.getTime()) {
    return { hours: 0, rawHours: 0, breakHours: 0, days: 0, weekendDays: 0, perDay };
  }

  let cursor = startOfDay(start);
  const last = startOfDay(end);
  while (cursor.getTime() <= last.getTime()) {
    const weekday = cursor.getDay();
    const isWeekend = weekday === 0 || weekday === 6;
    const dayStart = cursor.getTime() === startOfDay(start).getTime() ? start : cursor;
    const dayEnd =
      cursor.getTime() === last.getTime()
        ? end
        : new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate(), 23, 59, 59, 999);

    let hours = Math.max(0, (dayEnd.getTime() - dayStart.getTime()) / 3600000);
    if (hours > 0) {
      if (input.maxHoursPerDay > 0) hours = Math.min(hours, input.maxHoursPerDay);
      if (isWeekend && input.skipWeekends) {
        weekendDays += 1;
        perDay.push({ date: dateKey(cursor), hours: 0, skipped: true });
        cursor = new Date(cursor.getTime() + DAY_MS);
        continue;
      }
      rawHours += hours;
      const breakCut = Math.min(hours, input.breakMinutes / 60);
      breakHours += breakCut;
      days += 1;
      perDay.push({ date: dateKey(cursor), hours: hours - breakCut, skipped: false });
    } else if (isWeekend && input.skipWeekends) {
      weekendDays += 1;
      perDay.push({ date: dateKey(cursor), hours: 0, skipped: true });
    }

    cursor = new Date(cursor.getTime() + DAY_MS);
    // Guard against DST making the loop advance by 23 or 25 hours.
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
  }

  const hours = perDay.reduce((sum, day) => sum + day.hours, 0);
  return { hours, rawHours, breakHours, days, weekendDays, perDay };
}

export interface PlaybackResult {
  minutes: number;
  seconds: number;
  perHourSaved: number;
  /** How much of the original runtime is skipped. */
  savedShare: number;
}

/** Runtime at a playback speed; pitch-shifting podcasts are the usual case. */
export function playback(minutes: number, speed: number): PlaybackResult {
  const total = minutes / speed;
  const saved = minutes - total;
  return {
    minutes: Math.floor(total),
    seconds: Math.round((total - Math.floor(total)) * 60),
    perHourSaved: 60 - 60 / speed,
    savedShare: minutes > 0 ? saved / minutes : 0,
  };
}

export interface PaceInput {
  distanceKm: number;
  /** Total time in seconds. */
  seconds: number;
}

export interface PaceResult {
  paceSecondsPerKm: number;
  speedKmh: number;
  /** Seconds per mile, for races measured in miles. */
  paceSecondsPerMile: number;
  /** 1 km splits, cumulative time at each. */
  splits: { km: number; seconds: number }[];
}

export function pace(input: PaceInput): PaceResult {
  const paceSecondsPerKm = input.distanceKm > 0 ? input.seconds / input.distanceKm : Number.NaN;
  const splits: { km: number; seconds: number }[] = [];
  const whole = Math.floor(input.distanceKm);
  for (let km = 1; km <= whole; km += 1) splits.push({ km, seconds: paceSecondsPerKm * km });
  if (input.distanceKm > whole) {
    splits.push({ km: Number(input.distanceKm.toFixed(2)), seconds: input.seconds });
  }
  return {
    paceSecondsPerKm,
    speedKmh: input.seconds > 0 ? (input.distanceKm / input.seconds) * 3600 : Number.NaN,
    paceSecondsPerMile: paceSecondsPerKm * 1.609344,
    splits,
  };
}

/** `305` → `5:05`; `3725` → `1:02:05`. */
export function clockText(seconds: number): string {
  if (!Number.isFinite(seconds)) return "—";
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export interface ZoneTime {
  zone: string;
  label: string;
  time: string;
  date: string;
  /** Offset in minutes east of UTC at that instant. */
  offsetMinutes: number;
  dayShift: number;
}

const ZONE_LABELS: Record<string, string> = {
  "Asia/Shanghai": "上海 / 北京",
  "Asia/Tokyo": "东京",
  "Asia/Seoul": "首尔",
  "Asia/Singapore": "新加坡",
  "Asia/Kolkata": "新德里",
  "Asia/Dubai": "迪拜",
  "Europe/London": "伦敦",
  "Europe/Paris": "巴黎 / 柏林",
  "Europe/Moscow": "莫斯科",
  "America/New_York": "纽约",
  "America/Chicago": "芝加哥",
  "America/Denver": "丹佛",
  "America/Los_Angeles": "洛杉矶",
  "America/Sao_Paulo": "圣保罗",
  "Australia/Sydney": "悉尼",
  "Pacific/Auckland": "奥克兰",
  UTC: "UTC",
};

export const WORLD_ZONES = Object.keys(ZONE_LABELS);

function offsetMinutes(zone: string, at: Date): number {
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = format.formatToParts(at);
  const pick = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? "0");
  const asUtc = Date.UTC(pick("year"), pick("month") - 1, pick("day"), pick("hour") % 24, pick("minute"), pick("second"));
  return Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 60000);
}

/** Local time in each zone at one instant, plus how many days it differs from UTC. */
export function zoneTimes(at: Date, zones: string[] = WORLD_ZONES): ZoneTime[] {
  return zones.map((zone) => {
    const offset = offsetMinutes(zone, at);
    const shifted = new Date(at.getTime() + offset * 60000);
    const dayShift = Math.round((Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) - Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate())) / DAY_MS);
    return {
      zone,
      label: ZONE_LABELS[zone] ?? zone,
      time: `${String(shifted.getUTCHours()).padStart(2, "0")}:${String(shifted.getUTCMinutes()).padStart(2, "0")}`,
      date: `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}-${String(shifted.getUTCDate()).padStart(2, "0")}`,
      offsetMinutes: offset,
      dayShift,
    };
  });
}

/** Overlap of two working windows in hours, given each side's UTC offset. */
export function overlapHours(
  startA: number,
  endA: number,
  offsetA: number,
  startB: number,
  endB: number,
  offsetB: number,
): number {
  const aStart = startA - offsetA * 60;
  const aEnd = endA - offsetA * 60;
  const bStart = startB - offsetB * 60;
  const bEnd = endB - offsetB * 60;
  const overlap = Math.min(aEnd, bEnd) - Math.max(aStart, bStart);
  return overlap > 0 ? overlap / 3600 : 0;
}
