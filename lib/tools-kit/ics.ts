/**
 * iCalendar (RFC 5545) — read a .ics calendar, flatten it to a table, merge two
 * calendars, write a single event, and expand a recurrence rule.
 *
 * The parser is deliberately literal: lines are unfolded, each line is split at
 * the first colon into name(+params) and value, and BEGIN/END nesting decides
 * which object owns a property. That is enough for the files real calendars
 * export — Google, Outlook and Apple all emit the same shape.
 *
 * Times are handled as wall-clock values. A stamp keeps its own UTC flag and
 * TZID label but this module never converts between zones, because doing that
 * correctly needs the full tz database; every date it prints is the date the
 * file states.
 */

export interface IcsStamp {
  y: number;
  m: number;
  d: number;
  hh: number;
  mi: number;
  ss: number;
  /** Trailing Z — the stamp is already UTC. */
  utc: boolean;
  /** VALUE=DATE, a whole-day stamp. */
  allDay: boolean;
  /** TZID parameter value, kept as text. */
  tzid?: string;
}

export interface IcsEvent {
  uid: string;
  summary: string;
  description: string;
  location: string;
  start: IcsStamp | null;
  end: IcsStamp | null;
  allDay: boolean;
  rrule: string;
  status: string;
  organizer: string;
  attendees: string[];
  categories: string[];
  /** The BEGIN:VEVENT block, unfolded, as received. */
  raw: string;
}

export interface IcsCalendar {
  prodId: string;
  version: string;
  calendarName: string;
  events: IcsEvent[];
  timezones: string[];
  /** Parse notices: unknown components, events without DTSTART, folded oddities. */
  issues: string[];
}

export type IcsResult<T> = { ok: true; value: T } | { ok: false; issues: { message: string }[] };

interface Line {
  name: string;
  params: Record<string, string>;
  value: string;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** RFC 5545 §3.1: a CRLF followed by a space or tab continues the previous line. */
export function unfoldLines(text: string): string[] {
  const raw = text.replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  for (const line of raw) {
    if ((line.startsWith(" ") || line.startsWith("\t")) && out.length > 0) {
      out[out.length - 1] += line.slice(1);
    } else if (line.length > 0) {
      out.push(line);
    }
  }
  return out;
}

function parseLine(line: string): Line | null {
  const colon = line.indexOf(":");
  if (colon < 0) return null;
  const head = line.slice(0, colon);
  const value = line.slice(colon + 1);
  const parts = head.split(";");
  const name = parts[0].toUpperCase();
  const params: Record<string, string> = {};
  for (const part of parts.slice(1)) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    params[part.slice(0, eq).toUpperCase()] = part.slice(eq + 1).replace(/^"|"$/g, "");
  }
  return { name, params, value };
}

