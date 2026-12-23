import { describe, expect, it } from "vitest";
import {
  buildCalendar,
  buildEvent,
  csvToCalendar,
  describeRrule,
  eventsToCsv,
  expandRrule,
  formatStamp,
  mergeCalendars,
  parseIcs,
  parseRrule,
  parseStamp,
  unfoldLines,
} from "../ics";

const ICS = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "PRODID:-//Google Inc//Google Calendar 70.9054//EN",
  "X-WR-CALNAME:Team",
  "BEGIN:VEVENT",
  "UID:a1@example.com",
  "DTSTART:20260105T090000Z",
  "DTEND:20260105T100000Z",
  "SUMMARY:Weekly sync\\, product",
  "LOCATION:Room 3",
  "DESCRIPTION:Line one\\nLine two",
  "ORGANIZER;CN=Yang Kai:mailto:yang@example.com",
  "ATTENDEE;CN=Li:mailto:li@example.com",
  "ATTENDEE:mailto:wang@example.com",
  "RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=5",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:b2@example.com",
  "DTSTART;VALUE=DATE:20260210",
  "SUMMARY:Holiday",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");

describe("unfoldLines", () => {
  it("joins continuation lines", () => {
    expect(unfoldLines("SUMMARY:Long\r\n  text\r\nUID:x")).toEqual(["SUMMARY:Long text", "UID:x"]);
  });
});

describe("parseIcs", () => {
  it("reads events, escapes, attendees and the calendar name", () => {
    const result = parseIcs(ICS);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const { value } = result;
    expect(value.calendarName).toBe("Team");
    expect(value.events).toHaveLength(2);

    const [first, second] = value.events;
    expect(first.summary).toBe("Weekly sync, product");
    expect(first.description).toBe("Line one\nLine two");
    expect(first.start?.utc).toBe(true);
    expect(formatStamp(first.start)).toBe("2026-01-05 09:00Z");
    expect(first.organizer).toBe("Yang Kai");
    expect(first.attendees).toEqual(["Li", "wang@example.com"]);
    expect(first.rrule).toBe("FREQ=WEEKLY;BYDAY=MO;COUNT=5");

    expect(second.allDay).toBe(true);
    expect(formatStamp(second.start)).toBe("2026-02-10");
  });

  it("reports an event without DTSTART instead of inventing a date", () => {
    const result = parseIcs(
      ["BEGIN:VCALENDAR", "BEGIN:VEVENT", "SUMMARY:No date", "END:VEVENT", "END:VCALENDAR"].join("\n"),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.events).toHaveLength(0);
    expect(result.value.issues.join(" ")).toContain("DTSTART");
  });

  it("rejects text that is not a calendar", () => {
    const result = parseIcs("hello world");
    expect(result.ok).toBe(false);
  });
});

describe("parseStamp", () => {
  it("handles date, UTC and TZID forms", () => {
    expect(parseStamp("20260102")?.allDay).toBe(true);
    expect(parseStamp("20260102T090000Z")?.utc).toBe(true);
    expect(parseStamp("20260102T090000", { TZID: "Asia/Shanghai" })?.tzid).toBe("Asia/Shanghai");
    expect(parseStamp("nonsense")).toBeNull();
  });
});

describe("eventsToCsv / csvToCalendar", () => {
  it("round-trips a calendar through the table", () => {
    const parsed = parseIcs(ICS);
    if (!parsed.ok) throw new Error("parse failed");
    const csv = eventsToCsv(parsed.value.events);
    expect(csv.split("\n")[0]).toContain("开始,结束,全天");
    expect(csv).toContain('"Weekly sync, product"');

    const back = csvToCalendar(csv);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.value.events).toHaveLength(2);
    expect(back.value.events[0].summary).toBe("Weekly sync, product");
    expect(formatStamp(back.value.events[0].start)).toBe("2026-01-05 09:00Z");
    expect(back.value.events[0].attendees).toEqual(["Li", "wang@example.com"]);
    expect(back.value.events[1].allDay).toBe(true);
  });

  it("refuses a table without start or title", () => {
    expect(csvToCalendar("a,b\n1,2").ok).toBe(false);
  });
});

