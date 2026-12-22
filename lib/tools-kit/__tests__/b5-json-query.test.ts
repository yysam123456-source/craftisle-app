import { describe, expect, it } from "vitest";
import { applyMergePatch, applyPatch } from "../json-patch";
import { formatPointer, getAtPointer, parsePointer, removeAtPointer, setAtPointer } from "../json-pointer";
import { redactJson, hashValue, maskValue } from "../json-redactor";
import { inferSchema, schemaExample } from "../json-schema-infer";
import { queryJsonPath, type Json } from "../jsonpath";

describe("json pointer", () => {
  it("unescapes ~1 and ~0", () => {
    expect(parsePointer("/a~1b/c~0d")).toEqual(["a/b", "c~d"]);
    expect(formatPointer(["a/b", "c~d"])).toBe("/a~1b/c~0d");
  });

  it("reads nested members and array indices", () => {
    const doc = { a: [{ b: 1 }, { b: 2 }] };
    expect(getAtPointer(doc as Json, "/a/1/b")).toBe(2);
    expect(getAtPointer(doc as Json, "/a/2/b")).toBeUndefined();
    expect(getAtPointer(doc as Json, "/a/x/b")).toBeUndefined();
  });

  it("sets and removes through an existing parent", () => {
    const doc: Json = { a: [1, 2, 3] };
    setAtPointer(doc, "/a/1", 9);
    expect(doc).toEqual({ a: [1, 9, 3] });
    expect(removeAtPointer(doc, "/a/0")).toBe(1);
    expect(doc).toEqual({ a: [9, 3] });
  });

  it("refuses a missing parent instead of creating one", () => {
    expect(() => setAtPointer({} as Json, "/nope/x", 1)).toThrow(/does not exist/);
  });
});

