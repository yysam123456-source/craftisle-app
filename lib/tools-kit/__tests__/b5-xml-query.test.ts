import { describe, expect, it } from "vitest";
import { parseXml, textContent, childElements, attributeValue, describeDocument, rootElement } from "../xml-dom";
import { xmlToJson, xmlToJsonText, DEFAULT_XML_OPTIONS } from "../xml-to-json";
import { evaluateXPath } from "../xpath";
import { runJmespath } from "../jmespath";
import { diffSchemas, formatSchemaDiff } from "../schema-diff";
import type { Json } from "../json-pointer";

const CATALOG = `<?xml version="1.0" encoding="UTF-8"?>
<!-- a tiny catalogue -->
<catalog owner="Ada">
  <book id="b1" class="fiction hardcover">
    <title>Alpha</title>
    <price currency="USD">8.95</price>
    <tags><tag>poetry</tag><tag>short</tag></tags>
  </book>
  <book id="b2" class="fiction">
    <title>Beta &amp; Gamma</title>
    <price currency="USD">12.99</price>
    <note><![CDATA[price < 15]]></note>
  </book>
  <book id="b3" class="reference">
    <title>Delta</title>
    <price currency="EUR">45.00</price>
  </book>
</catalog>`;

const parsed = parseXml(CATALOG);
const doc = parsed.ok ? parsed.value : null;

describe("xml-dom", () => {
  it("parses elements, attributes, comments and entities", () => {
    expect(parsed.ok).toBe(true);
    const root = rootElement(doc!)!;
    expect(root.name).toBe("catalog");
    expect(attributeValue(root, "owner")).toBe("Ada");
    expect(childElements(root)).toHaveLength(3);
    expect(textContent(childElements(root)[1])).toContain("Beta & Gamma");
    expect(textContent(childElements(root)[1])).toContain("price < 15");
  });

  it("summarises the tree", () => {
    const summary = describeDocument(doc!);
    expect(summary.root).toBe("catalog");
    expect(summary.elements).toBe(14);
    expect(summary.depth).toBe(4);
  });

  it("reports an unclosed element with its name", () => {
    const broken = parseXml("<a><b>text</a>");
    expect(broken.ok).toBe(false);
    if (!broken.ok) expect(broken.issues[0].message).toContain("</a> closes <b>");
  });

  it("reports a missing closing tag", () => {
    const broken = parseXml("<a><b>x</b>");
    expect(broken.ok).toBe(false);
    if (!broken.ok) expect(broken.issues[0].message).toContain("unclosed element");
  });

  it("rejects an attribute without quotes", () => {
    const broken = parseXml("<a id=1></a>");
    expect(broken.ok).toBe(false);
    if (!broken.ok) expect(broken.issues[0].message).toContain("not quoted");
  });

  it("rejects empty input", () => {
    expect(parseXml("   ").ok).toBe(false);
  });
});

describe("xml-to-json", () => {
  it("maps attributes, repeated children and text", () => {
    const json = xmlToJson(doc!) as Record<string, Record<string, unknown>>;
    const catalog = json.catalog as unknown as Record<string, unknown>;
    expect(catalog["@owner"]).toBe("Ada");
    const books = catalog.book as Record<string, unknown>[];
    expect(books).toHaveLength(3);
    expect(books[0]["@id"]).toBe("b1");
    expect(books[0].title).toBe("Alpha");
    expect((books[0].tags as Record<string, unknown>).tag).toEqual(["poetry", "short"]);
    expect((books[1].price as Record<string, unknown>)["@currency"]).toBe("USD");
    expect(books[1]["@class"]).toBe("fiction");
  });

  it("keeps numbers as strings unless coercion is on", () => {
    const strict = xmlToJson(doc!, DEFAULT_XML_OPTIONS) as Record<string, Record<string, unknown>>;
    const strictBooks = (strict.catalog as unknown as Record<string, unknown>).book as Record<string, unknown>[];
    expect((strictBooks[0].price as Record<string, unknown>)["#text"]).toBe("8.95");
    const coerced = xmlToJson(doc!, { ...DEFAULT_XML_OPTIONS, coerceTypes: true }) as Record<string, Record<string, unknown>>;
    const looseBooks = (coerced.catalog as unknown as Record<string, unknown>).book as Record<string, unknown>[];
    expect((looseBooks[0].price as Record<string, unknown>)["#text"]).toBe(8.95);
  });

  it("can drop attributes entirely", () => {
    const json = xmlToJson(doc!, { ...DEFAULT_XML_OPTIONS, attributePrefix: "" }) as Record<string, Record<string, unknown>>;
    expect((json.catalog as unknown as Record<string, unknown>)["@owner"]).toBeUndefined();
  });

  it("produces pretty JSON text", () => {
    const text = xmlToJsonText(doc!);
    expect(text.split("\n")[0]).toBe("{");
    expect(text).toContain('"title": "Alpha"');
  });
});

