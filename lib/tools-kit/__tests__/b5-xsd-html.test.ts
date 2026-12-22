import { describe, expect, it } from "vitest";
import { parseXml } from "../xml-dom";
import { parseSchema, validateXml, formatXsdResult } from "../xsd";
import { extractTables, parseTable, rowsToCsv, cellText } from "../html-tables";

const XSD = `<?xml version="1.0"?>
<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema">
  <xs:simpleType name="Currency">
    <xs:restriction base="xs:string">
      <xs:enumeration value="USD"/>
      <xs:enumeration value="EUR"/>
    </xs:restriction>
  </xs:simpleType>
  <xs:simpleType name="Sku">
    <xs:restriction base="xs:string">
      <xs:pattern value="[A-Z]{3}-\\d{3}"/>
    </xs:restriction>
  </xs:simpleType>
  <xs:complexType name="BookType">
    <xs:sequence>
      <xs:element name="title" type="xs:string"/>
      <xs:element name="price" minOccurs="1" maxOccurs="1">
        <xs:complexType>
          <xs:simpleContent>
            <xs:extension base="xs:decimal"/>
          </xs:simpleContent>
        </xs:complexType>
      </xs:element>
      <xs:element name="tag" type="xs:string" minOccurs="0" maxOccurs="unbounded"/>
    </xs:sequence>
    <xs:attribute name="id" type="xs:string" use="required"/>
    <xs:attribute name="sku" type="Sku" use="optional"/>
  </xs:complexType>
  <xs:element name="catalog">
    <xs:complexType>
      <xs:sequence>
        <xs:element name="book" type="BookType" minOccurs="1" maxOccurs="unbounded"/>
        <xs:element name="currency" type="Currency" minOccurs="0"/>
      </xs:sequence>
    </xs:complexType>
  </xs:element>
</xs:schema>`;

const VALID_XML = `<catalog>
  <book id="b1" sku="ABC-123">
    <title>Alpha</title>
    <price>8.95</price>
    <tag>poetry</tag>
    <tag>short</tag>
  </book>
  <book id="b2">
    <title>Beta</title>
    <price>12.99</price>
  </book>
  <currency>USD</currency>
</catalog>`;

const parse = (xml: string) => {
  const parsed = parseXml(xml);
  if (!parsed.ok) throw new Error(parsed.issues[0].message);
  return parsed.value;
};

const schema = parseSchema(parse(XSD));
const model = schema.ok ? schema.value : null;

describe("xsd — parsing", () => {
  it("builds a schema model", () => {
    expect(schema.ok).toBe(true);
    expect(model!.elements.has("catalog")).toBe(true);
    expect(model!.types.has("BookType")).toBe(true);
    expect(model!.simpleTypes.has("Currency")).toBe(true);
  });

  it("rejects a non-schema root", () => {
    const bad = parseSchema(parse("<notSchema/>"));
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.issues[0].message).toContain("xs:schema");
  });

  it("rejects a schema with no global element", () => {
    const bad = parseSchema(
      parse('<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema"><xs:complexType name="X"/></xs:schema>')
    );
    expect(bad.ok).toBe(false);
  });
});