describe("json patch", () => {
  const doc = { name: "Widget", price: 12.5, tags: ["new"] };

  it("applies add, replace and remove in order", () => {
    const result = applyPatch(doc, [
      { op: "replace", path: "/price", value: 9.99 },
      { op: "add", path: "/tags/-", value: "sale" },
      { op: "remove", path: "/name" },
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toEqual({ price: 9.99, tags: ["new", "sale"] });
    expect(result.steps).toHaveLength(3);
    expect(doc).toEqual({ name: "Widget", price: 12.5, tags: ["new"] });
  });

  it("stops at the operation whose test fails", () => {
    const result = applyPatch(doc, [
      { op: "test", path: "/name", value: "Widget" },
      { op: "replace", path: "/name", value: "Gadget" },
      { op: "test", path: "/name", value: "Widget" },
      { op: "remove", path: "/tags" },
    ]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.index).toBe(2);
    expect(result.error).toContain("Test failed");
  });

  it("inserts before the given index and supports move and copy", () => {
    const result = applyPatch({ a: [1, 3], b: { c: 5 } }, [
      { op: "add", path: "/a/1", value: 2 },
      { op: "move", from: "/b/c", path: "/a/3" },
      { op: "copy", from: "/a/0", path: "/first" },
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toEqual({ a: [1, 2, 3, 5], b: {}, first: 1 });
  });

  it("refuses to move a value into its own child", () => {
    const result = applyPatch({ a: { b: { c: 1 } } }, [{ op: "move", from: "/a", path: "/a/b/x" }]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("own children");
  });

  it("reports an unknown op", () => {
    const result = applyPatch({}, [{ op: "frobnicate", path: "/x" }]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("Unknown op");
  });

  it("applies a merge patch with null as deletion", () => {
    const merged = applyMergePatch({ a: 1, b: { c: 2, d: 3 } }, { a: null, b: { d: null, e: 4 }, f: 5 });
    expect(merged).toEqual({ b: { c: 2, e: 4 }, f: 5 });
  });
});

describe("json redactor", () => {
  const doc = {
    user: { id: 42, email: "ada@example.com", password: "hunter2-but-longer", apiKey: "sk_live_9f8e7d6c5b4a" },
    sessions: [{ sessionId: "abc123", expires: "2026-12-23T00:00:00Z" }],
  };

  it("matches key names case-insensitively at any depth", () => {
    const report = redactJson(doc as never, { keys: ["password", "apikey", "sessionid"], mode: "label" });
    expect(report.hits.map((hit) => hit.path)).toEqual(["$.user.password", "$.user.apiKey", "$.sessions[0].sessionId"]);
    expect(report.byKey).toEqual({ password: 1, apiKey: 1, sessionId: 1 });
    const value = report.value as { user: Record<string, unknown> };
    expect(value.user.password).toBe("[redacted]");
    expect(value.user.id).toBe(42);
  });

  it("honours a custom label and keeps the shape", () => {
    const report = redactJson(doc as never, { keys: ["password"], mode: "label", label: "***" });
    expect((report.value as { user: Record<string, unknown> }).user.password).toBe("***");
  });

  it("masks all but the last characters", () => {
    expect(maskValue("abcdefghij")).toBe("*******hij");
    expect(maskValue("ab")).toBe("****");
    const report = redactJson({ password: "supersecret1234" } as never, { keys: ["password"], mode: "mask" });
    expect((report.value as { password: string }).password.endsWith("234")).toBe(true);
  });

  it("hashes deterministically and differently for different secrets", () => {
    expect(hashValue("a")).toBe(hashValue("a"));
    expect(hashValue("a")).not.toBe(hashValue("b"));
    expect(hashValue("a")).toMatch(/^sha256:[0-9a-f]{16}$/);
  });

  it("leaves the document alone when no keys are configured", () => {
    const report = redactJson(doc as never, { keys: [], mode: "label" });
    expect(report.value).toEqual(doc);
    expect(report.hits).toHaveLength(0);
  });
});

describe("jsonpath", () => {
  const doc = {
    store: {
      book: [
        { title: "A", price: 8.95, tags: ["poetry"] },
        { title: "B", price: 12.99, tags: [] },
        { title: "C", price: 8.99, tags: ["fiction"] },
      ],
      bicycle: { color: "red", price: 19.95 },
    },
    expensive: 10,
  };

  const values = (path: string) => {
    const result = queryJsonPath(doc as Json, path);
    expect(result.ok).toBe(true);
    if (!result.ok) return [];
    return result.matches.map((match) => match.value);
  };

  it("reads a child path", () => {
    expect(values("$.store.bicycle.color")).toEqual(["red"]);
  });

  it("filters with a comparison", () => {
    expect(values("$.store.book[?(@.price < 9)].title")).toEqual(["A", "C"]);
  });

  it("matches paths in RFC 9535 style", () => {
    const result = queryJsonPath(doc as Json, "$.store.book[0].title");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.matches[0].path).toBe("$['store']['book'][0]['title']");
  });

  it("supports recursive descent and wildcards", () => {
    expect(values("$..price").sort()).toEqual([8.95, 8.99, 12.99, 19.95].sort());
    expect(values("$.store.book[*].title")).toEqual(["A", "B", "C"]);
    expect(values("$.store.*")).toHaveLength(2);
  });

  it("supports slices including a negative step", () => {
    expect(values("$.store.book[0:2].title")).toEqual(["A", "B"]);
    expect(values("$.store.book[-1:].title")).toEqual(["C"]);
    expect(values("$.store.book[::-1].title")).toEqual(["C", "B", "A"]);
  });

  it("combines filters with boolean logic", () => {
    expect(values("$.store.book[?(@.tags && @.price > 9)]")).toEqual([]);
    expect(values("$.store.book[?(@.price > 9 || @.title == 'A')].title")).toEqual(["A", "B"]);
  });

  it("treats a missing member as no match, not as an error", () => {
    expect(values("$.store.book[?(@.nope > 1)]")).toEqual([]);
  });

  it("rejects unions and bad syntax with a readable message", () => {
    const union = queryJsonPath(doc as Json, "$['store','x']");
    expect(union.ok).toBe(false);
    if (union.ok) return;
    expect(union.error).toContain("unions");

    const bad = queryJsonPath(doc as Json, "store.book");
    expect(bad.ok).toBe(false);
  });
});

describe("json schema inference", () => {
  const samples = [
    { id: 1, email: "ada@example.com", plan: "free", created: "2026-01-04T10:00:00Z", tags: ["a"] },
    { id: 2, email: "lin@example.com", plan: "pro", created: "2026-02-11T08:30:00Z", tags: ["a", "b"], note: null },
  ];

  const schema = inferSchema(samples as never);
  const properties = schema.properties as Record<string, Record<string, unknown>>;

  it("requires only the keys present in every sample", () => {
    expect(schema.required).toEqual(["created", "email", "id", "plan", "tags"]);
    expect(properties.note).toBeDefined();
    expect(properties.note.type).toBe("null");
  });

  it("detects formats", () => {
    expect(properties.email.format).toBe("email");
    expect(properties.created.format).toBe("date-time");
    expect(properties.tags.type).toBe("array");
  });

  it("emits an enum only for a small repeated string set", () => {
    expect(properties.plan.enum).toEqual(["free", "pro"]);
    expect(properties.id.enum).toBeUndefined();
  });

  it("merges number and string into a type list", () => {
    const merged = inferSchema([{ seats: 3 }, { seats: "7" }] as never);
    const seats = (merged.properties as Record<string, Record<string, unknown>>).seats.type as string[];
    expect([...seats].sort()).toEqual(["number", "string"]);
  });

  it("builds a deterministic example from a schema", () => {
    const example = schemaExample({
      type: "object",
      required: ["id", "email"],
      properties: {
        id: { type: "integer", minimum: 1 },
        email: { type: "string", format: "email" },
        plan: { type: "string", enum: ["free", "pro"] },
        nick: { type: "string" },
      },
    } as never);
    expect(example).toEqual({ id: 1, email: "user@example.com", plan: "free", nick: "string" });
  });

  it("resolves local $ref and merges allOf", () => {
    const example = schemaExample({
      definitions: { name: { type: "string", default: "ada" } },
      allOf: [{ type: "object", properties: { first: { $ref: "#/definitions/name" } } }],
    } as never);
    expect(example).toEqual({ first: "ada" });
  });

  it("reports a $ref cycle instead of looping", () => {
    expect(() => schemaExample({ properties: { self: { $ref: "#" } }, type: "object" } as never)).toThrow();
  });
});
