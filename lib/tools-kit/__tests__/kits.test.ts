import { describe, expect, it } from "vitest";

import { ageOn, calendarDiff, businessDaysBetween, fromDayNumber, nextBirthday, toDayNumber, computeDateAge } from "../date-age";
import { evaluate, autoCloseParens, formatValue } from "../expr";
import { convertSubtitles, detectFormat, formatAssTime, parseSubtitles } from "../subtitle";
import { validateJsonSchema, issuesToText } from "../json-schema";
import { generateFromText } from "../json-to-zod";
import { hexToRgb, rgbToHex, rgbToHsl, hslToRgb, contrastRatio, parseCssColor } from "../color";
import { convertToAll } from "../css-units";
import { repairJson } from "../json-repair";
import { validateEmail, validateEmailList } from "../email";
import { joinCsvFiles } from "../csv-join";
import { mergeCsvFiles } from "../csv-merge";
import { buildUtmUrls, readUtmParams } from "../utm";
import { computeCells, presetForCount, swapOrder } from "../collage";
import { tableToCsv } from "../pdf-tables";

describe("date-age", () => {
  it("round-trips day numbers", () => {
    for (const [y, m, d] of [
      [1970, 1, 1],
      [2000, 2, 29],
      [2026, 12, 20],
      [1899, 12, 31],
    ]) {
      const date = { year: y, month: m, day: d };
      expect(fromDayNumber(toDayNumber(date))).toEqual(date);
    }
    expect(toDayNumber({ year: 1970, month: 1, day: 1 })).toBe(0);
  });

  it("computes age and the calendar gap", () => {
    const birth = { year: 2000, month: 5, day: 10 };
    const asOf = { year: 2026, month: 12, day: 20 };
    const age = ageOn(birth, asOf);
    expect(age.years).toBe(26);
    expect(age.months).toBe(7);
    expect(age.days).toBe(10);
    expect(calendarDiff(birth, asOf)).toEqual({ years: 26, months: 7, days: 10 });
  });

  it("handles a February 29 birthday in a non-leap year", () => {
    const next = nextBirthday({ year: 2000, month: 2, day: 29 }, { year: 2026, month: 1, day: 1 });
    expect(next.date).toEqual({ year: 2026, month: 2, day: 28 });
    expect(next.note).toBeTruthy();
  });

  it("counts Monday to Friday days", () => {
    // 2026-12-20 is a Sunday; the following Mon–Fri week is 5 days.
    const start = { year: 2026, month: 12, day: 20 };
    const end = { year: 2026, month: 12, day: 27 };
    expect(businessDaysBetween(start, end)).toBe(5);
  });

  it("reports a readable issue for reversed dates", () => {
    const outcome = computeDateAge({ birth: "2026-01-01", asOf: "2020-01-01" });
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.issues[0].message).toContain("after the reference date");
  });
});

describe("expr", () => {
  const ok = (input: string, angleMode: "deg" | "rad" = "rad") => {
    const result = evaluate(input, { angleMode });
    if (!result.ok) throw new Error(result.error.message);
    return result.value;
  };

  it("respects precedence and parentheses", () => {
    expect(ok("2 + 3 * 4")).toBe(14);
    expect(ok("(2 + 3) * 4")).toBe(20);
    expect(ok("2 ^ 3 ^ 2")).toBe(512);
  });

  it("supports implicit multiplication, factorial and functions", () => {
    expect(ok("2(3+4)")).toBe(14);
    expect(ok("3!")).toBe(6);
    expect(ok("sqrt(16) + abs(-2)")).toBe(6);
    expect(ok("sin(30)", "deg")).toBeCloseTo(0.5, 10);
    expect(ok("log(1000)")).toBeCloseTo(3, 10);
  });

  it("auto-closes missing parentheses", () => {
    expect(autoCloseParens("2*(3+4")).toBe("2*(3+4)");
    expect(ok("2*(3+4")).toBe(14);
  });

  it("reports a position on failure", () => {
    const bad = evaluate("2 * (3 + )");
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error.message).toMatch(/at \d+/);
    const divZero = evaluate("1/0");
    expect(divZero.ok).toBe(false);
  });

  it("formats values without float noise", () => {
    expect(formatValue(0.1 + 0.2)).toBe("0.3");
    expect(formatValue(4)).toBe("4");
  });
});