describe("xpath", () => {
  const run = (expression: string) => {
    const result = evaluateXPath(doc!, expression);
    if (!result.ok) throw new Error(result.issues[0].message);
    return result.value.matches;
  };

  it("selects children by name", () => {
    const titles = run("/catalog/book/title");
    expect(titles.map((match) => match.value)).toEqual(["Alpha", "Beta & Gamma", "Delta"]);
    expect(titles[0].path).toBe("/catalog/book[1]/title");
  });

  it("selects descendants with //", () => {
    expect(run("//title")).toHaveLength(3);
    expect(run("//tag").map((match) => match.value)).toEqual(["poetry", "short"]);
  });

  it("filters by attribute equality and existence", () => {
    expect(run("//book[@id='b2']/title")[0].value).toBe("Beta & Gamma");
    expect(run("//book[@class]").length).toBe(3);
    expect(run("//book[contains(@class,'hardcover')]")).toHaveLength(1);
  });

  it("filters by position and last()", () => {
    expect(run("//book[2]/title")[0].value).toBe("Beta & Gamma");
    expect(run("//book[last()]/title")[0].value).toBe("Delta");
  });

  it("filters by numeric attribute comparison and child text", () => {
    expect(run("//book[price>10]/title").map((match) => match.value)).toEqual(["Beta & Gamma", "Delta"]);
    expect(run("//book[title='Alpha']/@id")[0].value).toBe("b1");
    expect(run("//book[note]")).toHaveLength(1);
  });

  it("selects attributes and text nodes", () => {
    expect(run("//@id").map((match) => match.value)).toEqual(["b1", "b2", "b3"]);
    const texts = run("//book[1]/title/text()");
    expect(texts[0].value).toBe("Alpha");
    expect(texts[0].kind).toBe("text");
  });

  it("returns an empty list for a valid path with no match", () => {
    expect(run("//chapter")).toEqual([]);
  });

  it("refuses axes it does not implement", () => {
    const result = evaluateXPath(doc!, "//book/following-sibling::title");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues[0].message).toContain("does not implement");
  });

  it("refuses a malformed path", () => {
    const result = evaluateXPath(doc!, "//book[");
    expect(result.ok).toBe(false);
  });
});

