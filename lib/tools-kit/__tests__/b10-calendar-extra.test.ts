import { describe, expect, it } from "vitest";
import {
  formatDuration,
  habitStreak,
  lunarFestivalsOfYear,
  lunarToSolar,
  monthDates,
  nextAlarmDelay,
  rotateShifts,
  scheduleRows,
  solarToLunar,
} from "../calendar-extra";

describe("solarToLunar", () => {
  it("maps new year day", () => {
    const lunar = solarToLunar(2026, 2, 17);
    expect([lunar.month, lunar.day, lunar.leap]).toEqual([1, 1, false]);
    expect(lunar.monthName).toBe("正月");
    expect(lunar.dayName).toBe("初一");
    expect(lunar.label).toBe("春节");
  });

  it("maps a mid month day", () => {
    const lunar = solarToLunar(2026, 12, 23);
    expect(lunar.month).toBe(11);
    expect(lunar.day).toBe(15);
    expect(lunar.dayName).toBe("十五");
  });

  it("flags leap months", () => {
    const lunar = solarToLunar(2025, 8, 1);
    expect(lunar.leap).toBe(true);
    expect(lunar.month).toBe(6);
    expect(lunar.monthName).toBe("闰六月");
    expect(lunar.label).toBeNull();
  });

  it("labels mid autumn", () => {
    expect(solarToLunar(2026, 9, 25).label).toBe("中秋节");
  });

  it("labels new year eve", () => {
    expect(solarToLunar(2026, 2, 16).label).toBe("除夕");
  });

  it("cycles the zodiac", () => {
    expect(solarToLunar(2026, 2, 17).zodiac).toBe("马");
    expect(solarToLunar(2024, 2, 10).zodiac).toBe("龙");
  });
});

describe("lunarToSolar", () => {
  it("inverts the new year", () => {
    expect(lunarToSolar(2026, 1, 1)).toEqual({ year: 2026, month: 2, day: 17 });
  });

  it("inverts a leap month", () => {
    expect(lunarToSolar(2025, 6, 1, true)).toEqual({ year: 2025, month: 7, day: 25 });
  });

  it("rejects impossible dates", () => {
    expect(lunarToSolar(2026, 13, 1)).toBeNull();
    expect(lunarToSolar(2026, 1, 31)).toBeNull();
    expect(lunarToSolar(2026, 6, 1, true)).toBeNull();
  });
});

describe("nextAlarmDelay", () => {
  const now = new Date(2026, 11, 23, 8, 0, 0);

  it("returns the gap later today", () => {
    expect(nextAlarmDelay(now, 9, 30)).toBe(90 * 60 * 1000);
  });

  it("rolls to tomorrow when the time has passed", () => {
    expect(nextAlarmDelay(now, 7, 0)).toBe(23 * 60 * 60 * 1000);
  });

  it("honours a weekday filter", () => {
    const delay = nextAlarmDelay(now, 7, 0, [1]);
    const target = new Date(now.getTime() + delay);
    expect(target.getDay()).toBe(1);
  });

  it("formats durations", () => {
    expect(formatDuration(3_723_000)).toBe("01:02:03");
  });
});

describe("schedules", () => {
  it("builds hourly rows", () => {
    const rows = scheduleRows(9, 17, 60);
    expect(rows).toHaveLength(8);
    expect(rows[0]).toEqual({ label: "09:00", minutes: 540 });
    expect(rows[7].label).toBe("16:00");
  });

  it("rotates a shift pattern", () => {
    const cells = rotateShifts("2026-12-23", ["早", "中", "晚", "休"], 5);
    expect(cells.map((cell) => cell.shift)).toEqual(["早", "中", "晚", "休", "早"]);
    expect(cells[2].date).toBe("2026-12-25");
    expect(rotateShifts("2026-12-23", [], 3)).toEqual([]);
  });

  it("counts habit streaks", () => {
    const marks = ["2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23"];
    expect(habitStreak(marks, "2026-12-23")).toEqual({ current: 4, longest: 4 });
    expect(habitStreak(["2026-12-20", "2026-12-21", "2026-12-22"], "2026-12-23")).toEqual({ current: 3, longest: 3 });
    expect(habitStreak(["2026-12-20"], "2026-12-23")).toEqual({ current: 0, longest: 1 });
  });

  it("lists festivals for a lunar year", () => {
    const hits = lunarFestivalsOfYear(2026);
    expect(hits[0].name).toBe("春节");
    expect(hits[0].solar).toEqual({ year: 2026, month: 2, day: 17 });
    expect(hits.map((hit) => hit.name)).toContain("中秋节");
  });

  it("lists month dates including leap years", () => {
    expect(monthDates(2024, 2)).toHaveLength(29);
    expect(monthDates(2026, 12)).toHaveLength(31);
    expect(monthDates(2026, 12)[0]).toBe("2026-12-01");
  });
});