function unescapeText(value: string): string {
  return value.replace(/\\n/gi, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\");
}

function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

/** Parse `20260102`, `20260102T090000`, `20260102T090000Z`. */
export function parseStamp(value: string, params: Record<string, string> = {}): IcsStamp | null {
  const text = value.trim().toUpperCase();
  const dateOnly = /^(\d{4})(\d{2})(\d{2})$/.exec(text);
  if (dateOnly) {
    return {
      y: Number(dateOnly[1]),
      m: Number(dateOnly[2]),
      d: Number(dateOnly[3]),
      hh: 0,
      mi: 0,
      ss: 0,
      utc: false,
      allDay: true,
      tzid: params.TZID,
    };
  }
  const full = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/.exec(text);
  if (!full) return null;
  return {
    y: Number(full[1]),
    m: Number(full[2]),
    d: Number(full[3]),
    hh: Number(full[4]),
    mi: Number(full[5]),
    ss: Number(full[6]),
    utc: full[7] === "Z",
    allDay: params.VALUE === "DATE",
    tzid: params.TZID,
  };
}

/** `2026-01-02 09:00` (or `2026-01-02` for all-day stamps). */
export function formatStamp(stamp: IcsStamp | null): string {
  if (!stamp) return "";
  const date = `${stamp.y}-${pad(stamp.m)}-${pad(stamp.d)}`;
  if (stamp.allDay) return date;
  const time = `${pad(stamp.hh)}:${pad(stamp.mi)}`;
  const zone = stamp.utc ? "Z" : stamp.tzid ? ` ${stamp.tzid}` : "";
  return `${date} ${time}${zone}`;
}

/** Serial day number used for recurrence arithmetic (UTC, no DST surprises). */
function toSerial(stamp: IcsStamp): number {
  return Math.floor(Date.UTC(stamp.y, stamp.m - 1, stamp.d, stamp.hh, stamp.mi, stamp.ss) / 1000);
}

function fromSerial(seconds: number, template: IcsStamp): IcsStamp {
  const d = new Date(seconds * 1000);
  return {
    y: d.getUTCFullYear(),
    m: d.getUTCMonth() + 1,
    d: d.getUTCDate(),
    hh: d.getUTCHours(),
    mi: d.getUTCMinutes(),
    ss: d.getUTCSeconds(),
    utc: template.utc,
    allDay: template.allDay,
    tzid: template.tzid,
  };
}

export function parseIcs(text: string): IcsResult<IcsCalendar> {
  const lines = unfoldLines(text).map(parseLine).filter((line): line is Line => line !== null);
  if (!lines.some((line) => line.name === "BEGIN" && line.value.toUpperCase() === "VCALENDAR")) {
    return { ok: false, issues: [{ message: "没有找到 BEGIN:VCALENDAR —— 这看起来不是 iCalendar 文件。" }] };
  }

  const calendar: IcsCalendar = {
    prodId: "",
    version: "",
    calendarName: "",
    events: [],
    timezones: [],
    issues: [],
  };

  let inEvent = false;
  let event: Partial<IcsEvent> & { attendees: string[]; categories: string[] } = { attendees: [], categories: [] };
  let eventLines: string[] = [];
  let inTimezone = false;
  let depth = 0;

  for (const line of lines) {
    const value = line.value.trim();

    if (line.name === "BEGIN") {
      const component = value.toUpperCase();
      depth += 1;
      if (component === "VEVENT") {
        inEvent = true;
        event = { attendees: [], categories: [] };
        eventLines = [];
      } else if (component === "VTIMEZONE") {
        inTimezone = true;
      } else if (component !== "VCALENDAR" && !inEvent && component !== "STANDARD" && component !== "DAYLIGHT") {
        calendar.issues.push(`跳过了未支持的组件 ${component}。`);
      }
      continue;
    }

    if (line.name === "END") {
      const component = value.toUpperCase();
      depth = Math.max(0, depth - 1);
      if (component === "VEVENT" && inEvent) {
        inEvent = false;
        if (!event.start) {
          calendar.issues.push(`事件「${event.summary || "(无标题)"}」没有 DTSTART，已跳过。`);
        } else {
          calendar.events.push({
            uid: event.uid || "",
            summary: event.summary || "(无标题)",
            description: event.description || "",
            location: event.location || "",
            start: event.start,
            end: event.end ?? null,
            allDay: event.start.allDay,
            rrule: event.rrule || "",
            status: event.status || "",
            organizer: event.organizer || "",
            attendees: event.attendees,
            categories: event.categories,
            raw: eventLines.join("\n"),
          });
        }
      } else if (component === "VTIMEZONE") {
        inTimezone = false;
      }
      continue;
    }

    if (inEvent) eventLines.push(`${line.name}${Object.keys(line.params).length ? ";" + Object.entries(line.params).map(([k, v]) => `${k}=${v}`).join(";") : ""}:${line.value}`);

    if (inTimezone) {
      if (line.name === "TZID") calendar.timezones.push(value);
      continue;
    }
    if (!inEvent) {
      if (line.name === "PRODID") calendar.prodId = value;
      else if (line.name === "VERSION") calendar.version = value;
      else if (line.name === "X-WR-CALNAME") calendar.calendarName = unescapeText(value);
      continue;
    }

    switch (line.name) {
      case "UID":
        event.uid = value;
        break;
      case "SUMMARY":
        event.summary = unescapeText(value);
        break;
      case "DESCRIPTION":
        event.description = unescapeText(value);
        break;
      case "LOCATION":
        event.location = unescapeText(value);
        break;
      case "DTSTART": {
        const stamp = parseStamp(value, line.params);
        if (stamp) event.start = stamp;
        else calendar.issues.push(`DTSTART 的值「${value}」看不懂。`);
        break;
      }
      case "DTEND": {
        const stamp = parseStamp(value, line.params);
        if (stamp) event.end = stamp;
        break;
      }
      case "DURATION":
        // Kept in the raw block; DTEND is what the table reports.
        break;
      case "RRULE":
        event.rrule = value;
        break;
      case "STATUS":
        event.status = value;
        break;
      case "ORGANIZER":
        event.organizer = line.params.CN ? unescapeText(line.params.CN) : value.replace(/^mailto:/i, "");
        break;
      case "ATTENDEE":
        event.attendees.push(line.params.CN ? unescapeText(line.params.CN) : value.replace(/^mailto:/i, ""));
        break;
      case "CATEGORIES":
        event.categories.push(...value.split(",").map((entry) => unescapeText(entry.trim())).filter(Boolean));
        break;
      default:
        break;
    }
  }

  if (calendar.events.length === 0) calendar.issues.push("日历里没有任何可用的 VEVENT。");
  return { ok: true, value: calendar };
}

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export const ICS_CSV_COLUMNS = ["开始", "结束", "全天", "标题", "地点", "组织者", "参与人", "重复规则", "状态", "UID"] as const;

/** Events → CSV in the column order this module also reads back. */
export function eventsToCsv(events: IcsEvent[]): string {
  const rows = [ICS_CSV_COLUMNS.join(",")];
  for (const event of events) {
    rows.push(
      [
        formatStamp(event.start),
        formatStamp(event.end),
        event.allDay ? "是" : "否",
        event.summary,
        event.location,
        event.organizer,
        event.attendees.join("; "),
        event.rrule,
        event.status,
        event.uid,
      ]
        .map((cell) => csvCell(cell))
        .join(","),
    );
  }
  return rows.join("\n");
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        current += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      cells.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  cells.push(current);
  return cells;
}

/** `2026-01-02 09:00` or `2026-01-02T09:00` back into a stamp. */
function stampFromText(text: string): IcsStamp | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?\s*(Z)?$/.exec(trimmed);
  if (!match) return null;
  return {
    y: Number(match[1]),
    m: Number(match[2]),
    d: Number(match[3]),
    hh: match[4] ? Number(match[4]) : 0,
    mi: match[5] ? Number(match[5]) : 0,
    ss: match[6] ? Number(match[6]) : 0,
    utc: Boolean(match[7]),
    allDay: !match[4],
  };
}

