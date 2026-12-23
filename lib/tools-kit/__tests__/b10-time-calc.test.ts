import { describe, expect, it } from "vitest";
import { clockText, isoWeek, isoWeekRange, isoWeeksInYear, overlapHours, pace, playback, workHours, zoneTimes } from "../time-calc";

describe("ISO week", () => {
  it("puts 1 January 2026 in week 1 of 2026 (Thursday rule)", () => {
    const week = isoWeek(new Date(2026, 0, 1));
    expect(week.year).toBe(2026);
    expect(week.week).toBe(1);
    expect(week.weekday).toBe(4);
  });

  it("rolls late December into the next ISO year", () => {
    expect(isoWeek(new Date(2024, 11, 30))).toMatchObject({ year: 2025, week: 1 });
    expect(isoWeek(new Date(2021, 0, 1))).toMatchObject({ year: 2020, week: 53 });
  });

  it("knows which years have 53 weeks", () => {
    expect(isoWeeksInYear(2020)).toBe(53);
    expect(isoWeeksInYear(2026)).toBe(53);
    expect(isoWeeksInYear(2025)).toBe(52);
  });

  it("returns Monday to Sunday of the week", () => {
    const { monday, sunday } = isoWeekRange(new Date(2026, 0, 4)); // a Thursday
    expect(monday.getUTCDate()).toBe(29);
    expect(monday.getUTCMonth()).toBe(11);
    expect(sunday.getUTCDate()).toBe(4);
    expect(sunday.getUTCMonth()).toBe(0);
  });
});

describe("work hours", () => {
  it("deducts a lunch break once per day", () => {
    const result = workHours({
      start: new Date(2026, 0, 5, 9, 0),
      end: new Date(2026, 0, 5, 17, 0),
      skipWeekends: true,
      breakMinutes: 60,
      maxHoursPerDay: 0,
    });
    expect(result.hours).toBeCloseTo(7, 6);
    expect(result.days).toBe(1);
    expect(result.breakHours).toBeCloseTo(1, 6);
  });

  it("skips the weekend and counts it", () => {
    const result = workHours({
      start: new Date(2026, 0, 2, 9, 0), // Friday
      end: new Date(2026, 0, 6, 17, 0), // Tuesday
      skipWeekends: true,
      breakMinutes: 0,
      maxHoursPerDay: 0,
    });
    expect(result.weekendDays).toBe(2);
    // Elapsed hours per day: Friday 09:00–24:00, Monday all day, Tuesday to 17:00.
    expect(result.hours).toBeCloseTo(56, 3);
    expect(result.days).toBe(3);
  });

  it("caps long days when a ceiling is set", () => {
    const result = workHours({
      start: new Date(2026, 0, 5, 8, 0),
      end: new Date(2026, 0, 5, 20, 0),
      skipWeekends: false,
      breakMinutes: 0,
      maxHoursPerDay: 8,
    });
    expect(result.hours).toBeCloseTo(8, 6);
    expect(result.rawHours).toBeCloseTo(8, 6);
  });

  it("returns zeros for a backwards range", () => {
    const result = workHours({
      start: new Date(2026, 0, 6, 9, 0),
      end: new Date(2026, 0, 5, 9, 0),
      skipWeekends: true,
      breakMinutes: 0,
      maxHoursPerDay: 0,
    });
    expect(result.hours).toBe(0);
  });
});

describe("playback and pace", () => {
  it("shortens runtime by the speed factor", () => {
    const result = playback(60, 1.5);
    expect(result.minutes).toBe(40);
    expect(result.seconds).toBe(0);
    expect(result.perHourSaved).toBeCloseTo(20, 6);
  });

  it("computes pace, speed and splits", () => {
    const result = pace({ distanceKm: 10, seconds: 3000 });
    expect(result.paceSecondsPerKm).toBeCloseTo(300, 6);
    expect(result.speedKmh).toBeCloseTo(12, 6);
    expect(result.paceSecondsPerMile).toBeCloseTo(482.8, 1);
    expect(result.splits).toHaveLength(10);
    expect(result.splits[9].seconds).toBe(3000);
  });

  it("formats clock text", () => {
    expect(clockText(305)).toBe("5:05");
    expect(clockText(3725)).toBe("1:02:05");
    expect(clockText(Number.NaN)).toBe("—");
  });
});

describe("zones", () => {
  it("reads real offsets from the platform tz database", () => {
    const winter = new Date(Date.UTC(2026, 0, 15, 12, 0));
    const zones = zoneTimes(winter, ["UTC", "Asia/Shanghai", "America/New_York", "Europe/London"]);
    const byZone = Object.fromEntries(zones.map((entry) => [entry.zone, entry]));
    expect(byZone.UTC.offsetMinutes).toBe(0);
    expect(byZone["Asia/Shanghai"].offsetMinutes).toBe(480);
    expect(byZone["Asia/Shanghai"].time).toBe("20:00");
    expect(byZone["America/New_York"].offsetMinutes).toBe(-300);
    expect(byZone["Europe/London"].offsetMinutes).toBe(0);
  });

  it("accounts for daylight saving in summer", () => {
    const summer = new Date(Date.UTC(2026, 6, 15, 12, 0));
    const zones = zoneTimes(summer, ["Europe/London", "America/New_York"]);
    const byZone = Object.fromEntries(zones.map((entry) => [entry.zone, entry]));
    expect(byZone["Europe/London"].offsetMinutes).toBe(60);
    expect(byZone["America/New_York"].offsetMinutes).toBe(-240);
  });

  it("marks the day shift across the date line", () => {
    const at = new Date(Date.UTC(2026, 0, 15, 20, 0));
    const zones = zoneTimes(at, ["Asia/Shanghai", "Pacific/Auckland"]);
    expect(zones[0].date).toBe("2026-01-16");
    expect(zones[0].dayShift).toBe(1);
  });

  it("computes overlap between two working windows", () => {
    const start = 9 * 3600;
    const end = 17 * 3600;
    expect(overlapHours(start, end, 480, start, end, 480)).toBeCloseTo(8, 6);
    expect(overlapHours(start, end, 480, 8 * 3600, 16 * 3600, 0)).toBeCloseTo(1, 6);
  });
});