describe("jmespath", () => {
  const data: Json = {
    reservations: [
      { id: 1, state: "active", name: "Ada", price: 8.95, tags: ["a", "b"] },
      { id: 2, state: "cancelled", name: "Bob", price: 45, tags: [] },
      { id: 3, state: "active", name: "Cid", price: 12, tags: ["c"] },
    ],
    meta: { count: 3 },
  };

  const run = (expression: string) => {
    const result = runJmespath(data, expression);
    if (!result.ok) throw new Error(result.issues[0].message);
    return result.value;
  };

  it("reads fields and indices", () => {
    expect(run("meta.count")).toBe(3);
    expect(run("reservations[0].name")).toBe("Ada");
    expect(run("reservations[-1].name")).toBe("Cid");
    expect(run("meta.missing")).toBeNull();
  });

  it("projects over arrays with a wildcard", () => {
    expect(run("reservations[*].name")).toEqual(["Ada", "Bob", "Cid"]);
    expect(run("reservations[].name")).toEqual(["Ada", "Bob", "Cid"]);
  });

  it("filters with comparisons and string equality", () => {
    expect(run("reservations[?state=='active'].name")).toEqual(["Ada", "Cid"]);
    expect(run("reservations[?price > `10`].name")).toEqual(["Bob", "Cid"]);
    expect(run("reservations[?price >= `8.95` && price < `13`].id")).toEqual([1, 3]);
    expect(run("reservations[?!(state=='active')].name")).toEqual(["Bob"]);
  });

  it("pipes and indexes the result", () => {
    expect(run("reservations[?state=='active'].name | [0]")).toBe("Ada");
    expect(run("reservations[*].name | length(@)")).toBe(3);
  });

  it("supports the documented functions", () => {
    expect(run("length(reservations)")).toBe(3);
    expect(run("keys(meta)")).toEqual(["count"]);
    expect(run("contains(reservations[0].tags, 'a')")).toBe(true);
    expect(run("starts_with(reservations[0].name, 'Ad')")).toBe(true);
    expect(run("type(meta)")).toBe("object");
    expect(run("to_string(meta.count)")).toBe("3");
  });

  it("flattens one level", () => {
    expect(run("reservations[*].tags[]")).toEqual(["a", "b", "c"]);
  });

  it("supports multi-select lists", () => {
    expect(run("reservations[0].[name, id]")).toEqual(["Ada", 1]);
  });

  it("reports unsupported syntax instead of guessing", () => {
    const bad = runJmespath(data, "sort_by(reservations, &name)");
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.issues[0].message).toContain("not implemented");
    const hash = runJmespath(data, "reservations[0].{n: name}");
    expect(hash.ok).toBe(false);
  });

  it("reports an unterminated string", () => {
    const bad = runJmespath(data, "reservations[?state=='active]");
    expect(bad.ok).toBe(false);
  });
});

describe("schema-diff", () => {
  const before: Json = {
    type: "object",
    required: ["id", "email"],
    properties: {
      id: { type: "integer", minimum: 1 },
      email: { type: "string", format: "email" },
      role: { type: "string", enum: ["admin", "user"] },
      legacy: { type: "string" },
    },
    additionalProperties: true,
  };

  const after: Json = {
    type: "object",
    required: ["id", "email", "role"],
    properties: {
      id: { type: "number", minimum: 5 },
      email: { type: "string", format: "email" },
      role: { type: "string", enum: ["admin", "user", "viewer"] },
      nick: { type: "string" },
    },
    additionalProperties: false,
  };

  it("classifies breaking and compatible changes", () => {
    const result = diffSchemas(before, after);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const kinds = result.value.changes.map((change) => `${change.kind}:${change.path}`);
    expect(kinds).toContain("type:/properties/id/type");
    expect(kinds).toContain("constraint:/properties/id/minimum");
    expect(kinds).toContain("required:/required");
    expect(kinds).toContain("property-removed:/properties/legacy");
    expect(kinds).toContain("property-added:/properties/nick");
    expect(kinds).toContain("structure:/additionalProperties");
    expect(kinds).toContain("enum:/properties/role/enum");
    expect(result.value.breaking).toBeGreaterThanOrEqual(5);
    expect(result.value.compatible).toBeGreaterThanOrEqual(2);
  });

  it("reports identical schemas", () => {
    const result = diffSchemas(before, before);
    expect(result.ok && result.value.identical).toBe(true);
    if (result.ok) expect(formatSchemaDiff(result.value)).toContain("No structural difference");
  });

  it("treats a loosened minimum as compatible", () => {
    const looser: Json = { type: "integer", minimum: 0 };
    const adjusted: Json = { type: "integer", minimum: -5 };
    const result = diffSchemas(looser, adjusted);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.changes[0].breaking).toBe(false);
      expect(result.value.changes[0].detail).toContain("minimum 0 → -5");
    }
  });

  it("rejects non-object input", () => {
    expect(diffSchemas(true, false).ok).toBe(false);
  });
});