describe("mergeCalendars", () => {
  it("drops the same UID at the same instant and sorts by start", () => {
    const one = parseIcs(ICS);
    const two = parseIcs(ICS.replace("b2@example.com", "c3@example.com"));
    if (!one.ok || !two.ok) throw new Error("parse failed");
    const merged = mergeCalendars([one.value, two.value]);
    expect(merged.stats.total).toBe(4);
    expect(merged.stats.kept).toBe(3);
    expect(merged.stats.duplicates).toBe(1);
    expect(merged.ics.indexOf("20260105")).toBeLessThan(merged.ics.indexOf("20260210"));

    const reread = parseIcs(merged.ics);
    expect(reread.ok).toBe(true);
    if (!reread.ok) return;
    expect(reread.value.events).toHaveLength(3);
  });
});

describe("buildEvent", () => {
  it("writes a parseable single-event calendar with an end", () => {
    const built = buildEvent({ summary: "Review; Q1", start: "2026-03-04T14:30", minutes: 90, location: "Zoom" });
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const reread = parseIcs(built.value);
    expect(reread.ok).toBe(true);
    if (!reread.ok) return;
    const event = reread.value.events[0];
    expect(event.summary).toBe("Review; Q1");
    expect(formatStamp(event.start)).toBe("2026-03-04 14:30");
    expect(formatStamp(event.end)).toBe("2026-03-04 16:00");
  });

  it("rejects a broken start", () => {
    expect(buildEvent({ summary: "x", start: "tomorrow", minutes: 30 }).ok).toBe(false);
  });
});

describe("parseRrule / expandRrule", () => {
  const start = parseStamp("20260105T090000")!; // a Monday

  it("expands DAILY with COUNT", () => {
    const rule = parseRrule("FREQ=DAILY;COUNT=3");
    if (!rule.ok) throw new Error("rule failed");
    const days = expandRrule(start, rule.value).map(formatStamp);
    expect(days).toEqual(["2026-01-05 09:00", "2026-01-06 09:00", "2026-01-07 09:00"]);
  });

  it("expands WEEKLY on selected weekdays", () => {
    const rule = parseRrule("RRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=4");
    if (!rule.ok) throw new Error("rule failed");
    const days = expandRrule(start, rule.value).map((stamp) => formatStamp(stamp).slice(0, 10));
    expect(days).toEqual(["2026-01-05", "2026-01-07", "2026-01-12", "2026-01-14"]);
  });

  it("skips months that have no 31st", () => {
    const rule = parseRrule("FREQ=MONTHLY;COUNT=3");
    if (!rule.ok) throw new Error("rule failed");
    const jan31 = parseStamp("20260131T080000")!;
    const days = expandRrule(jan31, rule.value).map((stamp) => formatStamp(stamp).slice(0, 10));
    expect(days).toEqual(["2026-01-31", "2026-03-31", "2026-05-31"]);
  });

  it("stops at UNTIL and honours the cap", () => {
    const rule = parseRrule("FREQ=DAILY;INTERVAL=2;UNTIL=20260111T000000");
    if (!rule.ok) throw new Error("rule failed");
    expect(expandRrule(start, rule.value).map((stamp) => formatStamp(stamp).slice(0, 10))).toEqual([
      "2026-01-05",
      "2026-01-07",
      "2026-01-09",
    ]);
    const open = parseRrule("FREQ=DAILY");
    if (!open.ok) throw new Error("rule failed");
    expect(expandRrule(start, open.value, 10)).toHaveLength(10);
  });

  it("rejects unsupported or malformed rules", () => {
    expect(parseRrule("BYDAY=MO").ok).toBe(false);
    expect(parseRrule("FREQ=HOURLY").ok).toBe(false);
  });

  it("describes a rule in one sentence", () => {
    const rule = parseRrule("FREQ=WEEKLY;INTERVAL=2;BYDAY=MO;COUNT=6");
    if (!rule.ok) throw new Error("rule failed");
    expect(describeRrule(rule.value)).toBe("每 2 周（周一），共 6 次");
  });
});

describe("buildCalendar", () => {
  it("produces CRLF lines and a readable name", () => {
    const ics = buildCalendar([], "Sales, 2026");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("X-WR-CALNAME:Sales\\, 2026");
  });
});
