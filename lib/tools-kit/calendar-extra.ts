/** Lunar calendar conversion plus small scheduling helpers shared by the time tools. */

const LUNAR_MONTHS = ["正", "二", "三", "四", "五", "六", "七", "八", "九", "十", "冬", "腊"];
const NUMERALS = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
const ZODIAC = ["鼠", "牛", "虎", "兔", "龙", "蛇", "马", "羊", "猴", "鸡", "狗", "猪"];

const FESTIVALS: Record<string, string> = {
  "1-1": "春节",
  "1-15": "元宵节",
  "2-2": "龙抬头",
  "5-5": "端午节",
  "7-7": "七夕",
  "7-15": "中元节",
  "8-15": "中秋节",
  "9-9": "重阳节",
  "12-8": "腊八节",
  "12-23": "小年",
};

export type LunarDate = {
  year: number;
  month: number;
  day: number;
  leap: boolean;
  monthName: string;
  dayName: string;
  zodiac: string;
  label: string | null;
};

const DAY = 86_400_000;

function lunarDayName(day: number): string {
  if (day === 10) return "初十";
  if (day < 10) return `初${NUMERALS[day]}`;
  if (day === 20) return "二十";
  if (day === 30) return "三十";
  if (day < 20) return `十${NUMERALS[day - 10]}`;
  return `廿${NUMERALS[day - 20]}`;
}

function utcNoon(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day, 12));
}

const LUNAR_FORMAT = new Intl.DateTimeFormat("en-u-ca-chinese", {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  timeZone: "UTC",
});

function readLunar(instant: Date): { year: number; month: number; day: number; leap: boolean } {
  const parts = LUNAR_FORMAT.formatToParts(instant);
  let year = 0;
  let month = 0;
  let day = 0;
  let leap = false;
  for (const part of parts) {
    const type = part.type as string;
    if (type === "relatedYear") year = Number(part.value);
    else if (type === "year") year = year || Number(part.value);
    else if (type === "month") {
      leap = /bis/.test(part.value);
      month = Number(part.value.replace(/[^0-9]/g, ""));
    } else if (type === "day") day = Number(part.value);
  }
  return { year, month, day, leap };
}

/** Solar (Gregorian) date to the Chinese lunar date, with names and festival label. */
export function solarToLunar(year: number, month: number, day: number): LunarDate {
  const { year: lunarYear, month: lunarMonth, day: lunarDay, leap } = readLunar(utcNoon(year, month, day));
  const today = Date.UTC(year, month - 1, day);
  const tomorrow = readLunar(new Date(today + DAY + 12 * 3_600_000));
  const label = leap ? null : FESTIVALS[`${lunarMonth}-${lunarDay}`] ?? null;
  const newYearEve = !leap && lunarMonth === 12 && tomorrow.month === 1 && tomorrow.day === 1 ? "除夕" : null;
  return {
    year: lunarYear,
    month: lunarMonth,
    day: lunarDay,
    leap,
    monthName: `${leap ? "闰" : ""}${LUNAR_MONTHS[lunarMonth - 1]}月`,
    dayName: lunarDayName(lunarDay),
    zodiac: ZODIAC[((lunarYear - 4) % 12 + 12) % 12],
    label: newYearEve ?? label,
  };
}

/** Chinese lunar date back to the solar date; null when that lunar date does not exist. */
export function lunarToSolar(year: number, month: number, day: number, leap = false): { year: number; month: number; day: number } | null {
  if (month < 1 || month > 12 || day < 1 || day > 30) return null;
  const start = Date.UTC(year - 1, 10, 1, 12);
  const end = Date.UTC(year + 1, 2, 1, 12);
  for (let stamp = start; stamp <= end; stamp += DAY) {
    const instant = new Date(stamp);
    const lunar = readLunar(instant);
    if (lunar.year === year && lunar.month === month && lunar.day === day && lunar.leap === leap) {
      const solar = new Date(stamp);
      return { year: solar.getUTCFullYear(), month: solar.getUTCMonth() + 1, day: solar.getUTCDate() };
    }
  }
  return null;
}

export type FestivalHit = { name: string; solar: { year: number; month: number; day: number } };