describe("subtitle", () => {
  const srt = "1\n00:00:01,000 --> 00:00:03,500\nHello there\n\n2\n00:00:04,000 --> 00:00:06,000\nSecond line\n";

  it("detects the format", () => {
    expect(detectFormat(srt)).toBe("srt");
    expect(detectFormat("WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nHi")).toBe("vtt");
    expect(detectFormat("[Events]\nDialogue: 0,0:00:01.00,0:00:02.00,Default,,0,0,0,,Hi")).toBe("ass");
  });

  it("parses cues", () => {
    const parsed = parseSubtitles(srt, "srt");
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value).toHaveLength(2);
      expect(parsed.value[0].startMs).toBe(1000);
      expect(parsed.value[0].text).toBe("Hello there");
    }
  });

  it("converts srt → vtt and shifts the timeline", () => {
    const result = convertSubtitles(srt, { from: "srt", to: "vtt", offsetMs: 500 });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.text.startsWith("WEBVTT")).toBe(true);
      expect(result.value.text).toContain("00:00:01.500 --> 00:00:04.000");
      expect(result.value.cueCount).toBe(2);
    }
  });

  it("clamps a negative shift at zero", () => {
    const result = convertSubtitles(srt, { from: "srt", to: "srt", offsetMs: -5000 });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.firstStartMs).toBe(0);
  });

  it("rounds ASS centiseconds without losing the carry", () => {
    // Regression: 59999 ms used to render as "0:00:59.100" (three-digit field,
    // no carry into the seconds) because the remainder was rounded on its own.
    expect(formatAssTime(59999)).toBe("0:01:00.00");
    expect(formatAssTime(1995)).toBe("0:00:02.00");
    expect(formatAssTime(0)).toBe("0:00:00.00");
    expect(formatAssTime(61010)).toBe("0:01:01.01");
    expect(formatAssTime(3600000)).toBe("1:00:00.00");
  });

  it("keeps SRT → ASS → SRT times stable", () => {
    const source = "1\n00:00:01,995 --> 00:00:03,995\nCarry\n\n1\n00:00:59,999 --> 00:01:00,000\nEdge\n";
    const toAss = convertSubtitles(source, { from: "srt", to: "ass" });
    expect(toAss.ok).toBe(true);
    if (!toAss.ok) return;
    expect(toAss.value.text).toContain("0:00:02.00,0:00:04.00");
    expect(toAss.value.text).toContain("0:01:00.00,0:01:00.00");

    const backToSrt = convertSubtitles(toAss.value.text, { from: "ass", to: "srt" });
    expect(backToSrt.ok).toBe(true);
    if (!backToSrt.ok) return;
    // ASS has centisecond precision, so 1995 ms becomes 2000 ms — but it must
    // land on 2.000 and never drift backwards to 1.100.
    expect(backToSrt.value.text).toContain("00:00:02,000 --> 00:00:04,000");
    const reparsed = parseSubtitles(backToSrt.value.text, "srt");
    expect(reparsed.ok).toBe(true);
    if (reparsed.ok) expect(reparsed.value[0].startMs).toBe(2000);
  });
});