/** CSV (produced by `eventsToCsv`, or a hand-made sheet with the same headers) → calendar. */
export function csvToCalendar(text: string): IcsResult<IcsCalendar> {
  const lines = text.replace(/\r\n?/g, "\n").split("\n").filter((line) => line.trim().length > 0);
  if (lines.length < 2) return { ok: false, issues: [{ message: "至少需要一行表头和一行事件。" }] };
  const header = splitCsvLine(lines[0]).map((cell) => cell.trim());
  const index = (names: string[]) => header.findIndex((cell) => names.includes(cell));
  const iStart = index(["开始", "start", "Start", "DTSTART"]);
  const iEnd = index(["结束", "end", "End", "DTEND"]);
  const iSummary = index(["标题", "summary", "Summary", "subject"]);
  if (iStart < 0 || iSummary < 0) return { ok: false, issues: [{ message: "表头需要「开始」和「标题」两列。" }] };
  const iLocation = index(["地点", "location", "Location"]);
  const iOrganizer = index(["组织者", "organizer", "Organizer"]);
  const iAttendees = index(["参与人", "attendees", "Attendees"]);
  const iRule = index(["重复规则", "rrule", "RRULE"]);
  const iUid = index(["UID", "uid"]);
  const iAllDay = index(["全天", "all day", "allday"]);

  const events: IcsEvent[] = [];
  const issues: string[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cells = splitCsvLine(lines[i]);
    const start = stampFromText(cells[iStart] ?? "");
    if (!start) {
      issues.push(`第 ${i + 1} 行的开始时间「${cells[iStart] ?? ""}」无法解析，已跳过。`);
      continue;
    }
    const end = iEnd >= 0 ? stampFromText(cells[iEnd] ?? "") : null;
    events.push({
      uid: iUid >= 0 ? cells[iUid] ?? "" : `craftisle-${i}@local`,
      summary: cells[iSummary] ?? "(无标题)",
      description: "",
      location: iLocation >= 0 ? cells[iLocation] ?? "" : "",
      start,
      end,
      allDay: iAllDay >= 0 ? (cells[iAllDay] ?? "").trim() === "是" : start.allDay,
      rrule: iRule >= 0 ? cells[iRule] ?? "" : "",
      status: "",
      organizer: iOrganizer >= 0 ? cells[iOrganizer] ?? "" : "",
      attendees: iAttendees >= 0 ? (cells[iAttendees] ?? "").split(";").map((s) => s.trim()).filter(Boolean) : [],
      categories: [],
      raw: "",
    });
  }
  if (events.length === 0) return { ok: false, issues: issues.map((message) => ({ message })) };
  return {
    ok: true,
    value: { prodId: "-//craftisle//ICS from CSV//EN", version: "2.0", calendarName: "", events, timezones: [], issues },
  };
}