describe("xsd — validation", () => {
  const validate = (xml: string) => {
    const result = validateXml(parse(xml), model!);
    if (!result.ok) throw new Error(result.issues[0].message);
    return result.value;
  };

  it("accepts a document that follows the schema", () => {
    const result = validate(VALID_XML);
    expect(result.issues.filter((issue) => issue.severity === "error")).toEqual([]);
    expect(result.valid).toBe(true);
    expect(result.checked).toBe(10);
  });

  it("rejects a value outside an enumeration", () => {
    const result = validate(VALID_XML.replace("<currency>USD</currency>", "<currency>GBP</currency>"));
    expect(result.valid).toBe(false);
    expect(result.issues[0].message).toContain('"GBP" is not one of');
  });

  it("rejects a value that breaks a pattern", () => {
    const result = validate(VALID_XML.replace('sku="ABC-123"', 'sku="abc-123"'));
    expect(result.valid).toBe(false);
    expect(result.issues.some((issue) => issue.message.includes("does not match the pattern"))).toBe(true);
  });

  it("rejects an element that is not allowed", () => {
    const result = validate(VALID_XML.replace("<price>12.99</price>", "<price>12.99</price><isbn>1</isbn>"));
    expect(result.valid).toBe(false);
    expect(result.issues[0].message).toContain("is not allowed here");
  });

  it("rejects a missing required attribute", () => {
    const result = validate(VALID_XML.replace('<book id="b2">', "<book>"));
    expect(result.valid).toBe(false);
    expect(result.issues.some((issue) => issue.message.includes('required attribute "id" is missing'))).toBe(true);
  });

  it("rejects an unknown attribute as a warning only", () => {
    const result = validate(VALID_XML.replace('<book id="b2">', '<book id="b2" colour="red">'));
    expect(result.valid).toBe(true);
    expect(result.issues.some((issue) => issue.severity === "warning" && issue.message.includes('"colour"'))).toBe(true);
  });

  it("rejects the wrong order in a sequence", () => {
    const outOfOrder = VALID_XML.replace(
      "<title>Beta</title>\n    <price>12.99</price>",
      "<price>12.99</price>\n    <title>Beta</title>"
    );
    const result = validate(outOfOrder);
    expect(result.valid).toBe(false);
    expect(result.issues.some((issue) => issue.message.includes("sequence requires"))).toBe(true);
  });

  it("rejects a non-numeric decimal", () => {
    const result = validate(VALID_XML.replace("<price>8.95</price>", "<price>cheap</price>"));
    expect(result.valid).toBe(false);
    expect(result.issues.some((issue) => issue.message.includes("is not a valid xs:decimal"))).toBe(true);
  });

  it("checks maxOccurs", () => {
    const result = validate(VALID_XML.replace("<currency>USD</currency>", "<currency>USD</currency><currency>EUR</currency>"));
    expect(result.valid).toBe(false);
    expect(result.issues.some((issue) => issue.message.includes("allows at most 1"))).toBe(true);
  });

  it("formats a readable verdict", () => {
    const good = validate(VALID_XML);
    expect(formatXsdResult(good).startsWith("Valid against the schema")).toBe(true);
    const bad = validate(VALID_XML.replace("<currency>USD</currency>", "<currency>GBP</currency>"));
    expect(formatXsdResult(bad).startsWith("Invalid:")).toBe(true);
  });
});

const TABLE_HTML = `<h2>Prices</h2>
<table class="grid">
  <caption>March 2026</caption>
  <thead>
    <tr><th>Plan</th><th>Seats</th><th>Price, USD</th></tr>
  </thead>
  <tbody>
    <tr><td>Starter</td><td>1</td><td>9</td></tr>
    <tr><td>Team &amp; co</td><td colspan="2">Contact &quot;sales&quot;</td></tr>
    <tr><td rowspan="2">Enterprise</td><td>25</td><td>99</td></tr>
    <tr><td>100</td><td>299</td></tr>
  </tbody>
</table>`;

describe("html-tables", () => {
  it("extracts cells, caption and grid", () => {
    const tables = extractTables(TABLE_HTML);
    expect(tables).toHaveLength(1);
    const table = tables[0];
    expect(table.caption).toBe("March 2026");
    expect(table.columns).toBe(3);
    expect(table.rows[0]).toEqual(["Plan", "Seats", "Price, USD"]);
    expect(table.rows[1]).toEqual(["Starter", "1", "9"]);
  });

  it("expands colspan and decodes entities", () => {
    const table = extractTables(TABLE_HTML)[0];
    expect(table.rows[2]).toEqual(["Team & co", 'Contact "sales"', ""]);
  });

  it("carries rowspan into the next row", () => {
    const table = extractTables(TABLE_HTML)[0];
    expect(table.rows[3]).toEqual(["Enterprise", "25", "99"]);
    expect(table.rows[4]).toEqual(["", "100", "299"]);
  });

  it("handles two tables on one page", () => {
    const two = `${TABLE_HTML}<table><tr><td>a</td><td>b</td></tr></table>`;
    const tables = extractTables(two);
    expect(tables).toHaveLength(2);
    expect(tables[1].rows).toEqual([["a", "b"]]);
  });

  it("cleans cell text", () => {
    expect(cellText("<b>bold</b>&nbsp;<i>x</i>\n y")).toBe("bold x y");
    expect(cellText("a<br>b")).toBe("a b");
  });

  it("writes RFC 4180 CSV with quoting", () => {
    const csv = rowsToCsv([["a,b", 'say "hi"', "plain"]]);
    expect(csv).toBe('"a,b","say ""hi""",plain');
  });

  it("supports a different delimiter", () => {
    expect(rowsToCsv([["a;b", "c"]], ";")).toBe('"a;b";c');
  });

  it("returns nothing for markup without a table", () => {
    expect(extractTables("<p>no table here</p>")).toEqual([]);
  });

  it("skips a nested table instead of merging it", () => {
    const nested = "<table><tr><td>outer<table><tr><td>inner</td></tr></table></td><td>next</td></tr></table>";
    const tables = extractTables(nested);
    expect(tables[0].rows[0]).toEqual(["outer", "next"]);
  });

  it("drops fully empty rows", () => {
    const table = parseTable("<table><tr><td>a</td></tr><tr><td></td></tr></table>");
    expect(table.rows).toEqual([["a"]]);
  });
});
