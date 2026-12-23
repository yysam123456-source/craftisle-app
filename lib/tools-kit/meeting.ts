/**
 * Cross-time-zone meeting search and a printable month grid.
 *
 * The slot search reads offsets from the platform tz database at each candidate
 * instant, so a slot that crosses a daylight-saving change is scored on the
 * actual local clocks rather than on a fixed offset table.
 */

export interface ZoneClock {
  zone: string;
  label: string;
  hour: number;
  minute: number;
  /** Local date relative to the base zone: −1, 0 or +1. */
  dayShift: number;
  /** Minutes outside the working window; 0 means inside. */
  penalty: number;
}

export interface MeetingSlot {
  /** ISO instant of the slot start, minute precision. */
  start: Date;
  clocks: ZoneClock[];
  totalPenalty: number;
}

const LABELS: Record<string, string> = {
  "Asia/Shanghai": "北京",
  "Asia/Tokyo": "东京",
  "Asia/Seoul": "首尔",
  "Asia/Singapore": "新加坡",
  "Asia/Kolkata": "班加罗尔",
  "Asia/Dubai": "迪拜",
  "Europe/London": "伦敦",
  "Europe/Paris": "巴黎",
  "Europe/Berlin": "柏林",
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

export const MEETING_ZONES = Object.keys(LABELS);

function partsInZone(at: Date, zone: string): { hour: number; minute: number; day: number } {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(at);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { hour: get("hour") % 24, minute: get("minute"), day: get("day") };
}

/** Candidate start times where every zone sits inside `[startHour, endHour)`. */
export function findMeetingSlots(input: {
  from: Date;
  zones: string[];
  startHour: number;
  endHour: number;
  durationMinutes: number;
  days?: number;
  stepMinutes?: number;
  limit?: number;
  baseZone?: string;
}): MeetingSlot[] {
  const days = input.days ?? 7;
  const step = input.stepMinutes ?? 30;
  const baseZone = input.baseZone ?? "Asia/Shanghai";
  const limit = input.limit ?? 8;
  const candidates: MeetingSlot[] = [];

  const start = new Date(input.from.getTime());
  start.setSeconds(0, 0);
  start.setMinutes(Math.ceil(start.getMinutes() / step) * step, 0, 0);

  for (let minute = 0; minute < days * 24 * 60; minute += step) {
    const at = new Date(start.getTime() + minute * 60_000);
    const baseDay = partsInZone(at, baseZone).day;

    let totalPenalty = 0;
    const clocks: ZoneClock[] = input.zones.map((zone) => {
      const local = partsInZone(at, zone);
      const inside = local.hour >= input.startHour && local.hour < input.endHour;
      const penalty = inside
        ? 0
        : Math.min(
            Math.abs(local.hour - input.startHour),
            Math.abs(local.hour - (input.endHour - 1)),
            24 - Math.abs(local.hour - input.startHour),
          );
      totalPenalty += penalty;
      const dayDiff = local.day - baseDay;
      const dayShift = dayDiff > 1 ? -1 : dayDiff < -1 ? 1 : dayDiff;
      return { zone, label: LABELS[zone] ?? zone, hour: local.hour, minute: local.minute, dayShift, penalty };
    });

    candidates.push({ start: at, clocks, totalPenalty });
  }

  return candidates
    .sort((a, b) => a.totalPenalty - b.totalPenalty || a.start.getTime() - b.start.getTime())
    .slice(0, limit);
}

export function formatSlotClock(clock: ZoneClock): string {
  const time = `${String(clock.hour).padStart(2, "0")}:${String(clock.minute).padStart(2, "0")}`;
  if (clock.dayShift > 0) return `${time} 次日`;
  if (clock.dayShift < 0) return `${time} 前日`;
  return time;
}

/* ------------------------------------------------------------ month grid */

export interface MonthGrid {
  year: number;
  month: number;
  /** Six rows of seven days; null for padding cells. Monday-first. */
  weeks: (number | null)[][];
  weekdayHeaders: string[];
}

const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];

/** Monday-first grid for a 1-based month. */
export function monthGrid(year: number, month: number): MonthGrid {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7;

  const cells: (number | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= daysInMonth; day += 1) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks: (number | null)[][] = [];
  for (let index = 0; index < cells.length; index += 7) weeks.push(cells.slice(index, index + 7));

  return { year, month, weeks, weekdayHeaders: WEEKDAYS };
}