export interface MergeStats {
  kept: number;
  duplicates: number;
  total: number;
}

export interface MergeResult {
  ics: string;
  stats: MergeStats;
  issues: string[];
}

/** Stable key: UID plus the start instant, falling back to title plus start. */
function eventKey(event: IcsEvent): string {
  const start = event.start ? toSerial(event.start) : 0;
  return `${event.uid || event.summary}#${start}`;
}

/** Union of several calendars; a second copy is dropped, the first one kept. */
export function mergeCalendars(calendars: IcsCalendar[], name = "Merged calendar"): MergeResult {
  const seen = new Map<string, IcsEvent>();
  const issues: string[] = [];
  let total = 0;
  for (const calendar of calendars) {
    for (const event of calendar.events) {
      total += 1;
      const key = eventKey(event);
      if (seen.has(key)) {
        issues.push(`重复事件「${event.summary}」已合并。`);
        continue;
      }
      seen.set(key, event);
    }
  }
  const events = [...seen.values()].sort((a, b) => (a.start ? toSerial(a.start) : 0) - (b.start ? toSerial(b.start) : 0));
  const ics = buildCalendar(events, name);
  return { ics, stats: { kept: events.length, duplicates: total - events.length, total }, issues };
}

function icsStamp(stamp: IcsStamp | null): string {
  if (!stamp) return "";
  const date = `${stamp.y}${pad(stamp.m)}${pad(stamp.d)}`;
  if (stamp.allDay) return date;
  return `${date}T${pad(stamp.hh)}${pad(stamp.mi)}${pad(stamp.ss)}${stamp.utc ? "Z" : ""}`;
}

/** `bob@example.com` → `mailto:bob@example.com`; anything else is kept as text. */
function address(value: string): string {
  const text = value.trim();
  return text.includes("@") ? `mailto:${text}` : escapeText(text);
}

