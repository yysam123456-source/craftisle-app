/**
 * HTML table extraction — paste the markup of a page, get a grid.
 *
 * The parser is intentionally small: it looks for <table> blocks, then <tr>
 * rows, then <td>/<th> cells, and it honours colspan and rowspan by placing
 * each cell in the first free slot of its row. Nested tables are skipped
 * instead of being flattened into their parent's grid.
 */

export type ParsedCell = { text: string; colspan: number; rowspan: number; header: boolean };
export type ParsedTable = {
  index: number;
  caption: string;
  rows: string[][];
  columns: number;
  cells: number;
};

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…",
};

function decode(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body.startsWith("#x") || body.startsWith("#X")) {
      const code = Number.parseInt(body.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
    }
    if (body.startsWith("#")) {
      const code = Number.parseInt(body.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[body.toLowerCase()] ?? whole;
  });
}

/** Visible text of a cell: tags removed, entities decoded, whitespace collapsed. */
export function cellText(html: string): string {
  return decode(
    html
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<[^>]+>/g, "")
  )
    .replace(/\s+/g, " ")
    .trim();
}

function attributeOf(tag: string, name: string): number {
  const match = tag.match(new RegExp(`${name}\\s*=\\s*["']?(\\d+)`, "i"));
  const value = match ? Number(match[1]) : 1;
  return Number.isFinite(value) && value > 0 ? Math.min(value, 1000) : 1;
}

/** Find every top-level <table> block in the markup. */
function tableBlocks(html: string): { start: number; end: number }[] {
  const blocks: { start: number; end: number }[] = [];
  const open = /<table\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = open.exec(html))) {
    const start = match.index;
    let depth = 1;
    let cursor = open.lastIndex;
    const tag = /<\/?table\b[^>]*>/gi;
    tag.lastIndex = cursor;
    let inner: RegExpExecArray | null;
    while ((inner = tag.exec(html))) {
      if (inner[0].startsWith("</")) depth -= 1;
      else depth += 1;
      if (depth === 0) {
        blocks.push({ start, end: inner.index + inner[0].length });
        cursor = tag.lastIndex;
        break;
      }
    }
    if (depth !== 0) blocks.push({ start, end: html.length });
    open.lastIndex = Math.max(cursor, open.lastIndex);
  }
  return blocks;
}

/** Remove tables nested inside the outer one, so their cells never merge. */
function stripNestedTables(markup: string): string {
  const openEnd = markup.indexOf(">");
  if (openEnd < 0) return markup;
  let out = markup.slice(0, openEnd + 1);
  let cursor = openEnd + 1;
  const tag = /<\/?table\b[^>]*>/gi;
  tag.lastIndex = cursor;
  let match: RegExpExecArray | null;
  let depth = 1;
  let keepFrom = cursor;
  while ((match = tag.exec(markup))) {
    if (match[0].startsWith("</")) {
      depth -= 1;
      if (depth === 1) {
        // Closing the nested table: drop the whole block.
        out += markup.slice(keepFrom, match.index).replace(/<table\b[\s\S]*$/i, "");
        keepFrom = tag.lastIndex;
      }
      if (depth === 0) break;
    } else {
      depth += 1;
    }
  }
  out += markup.slice(keepFrom);
  return out;
}

/** Parse one table's markup into a rectangular grid. */
export function parseTable(markup: string, index = 0): ParsedTable {
  const captionMatch = markup.match(/<caption\b[^>]*>([\s\S]*?)<\/caption>/i);
  const caption = captionMatch ? cellText(captionMatch[1]) : "";
  const body = stripNestedTables(markup).replace(/<caption\b[^>]*>[\s\S]*?<\/caption>/gi, "");

  const grid: string[][] = [];
  const occupied: boolean[][] = [];
  const ensureRow = (row: number) => {
    while (grid.length <= row) {
      grid.push([]);
      occupied.push([]);
    }
  };

  const rowRe = /<tr\b[^>]*>([\s\S]*?)(?=<tr\b|<\/table>|$)/gi;
  let rowMatch: RegExpExecArray | null;
  let rowIndex = 0;
  let cellCount = 0;

  while ((rowMatch = rowRe.exec(body))) {
    const rowHtml = rowMatch[1];
    const cellRe = /<(td|th)\b([^>]*)>([\s\S]*?)(?=<(?:td|th)\b|<\/tr>|$)/gi;
    let cellMatch: RegExpExecArray | null;
    let column = 0;
    ensureRow(rowIndex);
    while ((cellMatch = cellRe.exec(rowHtml))) {
      const header = cellMatch[1].toLowerCase() === "th";
      const tag = cellMatch[2];
      const colspan = attributeOf(tag, "colspan");
      const rowspan = attributeOf(tag, "rowspan");
      const text = cellText(cellMatch[3]);

      while (occupied[rowIndex]?.[column]) column += 1;
      for (let r = 0; r < rowspan; r += 1) {
        ensureRow(rowIndex + r);
        for (let c = 0; c < colspan; c += 1) {
          occupied[rowIndex + r][column + c] = true;
          if (r > 0 || c > 0) grid[rowIndex + r][column + c] = "";
        }
      }
      grid[rowIndex][column] = text;
      cellCount += 1;
      column += colspan;
    }
    rowIndex += 1;
  }

  const columns = grid.reduce((max, row) => Math.max(max, row.length), 0);
  const rows = grid
    .filter((row) => row.some((cell) => cell !== ""))
    .map((row) => Array.from({ length: columns }, (_, index) => row[index] ?? ""));
  return { index, caption, rows, columns, cells: cellCount };
}

/** Every table in the pasted markup, in document order. */
export function extractTables(html: string): ParsedTable[] {
  return tableBlocks(html).map((block, index) => parseTable(html.slice(block.start, block.end), index));
}

/** RFC 4180 CSV; the delimiter is configurable (comma, semicolon, tab). */
export function rowsToCsv(rows: string[][], delimiter = ","): string {
  const escape = (value: string) => {
    const needsQuotes = value.includes(delimiter) || value.includes('"') || /[\r\n]/.test(value);
    return needsQuotes ? `"${value.replace(/"/g, '""')}"` : value;
  };
  return rows.map((row) => row.map(escape).join(delimiter)).join("\r\n");
}

export const HTML_TABLE_NOTES = [
  "Nested tables are skipped rather than flattened into the parent grid.",
  "colspan and rowspan are honoured: each cell takes the first free slot in its row.",
  "Cell text has tags removed, entities decoded and whitespace collapsed.",
  "Rows that are completely empty are dropped; blank cells are kept so columns stay aligned.",
] as const;
