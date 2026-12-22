import { describe, expect, it } from "vitest";
import {
  formatCsvGrid,
  parseCsvGrid,
  rowsToHtmlTable,
  sampleCsv,
  seededRandom,
} from "../csv-table";

const SAMPLE = `sku,name,price
A-1,"Widget, large",9.99
A-2,"He said ""hi""",12.4
A-3,Plain,3
`;

describe("parseCsvGrid", () => {
  it("splits a simple grid and drops the trailing newline row", () => {
    const grid = parseCsvGrid(SAMPLE);
    expect(grid).toHaveLength(4);
    expect(grid[0]).toEqual(["sku", "name", "price"]);
    expect(grid[1]).toEqual(["A-1", "Widget, large", "9.99"]);
  });

  it("unescapes doubled quotes inside a quoted cell", () => {
    expect(parseCsvGrid(SAMPLE)[2][1]).toBe('He said "hi"');
  });

  it("keeps a newline inside a quoted cell", () => {
    const grid = parseCsvGrid('a,b\n"line1\nline2",2\n');
    expect(grid).toHaveLength(2);
    expect(grid[1][0]).toBe("line1\nline2");
  });

  it("handles CRLF input", () => {
    const grid = parseCsvGrid("a,b\r\n1,2\r\n");
    expect(grid).toEqual([["a", "b"], ["1", "2"]]);
  });

  it("honours a semicolon delimiter supplied by the caller", () => {
    expect(parseCsvGrid("a;b\n1;2", ";")).toEqual([["a", "b"], ["1", "2"]]);
  });

  it("returns a single row for text without a newline", () => {
    expect(parseCsvGrid("only")).toEqual([["only"]]);
  });

  it("returns nothing for empty input", () => {
    expect(parseCsvGrid("")).toEqual([]);
  });
});

describe("formatCsvGrid", () => {
  it("quotes only the cells that need it", () => {
    const line = formatCsvGrid([["a", "b,c", 'd"e']]);
    expect(line).toBe('a,"b,c","d""e"');
  });

  it("round-trips through the parser", () => {
    const grid = [["h1", "h2"], ["x,1", "y\n2"]];
    expect(parseCsvGrid(formatCsvGrid(grid))).toEqual(grid);
  });
});

describe("seededRandom", () => {
  it("is deterministic for a seed", () => {
    const a = seededRandom(42);
    const b = seededRandom(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it("stays inside [0, 1)", () => {
    const random = seededRandom(7);
    for (let i = 0; i < 200; i += 1) {
      const value = random();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe("sampleCsv", () => {
  const grid = [
    ["id", "value"],
    ["1", "a"], ["2", "b"], ["3", "c"], ["4", "d"], ["5", "e"],
  ];

  it("keeps the header and returns the requested number of rows", () => {
    const result = sampleCsv(grid, { count: 3, seed: 1 });
    expect("error" in result).toBe(false);
    if ("error" in result) return;
    expect(result.header).toEqual(["id", "value"]);
    expect(result.rows).toHaveLength(3);
    expect(result.total).toBe(5);
    expect(result.kept).toBe(3);
  });

  it("never repeats a row", () => {
    const result = sampleCsv(grid, { count: 5, seed: 9 });
    if ("error" in result) throw new Error(result.error);
    const ids = result.rows.map((row) => row[0]).sort();
    expect(ids).toEqual(["1", "2", "3", "4", "5"]);
  });

  it("is reproducible for the same seed", () => {
    const a = sampleCsv(grid, { count: 3, seed: 5 });
    const b = sampleCsv(grid, { count: 3, seed: 5 });
    if ("error" in a || "error" in b) throw new Error("unexpected");
    expect(a.rows).toEqual(b.rows);
  });

  it("clamps a request larger than the data", () => {
    const result = sampleCsv(grid, { count: 99, seed: 2 });
    if ("error" in result) throw new Error(result.error);
    expect(result.rows).toHaveLength(5);
  });

  it("invents column names when the file has no header", () => {
    const result = sampleCsv([["1", "2"], ["3", "4"]], { count: 1, seed: 3, hasHeader: false });
    if ("error" in result) throw new Error(result.error);
    expect(result.header).toEqual(["column_1", "column_2"]);
    expect(result.total).toBe(2);
  });

  it("rejects an empty file", () => {
    expect(sampleCsv([], { count: 1, seed: 1 })).toEqual({ error: "The CSV is empty." });
  });

  it("rejects a header with no data rows", () => {
    const result = sampleCsv([["a", "b"]], { count: 1, seed: 1 });
    expect("error" in result).toBe(true);
  });

  it("pads short rows to the header width", () => {
    const result = sampleCsv([["a", "b", "c"], ["1"]], { count: 1, seed: 1 });
    if ("error" in result) throw new Error(result.error);
    expect(result.rows[0]).toEqual(["1", "", ""]);
  });

  it("rejects a zero or fractional count below one", () => {
    expect("error" in sampleCsv(grid, { count: 0, seed: 1 })).toBe(true);
    expect("error" in sampleCsv(grid, { count: Number.NaN, seed: 1 })).toBe(true);
  });
});

describe("rowsToHtmlTable", () => {
  it("puts the first row in a thead with scoped headers", () => {
    const html = rowsToHtmlTable([["a", "b"], ["1", "2"]]);
    expect(html).toContain("<thead>");
    expect(html).toContain('<th scope="col">a</th>');
    expect(html).toContain("<td>1</td>");
  });

  it("escapes markup in cells", () => {
    const html = rowsToHtmlTable([["<script>", "&"]]);
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&amp;");
    expect(html).not.toContain("<script>");
  });

  it("renders an empty cell as a non-breaking space", () => {
    expect(rowsToHtmlTable([["a"], [""]])).toContain("<td>&nbsp;</td>");
  });

  it("omits the header block when asked", () => {
    const html = rowsToHtmlTable([["a"], ["1"]], { hasHeader: false });
    expect(html).not.toContain("<thead>");
    expect(html).toContain("<td>a</td>");
  });

  it("applies a class and caption when given", () => {
    const html = rowsToHtmlTable([["a"]], { className: "tbl", caption: "Prices" });
    expect(html).toContain('<table class="tbl">');
    expect(html).toContain("<caption>Prices</caption>");
  });
});
