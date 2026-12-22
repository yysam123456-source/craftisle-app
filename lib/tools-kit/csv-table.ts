/**
 * CSV grid helpers shared by the table tools: a real RFC 4180 reader (quoted
 * fields, embedded newlines, doubled quotes), a writer, seeded sampling and
 * HTML table rendering with `scope`d header cells.
 *
 * Why not reuse `csv-join.ts`? That kit works line-by-line for column
 * operations. Sampling and HTML rendering need the full grid, so quoted
 * newlines must survive, which a line split cannot do.
 */

export type CsvDelimiter = "," | ";" | "\t" | "|";

export const DELIMITER_LABELS: { value: CsvDelimiter; label: string }[] = [
  { value: ",", label: "Comma ( , )" },
  { value: ";", label: "Semicolon ( ; )" },
  { value: "\t", label: "Tab ( \\t )" },
  { value: "|", label: "Pipe ( | )" },
];

/** Parse CSV text into rows of cells. A trailing newline does not add a row. */
export function parseCsvGrid(text: string, delimiter: CsvDelimiter = ","): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let i = 0;

  const pushCell = () => {
    row.push(cell);
    cell = "";
  };
  const pushRow = () => {
    pushCell();
    rows.push(row);
    row = [];
  };

  while (i < text.length) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 2;
          continue;
        }
        quoted = false;
        i += 1;
        continue;
      }
      cell += ch;
      i += 1;
      continue;
    }
    if (ch === '"' && cell === "") {
      quoted = true;
      i += 1;
      continue;
    }
    if (ch === delimiter) {
      pushCell();
      i += 1;
      continue;
    }
    if (ch === "\r") {
      if (text[i + 1] === "\n") i += 1;
      pushRow();
      i += 1;
      continue;
    }
    if (ch === "\n") {
      pushRow();
      i += 1;
      continue;
    }
    cell += ch;
    i += 1;
  }
  if (cell !== "" || row.length > 0) pushRow();
  // A file ending in a newline leaves one empty row behind; drop it.
  if (rows.length > 0 && rows[rows.length - 1].length === 1 && rows[rows.length - 1][0] === "") {
    rows.pop();
  }
  return rows;
}

/** Serialise a grid back to CSV, quoting only cells that need it. */
export function formatCsvGrid(rows: string[][], delimiter: CsvDelimiter = ","): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const needsQuote =
            cell.includes(delimiter) || cell.includes('"') || cell.includes("\n") || cell.includes("\r") ||
            cell !== cell.trim();
          return needsQuote ? `"${cell.split('"').join('""')}"` : cell;
        })
        .join(delimiter),
    )
    .join("\n");
}

/** Small deterministic PRNG (mulberry32) so a seed always yields the same sample. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type SampleResult = {
  header: string[];
  rows: string[][];
  total: number;
  kept: number;
  seed: number;
};

/**
 * Sample `count` data rows (header excluded). Without replacement by default,
 * using a partial Fisher–Yates shuffle over an index array, so the output order
 * is shuffled rather than sorted — a sample that keeps the file's order is not
 * a sample.
 */
export function sampleCsv(
  grid: string[][],
  options: { count: number; seed: number; hasHeader?: boolean },
): SampleResult | { error: string } {
  const hasHeader = options.hasHeader !== false;
  if (grid.length === 0) return { error: "The CSV is empty." };
  const header = hasHeader ? grid[0] : grid[0].map((_, index) => `column_${index + 1}`);
  const body = hasHeader ? grid.slice(1) : grid;
  if (body.length === 0) return { error: "There is a header but no data rows to sample." };
  if (!Number.isFinite(options.count) || options.count < 1) {
    return { error: "Sample size must be a whole number of at least 1." };
  }
  const size = Math.min(Math.floor(options.count), body.length);
  const random = seededRandom(options.seed);
  const index = body.map((_, i) => i);
  for (let i = 0; i < size; i += 1) {
    const j = i + Math.floor(random() * (index.length - i));
    const tmp = index[i];
    index[i] = index[j];
    index[j] = tmp;
  }
  const width = header.length;
  const rows = index.slice(0, size).map((i) => {
    const row = body[i].slice();
    while (row.length < width) row.push("");
    return row;
  });
  return { header, rows, total: body.length, kept: size, seed: options.seed };
}

export function escapeHtml(value: string): string {
  return value
    .split("&").join("&amp;")
    .split("<").join("&lt;")
    .split(">").join("&gt;")
    .split('"').join("&quot;");
}

/**
 * Render a grid as an HTML table. The first row becomes `<thead>` with
 * `scope="col"` cells unless `hasHeader` is false; empty cells get `&nbsp;` so
 * borders stay visible in a browser.
 */
export function rowsToHtmlTable(
  rows: string[][],
  options: { hasHeader?: boolean; className?: string; caption?: string } = {},
): string {
  const hasHeader = options.hasHeader !== false;
  const cls = options.className ? ` class="${escapeHtml(options.className)}"` : "";
  const cell = (tag: "td" | "th", value: string, extra = "") =>
    `    <${tag}${extra}>${value.trim() === "" ? "&nbsp;" : escapeHtml(value)}</${tag}>`;
  const lines: string[] = [`<table${cls}>`];
  if (options.caption) lines.push(`  <caption>${escapeHtml(options.caption)}</caption>`);
  let start = 0;
  if (hasHeader && rows.length > 0) {
    lines.push("  <thead>", "    <tr>");
    rows[0].forEach((value) => lines.push(cell("th", value, ' scope="col"')));
    lines.push("    </tr>", "  </thead>");
    start = 1;
  }
  lines.push("  <tbody>");
  for (let r = start; r < rows.length; r += 1) {
    lines.push("    <tr>");
    rows[r].forEach((value) => lines.push(cell("td", value)));
    lines.push("    </tr>");
  }
  lines.push("  </tbody>", "</table>");
  return lines.join("\n");
}

export const CSV_TABLE_NOTES =
  "Quoted fields are honoured, including embedded delimiters and newlines. " +
  "Sampling is seeded, so the same seed always returns the same rows.";
