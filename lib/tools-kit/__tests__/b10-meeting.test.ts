import { describe, expect, it } from "vitest";
import { findMeetingSlots, formatSlotClock, monthGrid } from "../meeting";

describe("meeting slots", () => {
  const from = new Date("2026-03-02T00:00:00Z");

  it("returns only fully inside slots when one exists", () => {
    const slots = findMeetingSlots({
      from,
      zones: ["Asia/Shanghai", "Asia/Tokyo"],
      startHour: 9,
      endHour: 18,
      durationMinutes: 60,
      days: 2,
    });
    expect(slots.length).toBeGreaterThan(0);
    expect(slots[0].totalPenalty).toBe(0);
    expect(slots[0].clocks.every((clock) => clock.hour >= 9 && clock.hour < 18)).toBe(true);
  });

  it("reports a penalty when the windows cannot overlap", () => {
    const slots = findMeetingSlots({
      from,
      zones: ["America/Los_Angeles", "Asia/Shanghai"],
      startHour: 9,
      endHour: 11,
      durationMinutes: 30,
      days: 1,
      limit: 3,
    });
    expect(slots[0].totalPenalty).toBeGreaterThan(0);
  });

  it("steps on the requested boundary", () => {
    const slots = findMeetingSlots({
      from,
      zones: ["UTC"],
      startHour: 0,
      endHour: 24,
      durationMinutes: 30,
      days: 1,
      stepMinutes: 60,
      limit: 4,
    });
    expect(slots[0].start.getMinutes()).toBe(0);
    expect(slots[1].start.getTime() - slots[0].start.getTime()).toBe(60 * 60 * 1000);
  });

  it("marks the next day on the clock label", () => {
    expect(formatSlotClock({ zone: "UTC", label: "UTC", hour: 7, minute: 5, dayShift: 1, penalty: 0 })).toBe("07:05 次日");
    expect(formatSlotClock({ zone: "UTC", label: "UTC", hour: 23, minute: 0, dayShift: 0, penalty: 0 })).toBe("23:00");
  });
});

describe("month grid", () => {
  it("starts on Monday and pads the tail", () => {
    const grid = monthGrid(2026, 3);
    expect(grid.weeks[0][0]).toBe(null);
    expect(grid.weeks.flat().filter((cell) => cell !== null)).toHaveLength(31);
    expect(grid.weeks.every((week) => week.length === 7)).toBe(true);
  });

  it("puts 1 January 2026 on a Thursday column", () => {
    const grid = monthGrid(2026, 1);
    const flat = grid.weeks.flat();
    expect(flat.indexOf(1)).toBe(3);
  });

  it("handles a February that starts on Monday", () => {
    const grid = monthGrid(2027, 2);
    expect(grid.weeks[0][0]).toBe(1);
    expect(grid.weeks.flat().filter((cell) => cell !== null)).toHaveLength(28);
  });
});