/** Fixed lunar festivals for one lunar year, sorted by their solar date. */
export function lunarFestivalsOfYear(lunarYear: number): FestivalHit[] {
  const hits: FestivalHit[] = [];
  for (const [key, name] of Object.entries(FESTIVALS)) {
    const [month, day] = key.split("-").map(Number);
    const solar = lunarToSolar(lunarYear, month, day);
    if (solar) hits.push({ name, solar });
  }
  return hits.sort((a, b) =>
    a.solar.year - b.solar.year || a.solar.month - b.solar.month || a.solar.day - b.solar.day,
  );
}

/** Milliseconds from now to the next occurrence of the clock time, honouring an optional weekday filter. */
export function nextAlarmDelay(now: Date, hour: number, minute: number, weekdays?: number[]): number {
  const target = Math.max(0, Math.min(23, Math.round(hour))) * 60 + Math.max(0, Math.min(59, Math.round(minute)));
  const allowed = weekdays && weekdays.length ? weekdays : null;
  for (let offset = 0; offset <= 7; offset += 1) {
    const candidate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 0, target, 0, 0);
    if (candidate.getTime() <= now.getTime()) continue;
    if (allowed && !allowed.includes(candidate.getDay())) continue;
    return candidate.getTime() - now.getTime();
  }
  return 0;
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export type ScheduleRow = { label: string; minutes: number };

/** Half-open rows from start hour to end hour for a printable schedule grid. */
export function scheduleRows(startHour: number, endHour: number, stepMinutes: number): ScheduleRow[] {
  const step = Math.max(5, Math.round(stepMinutes));
  const from = Math.max(0, Math.min(23, Math.round(startHour))) * 60;
  const to = Math.max(from + step, Math.min(24, Math.round(endHour)) * 60);
  const rows: ScheduleRow[] = [];
  for (let minutes = from; minutes + step <= to; minutes += step) {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    rows.push({ label: `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`, minutes });
  }
  return rows;
}

export type ShiftCell = { date: string; dayIndex: number; shift: string };

/** Repeat a shift pattern from a start date, one entry per day. */
export function rotateShifts(startISO: string, pattern: string[], days: number): ShiftCell[] {
  const clean = pattern.map((item) => item.trim()).filter(Boolean);
  if (!clean.length) return [];
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startISO.trim());
  const base = match
    ? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12)
    : Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate(), 12);
  const count = Math.max(1, Math.min(366, Math.round(days)));
  const cells: ShiftCell[] = [];
  for (let index = 0; index < count; index += 1) {
    const instant = new Date(base + index * DAY);
    const iso = `${instant.getUTCFullYear()}-${String(instant.getUTCMonth() + 1).padStart(2, "0")}-${String(instant.getUTCDate()).padStart(2, "0")}`;
    cells.push({ date: iso, dayIndex: index, shift: clean[index % clean.length] });
  }
  return cells;
}

/** Consecutive marked days ending today, or ending yesterday when today is still blank. */
export function habitStreak(marks: string[], todayISO: string): { current: number; longest: number } {
  const set = new Set(marks);
  const parts = todayISO.split("-").map(Number);
  const today = Date.UTC(parts[0], (parts[1] ?? 1) - 1, parts[2] ?? 1, 12);
  const iso = (stamp: number) => {
    const date = new Date(stamp);
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
  };
  let current = 0;
  let cursor = set.has(iso(today)) ? today : today - DAY;
  while (set.has(iso(cursor))) {
    current += 1;
    cursor -= DAY;
  }
  const sorted = [...set].sort();
  let longest = 0;
  let run = 0;
  let previous = 0;
  for (const key of sorted) {
    const [y, m, d] = key.split("-").map(Number);
    const stamp = Date.UTC(y, (m ?? 1) - 1, d ?? 1, 12);
    run = previous && stamp - previous === DAY ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = stamp;
  }
  return { current, longest };
}

/** Every day of a month as ISO strings, useful for trackers built on a calendar. */
export function monthDates(year: number, month: number): string[] {
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length }, (_, index) => `${year}-${String(month).padStart(2, "0")}-${String(index + 1).padStart(2, "0")}`);
}