describe("json-schema", () => {
  const schema = {
    type: "object",
    required: ["name", "price"],
    properties: {
      name: { type: "string", minLength: 1 },
      price: { type: "number", minimum: 0 },
      tags: { type: "array", items: { type: "string" }, uniqueItems: true },
    },
  };

  it("accepts a valid document", () => {
    const result = validateJsonSchema({ name: "Widget", price: 1.5, tags: ["a", "b"] }, schema);
    expect(result.valid).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it("reports the failing path", () => {
    const result = validateJsonSchema({ price: "free", tags: ["a", "a"] }, schema);
    expect(result.valid).toBe(false);
    const text = issuesToText(result.issues);
    expect(text).toContain("$.name");
    expect(text).toContain("expected number, got string");
    expect(text).toContain("$.tags[1]");
  });

  it("follows local $ref", () => {
    const withRef = {
      definitions: { money: { type: "number" } },
      type: "object",
      properties: { total: { $ref: "#/definitions/money" } },
    };
    expect(validateJsonSchema({ total: 10 }, withRef).valid).toBe(true);
    expect(validateJsonSchema({ total: "10" }, withRef).valid).toBe(false);
  });
});

describe("json-to-zod", () => {
  it("generates both TypeScript and Zod", () => {
    const result = generateFromText('{"id":1,"owner":{"email":"a@b.co"}}', {
      rootName: "User",
      style: "interface",
      inferTypes: true,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.typescript).toContain("export interface User");
      expect(result.value.typescript).toContain("owner: {");
      expect(result.value.zod).toContain("export const UserSchema = z.object(");
      expect(result.value.combined).toContain("z.infer<typeof UserSchema>");
    }
  });

  it("fails readably on invalid JSON", () => {
    const result = generateFromText("{oops}");
    expect(result.ok).toBe(false);
  });
});

describe("color", () => {
  it("round-trips hex → hsl → hex", () => {
    const rgb = hexToRgb("#3b82f6");
    expect(rgb).not.toBeNull();
    if (!rgb) return;
    expect(rgbToHex(rgb)).toBe("#3b82f6");
    expect(rgbToHex(hslToRgb(rgbToHsl(rgb)))).toBe("#3b82f6");
  });

  it("computes WCAG contrast", () => {
    const white = { r: 255, g: 255, b: 255, a: 1 };
    const black = { r: 0, g: 0, b: 0, a: 1 };
    expect(contrastRatio(white, black)).toBeCloseTo(21, 1);
  });

  it("parses css colour syntax", () => {
    expect(parseCssColor("#fff").ok).toBe(true);
    expect(parseCssColor("rgb(1 2 3)").ok).toBe(true);
    expect(parseCssColor("hsl(210 50% 40%)").ok).toBe(true);
    expect(parseCssColor("not-a-colour").ok).toBe(false);
  });
});

describe("css-units", () => {
  it("converts with a custom root and parent", () => {
    const result = convertToAll(24, "px", { rootPx: 16, parentPx: 12 });
    expect(result.rem).toBeCloseTo(1.5);
    expect(result.em).toBeCloseTo(2);
    expect(result.percent).toBeCloseTo(200);
  });

  it("converts rem back to px", () => {
    expect(convertToAll(1.5, "rem", { rootPx: 16, parentPx: 16 }).px).toBeCloseTo(24);
  });
});

describe("json-repair", () => {
  it("fixes comments, quotes and trailing commas", () => {
    const result = repairJson("{ // note\n 'a': 1, b: True, }");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.valid).toBe(true);
      expect(JSON.parse(result.value.text)).toEqual({ a: 1, b: true });
      expect(result.value.fixes.length).toBeGreaterThan(2);
    }
  });

  it("closes a truncated document", () => {
    const result = repairJson('{"a": [1, 2');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.valid).toBe(true);
      expect(JSON.parse(result.value.text)).toEqual({ a: [1, 2] });
    }
  });

  it("strips a JSONP wrapper", () => {
    const result = repairJson('callback({"ok": true});');
    expect(result.ok).toBe(true);
    if (result.ok && result.value.valid) expect(JSON.parse(result.value.text)).toEqual({ ok: true });
  });

  it("leaves valid JSON alone", () => {
    const result = repairJson('{"a":1}');
    expect(result.ok && result.value.fixes).toHaveLength(0);
  });
});