export function buildCalendar(events: IcsEvent[], name = "Calendar"): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//craftisle//Calendar tools//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeText(name)}`,
  ];
  for (const event of events) {
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${event.uid || `${event.summary.replace(/\s+/g, "-")}@craftisle.local`}`);
    lines.push(`DTSTAMP:${icsStamp({ y: 1970, m: 1, d: 1, hh: 0, mi: 0, ss: 0, utc: true, allDay: false })}`);
    if (event.start) lines.push(`DTSTART${event.allDay ? ";VALUE=DATE" : ""}:${icsStamp(event.start)}`);
    if (event.end) lines.push(`DTEND${event.end.allDay ? ";VALUE=DATE" : ""}:${icsStamp(event.end)}`);
    lines.push(`SUMMARY:${escapeText(event.summary)}`);
    if (event.description) lines.push(`DESCRIPTION:${escapeText(event.description)}`);
    if (event.location) lines.push(`LOCATION:${escapeText(event.location)}`);
    if (event.organizer) lines.push(`ORGANIZER:${address(event.organizer)}`);
    for (const attendee of event.attendees) lines.push(`ATTENDEE:${address(attendee)}`);
    if (event.rrule) lines.push(`RRULE:${event.rrule}`);
    if (event.status) lines.push(`STATUS:${event.status}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export interface EventInput {
  summary: string;
  start: string;
  minutes: number;
  location?: string;
  description?: string;
  allDay?: boolean;
  organizer?: string;
}

/** One event from a form: a start `datetime-local` string plus a duration. */
export function buildEvent(input: EventInput): IcsResult<string> {
  const start = stampFromText(input.start.replace("T", " "));
  if (!start) return { ok: false, issues: [{ message: "开始时间看不懂，用 2026-01-02 09:00 或 2026-01-02T09:00。" }] };
  if (input.allDay) start.allDay = true;
  const minutes = input.allDay ? 0 : input.minutes;
  if (!Number.isFinite(minutes) || minutes < 0) return { ok: false, issues: [{ message: "时长需要是 0 或正数的分钟数。" }] };
  const end = minutes > 0 ? fromSerial(toSerial(start) + Math.round(minutes * 60), start) : null;
  const event: IcsEvent = {
    uid: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}@craftisle.local`,
    summary: input.summary.trim() || "(无标题)",
    description: input.description ?? "",
    location: input.location ?? "",
    start,
    end,
    allDay: Boolean(input.allDay),
    rrule: "",
    status: "CONFIRMED",
    organizer: input.organizer ?? "",
    attendees: [],
    categories: [],
    raw: "",
  };
  return { ok: true, value: buildCalendar([event], event.summary) };
}

export interface Rrule {
  freq: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
  interval: number;
  count: number | null;
  until: IcsStamp | null;
  byDay: string[];
  raw: string;
}

const WEEKDAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

export function parseRrule(text: string): IcsResult<Rrule> {
  const body = text.trim().replace(/^RRULE:/i, "");
  const fields = new Map<string, string>();
  for (const part of body.split(";")) {
    const eq = part.indexOf("=");
    if (eq > 0) fields.set(part.slice(0, eq).toUpperCase(), part.slice(eq + 1).toUpperCase());
  }
  const freq = fields.get("FREQ");
  if (!freq) return { ok: false, issues: [{ message: "RRULE 里缺少 FREQ。" }] };
  if (!["DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(freq)) {
    return { ok: false, issues: [{ message: `暂不支持 FREQ=${freq}，目前支持 DAILY / WEEKLY / MONTHLY / YEARLY。` }] };
  }
  const interval = Math.max(1, Number(fields.get("INTERVAL") || 1));
  const countText = fields.get("COUNT");
  const untilText = fields.get("UNTIL");
  const byDay = (fields.get("BYDAY") || "")
    .split(",")
    .map((day) => day.trim().slice(-2))
    .filter((day) => WEEKDAYS.includes(day));
  return {
    ok: true,
    value: {
      freq: freq as Rrule["freq"],
      interval: Number.isFinite(interval) ? interval : 1,
      count: countText ? Number(countText) : null,
      until: untilText ? parseStamp(untilText) : null,
      byDay,
      raw: body,
    },
  };
}

/** Occurrence starts, DTSTART included, capped at `limit` (default 100). */
export function expandRrule(dtstart: IcsStamp, rule: Rrule, limit = 100): IcsStamp[] {
  const out: IcsStamp[] = [];
  const startSerial = toSerial(dtstart);
  const untilSerial = rule.until ? toSerial(rule.until) : null;
  const stop = rule.count ? Math.min(rule.count, limit) : limit;

  const push = (stamp: IcsStamp) => {
    if (out.length >= stop) return false;
    if (untilSerial !== null && toSerial(stamp) > untilSerial) return false;
    out.push(stamp);
    return true;
  };

  if (rule.freq === "DAILY") {
    for (let step = 0; out.length < stop; step += 1) {
      const stamp = fromSerial(startSerial + step * rule.interval * 86400, dtstart);
      if (untilSerial !== null && toSerial(stamp) > untilSerial) break;
      if (rule.byDay.length > 0 && !rule.byDay.includes(WEEKDAYS[new Date(toSerial(stamp) * 1000).getUTCDay()])) continue;
      if (!push(stamp)) break;
      if (step > limit * 500) break;
    }
    return out;
  }

  if (rule.freq === "WEEKLY") {
    const startDate = new Date(startSerial * 1000);
    const days = rule.byDay.length > 0 ? rule.byDay : [WEEKDAYS[startDate.getUTCDay()]];
    const offsets = days.map((day) => (WEEKDAYS.indexOf(day) - startDate.getUTCDay() + 7) % 7).sort((a, b) => a - b);
    for (let week = 0; out.length < stop && week < limit * 5; week += 1) {
      let advanced = false;
      for (const offset of offsets) {
        const stamp = fromSerial(startSerial + (week * rule.interval * 7 + offset) * 86400, dtstart);
        if (toSerial(stamp) < startSerial) continue;
        if (untilSerial !== null && toSerial(stamp) > untilSerial) continue;
        if (!push(stamp)) break;
        advanced = true;
      }
      if (!advanced && week > rule.interval * 60) break;
    }
    return out;
  }

  if (rule.freq === "MONTHLY") {
    for (let step = 0; out.length < stop && step < limit * 5; step += 1) {
      const monthIndex = dtstart.m - 1 + step * rule.interval;
      const y = dtstart.y + Math.floor(monthIndex / 12);
      const m = (monthIndex % 12) + 1;
      const probe = { ...dtstart, y, m, d: 1 };
      const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
      if (dtstart.d > daysInMonth) continue;
      probe.d = dtstart.d;
      if (untilSerial !== null && toSerial(probe) > untilSerial) break;
      if (!push(probe)) break;
    }
    return out;
  }

  for (let step = 0; out.length < stop && step < limit * 5; step += 1) {
    const probe = { ...dtstart, y: dtstart.y + step * rule.interval };
    const daysInMonth = new Date(Date.UTC(probe.y, probe.m, 0)).getUTCDate();
    if (probe.d > daysInMonth) continue;
    if (untilSerial !== null && toSerial(probe) > untilSerial) break;
    if (!push(probe)) break;
  }
  return out;
}

/** One Chinese sentence describing a rule, for the header of an expansion. */
export function describeRrule(rule: Rrule): string {
  const unit = { DAILY: "天", WEEKLY: "周", MONTHLY: "月", YEARLY: "年" }[rule.freq];
  const every = rule.interval === 1 ? `每${unit}` : `每 ${rule.interval} ${unit}`;
  const dayNames: Record<string, string> = { SU: "周日", MO: "周一", TU: "周二", WE: "周三", TH: "周四", FR: "周五", SA: "周六" };
  const days = rule.byDay.length > 0 ? `（${rule.byDay.map((day) => dayNames[day]).join("、")}）` : "";
  const ends = rule.count ? `，共 ${rule.count} 次` : rule.until ? `，到 ${formatStamp(rule.until)}` : "，无结束";
  return `${every}${days}${ends}`;
}
