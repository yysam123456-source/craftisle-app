import { describe, expect, it } from "vitest";
import {
  COLOUR_STEPS,
  formatGlReport,
  gradientStops,
  gradeBanding,
  inferTier,
  maxChannelJump,
  mixHex,
  nextStepIndex,
  parseHex,
  stepAt,
  toHex,
} from "../display-test";
import { parseGuests, planToText, renderSeatingSvg, seatGuests } from "../seating";

describe("colour sweep", () => {
  it("has unique ids and valid hex", () => {
    const ids = new Set(COLOUR_STEPS.map((s) => s.id));
    expect(ids.size).toBe(COLOUR_STEPS.length);
    for (const s of COLOUR_STEPS) expect(() => parseHex(s.hex)).not.toThrow();
  });

  it("wraps in both directions", () => {
    expect(stepAt(0).id).toBe("black");
    expect(stepAt(COLOUR_STEPS.length).id).toBe("black");
    expect(stepAt(-1).id).toBe(COLOUR_STEPS[COLOUR_STEPS.length - 1].id);
    expect(nextStepIndex(COLOUR_STEPS.length - 1)).toBe(0);
  });

  it("rejects a malformed colour", () => {
    expect(() => parseHex("#12")).toThrow(/not a hex colour/);
  });
});

describe("gradient sampling", () => {
  it("ends are exact and the middle is the average", () => {
    const stops = gradientStops("#000000", "#ffffff", 5);
    expect(stops[0]).toBe("#000000");
    expect(stops[4]).toBe("#ffffff");
    expect(stops[2]).toBe("#808080");
  });

  it("clamps the step count and never returns one stop", () => {
    expect(gradientStops("#000000", "#ffffff", 1)).toHaveLength(2);
    expect(gradientStops("#000000", "#ffffff", 999)).toHaveLength(64);
  });

  it("jump shrinks as steps grow, and grading follows the jump", () => {
    const coarse = maxChannelJump(gradientStops("#000000", "#ffffff", 4)); // 255/3 = 85
    const fine = maxChannelJump(gradientStops("#000000", "#ffffff", 32));
    expect(coarse).toBe(85);
    expect(fine).toBeLessThanOrEqual(9);
    expect(gradeBanding(1).grade).toBe("smooth");
    expect(gradeBanding(5).grade).toBe("slight");
    expect(gradeBanding(40).grade).toBe("visible");
  });

  it("mix clamps outside 0..1 and rounds", () => {
    expect(mixHex("#000000", "#ffffff", -1)).toBe("#000000");
    expect(mixHex("#000000", "#ffffff", 2)).toBe("#ffffff");
    expect(toHex(300, -20, 127.6)).toBe("#ff0080");
  });
});

describe("GPU report", () => {
  it("prefers unmasked fields and lists limits", () => {
    const text = formatGlReport({
      vendor: "Google Inc.",
      renderer: "ANGLE (Intel)",
      unmaskedVendor: "Intel",
      unmaskedRenderer: "Intel UHD 630",
      limits: { MAX_TEXTURE_SIZE: 16384, MAX_VERTEX_ATTRIBS: 16 },
    });
    expect(text).toContain("GPU 型号: Intel UHD 630");
    expect(text).toContain("GL_RENDERER: ANGLE (Intel)");
    expect(text).toContain("MAX_TEXTURE_SIZE: 16384");
    expect(text).not.toContain("被浏览器禁用");
  });

  it("says so when the extension is blocked", () => {
    const text = formatGlReport({
      vendor: "WebKit",
      renderer: "WebKit WebGL",
      unmaskedVendor: null,
      unmaskedRenderer: null,
      limits: {},
      extensionsUnavailable: true,
    });
    expect(text).toContain("被浏览器禁用");
    expect(text).toContain("GPU 型号: WebKit WebGL");
  });

  it("tiers by limits, not by name", () => {
    expect(inferTier({ MAX_TEXTURE_SIZE: 16384, MAX_VERTEX_ATTRIBS: 16, MAX_VARYING_VECTORS: 32 }).tier).toBe("high");
    expect(inferTier({ MAX_TEXTURE_SIZE: 8192, MAX_VERTEX_ATTRIBS: 16 }).tier).toBe("mid");
    expect(inferTier({ MAX_TEXTURE_SIZE: 4096 }).tier).toBe("low");
    expect(inferTier({}).tier).toBe("unknown");
  });
});

describe("guest parsing", () => {
  it("reads name, group, comments and blanks", () => {
    const guests = parseGuests("# 备注\n张伟, 张家\n李娜\n王芳\t王家\n\n");
    expect(guests).toEqual([
      { name: "张伟", group: "张家" },
      { name: "李娜", group: "未分组" },
      { name: "王芳", group: "王家" },
    ]);
  });

  it("merges a multi-word group", () => {
    expect(parseGuests("陈明, 大学 同学")[0].group).toBe("大学 同学");
  });
});

describe("seating", () => {
  const guests = parseGuests(
    ["张伟, 张家", "张敏, 张家", "张涛, 张家", "李娜, 李家", "李强, 李家", "王芳, 王家", "赵磊, 王家", "孙悦"].join("\n"),
  );

  it("keeps a group at one table when it fits", () => {
    const plan = seatGuests(guests, 3, 4);
    for (const name of ["张家", "李家", "王家"]) {
      const tables = plan.tables.filter((t) => t.seats.some((s) => s.group === name));
      expect(tables).toHaveLength(1);
    }
    expect(plan.waiting).toHaveLength(0);
    expect(plan.totalGuests).toBe(8);
  });

  it("flags a group larger than one table instead of splitting silently", () => {
    const big = parseGuests(["a, 大组", "b, 大组", "c, 大组", "d, 大组", "e, 大组"].join("\n"));
    const plan = seatGuests(big, 3, 4);
    expect(plan.splitGroups).toEqual([{ group: "大组", size: 5 }]);
  });

  it("reports everyone who does not fit", () => {
    const plan = seatGuests(guests, 1, 3);
    expect(plan.waiting).toHaveLength(5);
    expect(plan.totalSeats).toBe(3);
  });

  it("clamps the table count and capacity", () => {
    const plan = seatGuests(guests, 0, 1);
    expect(plan.tables).toHaveLength(1);
    expect(plan.tables[0].capacity).toBe(2);
  });

  it("text mentions the shortfall", () => {
    const text = planToText(seatGuests(guests, 1, 3));
    expect(text).toContain("待安排（5 人");
  });

  it("draws one circle per table plus one per seated guest", () => {
    const plan = seatGuests(guests, 3, 4);
    const svg = renderSeatingSvg(plan);
    const circles = (svg.match(/<circle /g) ?? []).length;
    expect(circles).toBe(plan.tables.length + guests.length);
    expect(svg).toContain("第 1 桌");
  });
});