describe("email", () => {
  it("accepts ordinary addresses", () => {
    expect(validateEmail("ada@example.com").valid).toBe(true);
    expect(validateEmail("a.b+tag@sub.example.co.uk").valid).toBe(true);
  });

  it("rejects obvious problems", () => {
    expect(validateEmail("not-an-email").valid).toBe(false);
    expect(validateEmail("a@@b.com").valid).toBe(false);
    expect(validateEmail("a..b@example.com").valid).toBe(false);
    expect(validateEmail("a@example").valid).toBe(false);
  });

  it("suggests a correction for a mistyped domain", () => {
    const check = validateEmail("ada@gmial.com");
    expect(check.valid).toBe(true);
    expect(check.suggestion).toBe("ada@gmail.com");
  });

  it("de-duplicates a list case-insensitively", () => {
    const result = validateEmailList("a@b.co\nA@B.CO\nbad");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.checks).toHaveLength(2);
      expect(result.value.duplicateCount).toBe(1);
      expect(result.value.invalidCount).toBe(1);
    }
  });
});

describe("csv", () => {
  it("merges by header union, not by position", () => {
    const result = mergeCsvFiles([
      { name: "a.csv", text: "id,name\n1,Ada" },
      { name: "b.csv", text: "name,id,role\nGrace,2,Admiral" },
    ]);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.headers).toEqual(["id", "name", "role"]);
      expect(result.value.csv).toContain("1,Ada,");
      expect(result.value.csv).toContain("2,Grace,Admiral");
    }
  });

  it("joins on a key column", () => {
    const result = joinCsvFiles("id,order\n1,Book\n2,Mug", "id,price\n1,12\n3,5", {
      leftKey: "id",
      rightKey: "id",
      how: "left",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.matched).toBe(1);
      expect(result.value.rowCount).toBe(2);
      expect(result.value.csv).toContain("1,Book,12");
    }
  });
});

describe("utm", () => {
  it("replaces existing utm parameters instead of duplicating them", () => {
    const result = buildUtmUrls("https://example.com/p?utm_source=old&x=1", {
      source: "news",
      medium: "email",
      campaign: "spring",
      term: "",
      content: "",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      const url = result.value.urls[0];
      expect(url).toContain("x=1");
      expect(url.match(/utm_source/g)).toHaveLength(1);
      expect(url).toContain("utm_source=news");
      expect(readUtmParams(url)?.params.source).toBe("news");
    }
  });

  it("keeps relative paths relative", () => {
    const result = buildUtmUrls("/pricing", {
      source: "s",
      medium: "m",
      campaign: "c",
      term: "",
      content: "",
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.urls[0].startsWith("/pricing?")).toBe(true);
  });
});

describe("collage", () => {
  it("lays out cells inside the canvas", () => {
    const cells = computeCells(4, 2, 2, 1200, 800, 16);
    expect(cells).toHaveLength(4);
    expect(cells[0].x).toBe(16);
    expect(cells[3].y + cells[3].h).toBeCloseTo(800 - 16, 5);
  });

  it("picks the smallest fitting preset", () => {
    expect(presetForCount(4).cols * presetForCount(4).rows).toBe(4);
    expect(presetForCount(7).cols * presetForCount(7).rows).toBeGreaterThanOrEqual(7);
  });

  it("swaps order entries", () => {
    expect(swapOrder([0, 1, 2], 0, 1)).toEqual([1, 0, 2]);
    expect(swapOrder([0, 1], 0, 5)).toEqual([0, 1]);
  });
});

describe("pdf tables", () => {
  it("serialises a table to csv", () => {
    const csv = tableToCsv({ page: 1, columns: 2, rows: [["a", "b"], ["1,5", 'say "hi"']] });
    expect(csv).toContain('"1,5"');
    expect(csv).toContain('"say ""hi"""');
  });
});
