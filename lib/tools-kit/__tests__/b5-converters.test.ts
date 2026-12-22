import { describe, expect, it } from "vitest";
import { convertData, parseData, serializeData } from "../data-convert";
import { jsonlToCsv, parseJsonl, toJsonl } from "../jsonlines";
import { parseToml, stringifyToml } from "../toml";

/**
 * The TOML reader and writer were checked against Python's tomllib/tomli_w
 * (independent implementations) in both directions; these tests pin the
 * behaviour that matters to the pages.
 */

describe("toml writer", () => {
  it("orders scalars before tables before arrays of tables", () => {
    const out = stringifyToml({
      title: "x",
      sub: { a: 1 },
      items: [{ id: 1 }],
    });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    const text = out.value;
    expect(text.indexOf("title")).toBeLessThan(text.indexOf("[sub]"));
    expect(text.indexOf("[sub]")).toBeLessThan(text.indexOf("[[items]]"));
  });

  it("escapes quotes, backslashes and control characters", () => {
    const out = stringifyToml({ q: 'he said "hi"\\ok', tab: "a\tb", nl: "a\nb" });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.value).toContain('q = "he said \\"hi\\"\\\\ok"');
    expect(out.value).toContain('tab = "a\\tb"');
    expect(out.value).toContain('nl = "a\\nb"');
  });

  it("refuses null with the path that holds it", () => {
    const out = stringifyToml({ outer: { inner: null } });
    expect(out.ok).toBe(false);
    if (out.ok) return;
    expect(out.issues[0].message).toContain("outer.inner");
  });

  it("refuses a non-object root", () => {
    const out = stringifyToml([1, 2]);
    expect(out.ok).toBe(false);
  });

  it("quotes keys that are not bare", () => {
    const out = stringifyToml({ "weird key": 1 });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.value.trim()).toBe('"weird key" = 1');
  });
});

describe("toml reader", () => {
  it("reads tables, arrays of tables, dotted keys and comments", () => {
    const text = [
      "# a comment",
      'title = "demo" # trailing comment',
      "count = 42",
      "ratio = 1.5e3",
      "big = 0x10",
      "oct = 0o10",
      "bin = 0b1010",
      "flag = true",
      "when = 2026-12-22T10:00:00Z",
      "list = [1, 2, 3,]",
      "multi = [",
      '  "a",',
      '  "b",',
      "]",
      "inline = { x = 1, y = 2 }",
      "nested.key = \"v\"",
      "",
      "[server]",
      'host = "h"',
      "",
      "[[items]]",
      "id = 1",
      "[[items]]",
      "id = 2",
    ].join("\n");
    const parsed = parseToml(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const value = parsed.value as Record<string, unknown>;
    expect(value.title).toBe("demo");
    expect(value.count).toBe(42);
    expect(value.ratio).toBe(1500);
    expect(value.big).toBe(16);
    expect(value.oct).toBe(8);
    expect(value.bin).toBe(10);
    expect(value.flag).toBe(true);
    expect(value.when).toBe("2026-12-22T10:00:00Z");
    expect(value.list).toEqual([1, 2, 3]);
    expect(value.multi).toEqual(["a", "b"]);
    expect(value.inline).toEqual({ x: 1, y: 2 });
    expect(value.nested).toEqual({ key: "v" });
    expect(value.server).toEqual({ host: "h" });
    expect(value.items).toEqual([{ id: 1 }, { id: 2 }]);
  });

  it("reports a duplicate key instead of dropping one silently", () => {
    const parsed = parseToml("a = 1\na = 2\n");
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.issues[0].message).toContain("defined twice");
  });

  it("reports an unclosed array", () => {
    const parsed = parseToml("a = [1, 2\n");
    expect(parsed.ok).toBe(false);
  });

  it("keeps multi-line basic strings", () => {
    const parsed = parseToml('text = """\nline1\nline2"""\n');
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect((parsed.value as Record<string, unknown>).text).toBe("line1\nline2");
  });
});

describe("data convert", () => {
  it("drops JSON nulls for TOML and lists them", () => {
    const result = convertData("json", "toml", '{"a":1,"n":null,"sub":{"m":null}}');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.droppedNulls).toEqual(["n", "sub.m"]);
    expect(result.value.output).not.toContain("null");
  });

  it("round-trips json through toml", () => {
    const json = '{"title":"x","n":1,"table":{"a":true},"rows":[{"id":1}]}';
    const toToml = convertData("json", "toml", json);
    expect(toToml.ok).toBe(true);
    if (!toToml.ok) return;
    const back = convertData("toml", "json", toToml.value.output);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(JSON.parse(back.value.output)).toEqual(JSON.parse(json));
  });

  it("round-trips toml through yaml", () => {
    const toml = 'title = "x"\n\n[server]\nport = 8080\n';
    const toYaml = convertData("toml", "yaml", toml);
    expect(toYaml.ok).toBe(true);
    if (!toYaml.ok) return;
    const back = convertData("yaml", "toml", toYaml.value.output);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.value.output).toContain("port = 8080");
  });

  it("rejects invalid JSON with the parser message", () => {
    const result = convertData("json", "toml", "{oops}");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues[0].message).toContain("Not valid JSON");
  });

  it("refuses to convert a format to itself", () => {
    const result = convertData("json", "json", "{}");
    expect(result.ok).toBe(false);
  });

  it("serialises an array to JSON Lines", () => {
    const out = serializeData("jsonl", [{ a: 1 }, { a: 2 }]);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.value.output).toBe('{"a":1}\n{"a":2}');
  });

  it("parses JSON Lines and refuses to guess about a bad line", () => {
    const good = parseData("jsonl", '{"a":1}\n\n{"a":2}\n');
    expect(good.ok).toBe(true);
    if (!good.ok) return;
    expect(good.value).toEqual([{ a: 1 }, { a: 2 }]);

    const bad = parseJsonl('{"a":1}\nnot json\n');
    expect(bad.ok).toBe(false);
    if (bad.ok) return;
    expect(bad.issues[0].message).toContain("Line 2");
  });

  it("writes one JSON value for a single object", () => {
    const out = toJsonl({ a: 1 });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.value).toBe('{"a":1}');
  });
});

describe("jsonl to csv", () => {
  it("takes the union of keys in first-seen order and leaves gaps empty", () => {
    const result = jsonlToCsv('{"a":1,"b":2}\n{"b":3,"c":4}\n');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.columns).toEqual(["a", "b", "c"]);
    expect(result.value.csv).toBe("a,b,c\r\n1,2,\r\n,3,4");
  });

  it("quotes cells with commas, quotes and newlines", () => {
    const result = jsonlToCsv('{"t":"a,b","q":"he said \\"hi\\"","n":"x\\ny"}\n');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.csv).toContain('"a,b"');
    expect(result.value.csv).toContain('"he said ""hi"""');
    expect(result.value.csv).toContain('"x\ny"');
  });

  it("keeps nested objects as compact JSON", () => {
    const result = jsonlToCsv('{"o":{"k":1},"l":[1,2]}\n');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.csv).toContain('"{""k"":1}"');
    expect(result.value.csv).toContain('"[1,2]"');
  });

  it("writes scalars as one columnless line each", () => {
    const result = jsonlToCsv("1\n2\n");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.columns).toEqual([]);
    expect(result.value.csv).toBe("1\n2");
  });
});
