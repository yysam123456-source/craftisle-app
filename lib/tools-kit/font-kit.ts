/**
 * Minimal sfnt/WOFF reader and WOFF1 writer, pure TypeScript.
 *
 * Nothing here fetches a font or uploads a byte. The browser-only Local Font
 * Access call is isolated in `listLocalFonts()` so node unit tests never touch
 * `navigator`. WOFF2 encoding is intentionally NOT implemented: the approved
 * optional wawoff2 module cannot bundle in a browser, so font-to-woff2 exports
 * an honest WOFF1 file and says so everywhere.
 */

import { fail, ok, type ToolOutcome } from "./types";

export interface SfntTable {
  tag: string;
  checksum: number;
  offset: number;
  length: number;
  data: Uint8Array;
}

export interface SfntFont {
  flavour: "ttf" | "otf" | "woff";
  numTables: number;
  tables: Map<string, SfntTable>;
  raw: Uint8Array;
}

function u16(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 8) | bytes[offset + 1];
}

function u32(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0;
}

function tag(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
}

/** Parse the table directory of a TTF, OTF or WOFF font. */
export function parseSfnt(bytes: Uint8Array): ToolOutcome<SfntFont> {
  if (bytes.length < 44) return fail("This file is too short to be a font.");
  const signature = tag(bytes, 0);
  let flavour: SfntFont["flavour"];
  let base = 0;
  let numTables = 0;
  if (signature === "\x00\x01\x00\x00" || signature === "true" || signature === "ttcf") {
    flavour = "ttf";
    numTables = u16(bytes, 4);
    base = 12;
  } else if (signature === "OTTO") {
    flavour = "otf";
    numTables = u16(bytes, 4);
    base = 12;
  } else if (signature === "wOFF") {
    flavour = "woff";
    numTables = u16(bytes, 12);
    base = 44;
  } else {
    return fail(`Unknown font signature "${signature.replace(/[^\x20-\x7e]/g, ".")}". Expected TTF, OTF or WOFF.`);
  }
  if (numTables < 1 || numTables > 4096) return fail(`Implausible table count: ${numTables}.`);
  // sfnt entries are 16 bytes (tag/checksum/offset/length); WOFF entries are
  // 20 bytes (tag/offset/compLength/origLength/checksum).
  const entrySize = flavour === "woff" ? 20 : 16;
  if (base + numTables * entrySize > bytes.length) return fail("The font table directory is truncated.");

  const tables = new Map<string, SfntTable>();
  for (let index = 0; index < numTables; index += 1) {
    const entry = base + index * entrySize;
    const name = tag(bytes, entry);
    const offset = flavour === "woff" ? u32(bytes, entry + 4) : u32(bytes, entry + 8);
    const length = flavour === "woff" ? u32(bytes, entry + 8) : u32(bytes, entry + 12);
    const checksum = flavour === "woff" ? u32(bytes, entry + 16) : u32(bytes, entry + 4);
    if (offset + length > bytes.length) return fail(`Table "${name}" runs past the end of the file.`);
    tables.set(name, {
      tag: name,
      checksum,
      offset,
      length,
      data: bytes.subarray(offset, offset + length),
    });
  }
  return ok({ flavour, numTables, tables, raw: bytes });
}

export interface NameInfo {
  family: string;
  subfamily: string;
  fullName: string;
  version: string;
  postScript: string;
}

/** Decode the common name IDs from the `name` table. */
export function readNameTable(font: SfntFont): ToolOutcome<NameInfo> {
  const table = font.tables.get("name");
  if (!table) return fail("This font has no name table.");
  if (table.data.length < 6) return fail("The name table is truncated.");
  const count = u16(table.data, 2);
  const stringOffset = u16(table.data, 4);
  const wanted = new Map<number, string>([
    [1, "family"],
    [2, "subfamily"],
    [4, "fullName"],
    [5, "version"],
    [6, "postScript"],
  ]);
  const out: Record<string, string> = {
    family: "",
    subfamily: "",
    fullName: "",
    version: "",
    postScript: "",
  };
  for (let index = 0; index < count; index += 1) {
    const record = 6 + index * 12;
    if (record + 12 > table.data.length) break;
    const platform = u16(table.data, record);
    const nameId = u16(table.data, record + 6);
    const length = u16(table.data, record + 8);
    const offset = u16(table.data, record + 10);
    const key = wanted.get(nameId);
    if (!key || out[key]) continue;
    const start = stringOffset + offset;
    if (start + length > table.data.length) continue;
    let text: string;
    if (platform === 3 || platform === 0) {
      const units: number[] = [];
      for (let i = 0; i + 1 < length; i += 2) units.push(u16(table.data, start + i));
      text = String.fromCharCode(...units).replace(/\0/g, "");
    } else {
      text = new TextDecoder("latin1").decode(table.data.subarray(start, start + length));
    }
    out[key] = text;
  }
  if (!out.family && !out.fullName) return fail("No readable family or full name was found in the name table.");
  return ok({
    family: out.family,
    subfamily: out.subfamily,
    fullName: out.fullName,
    version: out.version,
    postScript: out.postScript,
  });
}

export interface Cmap {
  format: 4 | 12;
  /** Unicode code point → glyph id. */
  mappings: Map<number, number>;
}

/** Read cmap subtable format 4 (BMP) or format 12 (full Unicode). */
export function readCmap(font: SfntFont): ToolOutcome<Cmap> {
  const table = font.tables.get("cmap");
  if (!table) return fail("This font has no cmap table.");
  const data = table.data;
  if (data.length < 4) return fail("The cmap table is truncated.");
  const count = u16(data, 2);
  let best = -1;
  let bestFormat = 0;
  for (let index = 0; index < count; index += 1) {
    const record = 4 + index * 8;
    if (record + 8 > data.length) break;
    const platform = u16(data, record);
    const encoding = u16(data, record + 2);
    const offset = u32(data, record + 4);
    if (offset >= data.length) continue;
    const format = u16(data, offset);
    const unicode = (platform === 3 && [1, 10].includes(encoding)) || platform === 0;
    const score = (unicode ? 100 : 0) + (format === 12 ? 12 : format === 4 ? 4 : 0);
    if ((format === 4 || format === 12) && score > best) {
      best = offset;
      bestFormat = format;
    }
  }
  if (best < 0) return fail("No cmap format 4 or 12 subtable was found (other formats are not supported).");

  const mappings = new Map<number, number>();
  if (bestFormat === 4) {
    const segCount = u16(data, best + 6) / 2;
    if (best + 16 + segCount * 8 > data.length) return fail("The format 4 subtable is truncated.");
    const ends = best + 14;
    const starts = ends + segCount * 2 + 2;
    const deltas = starts + segCount * 2;
    const ranges = deltas + segCount * 2;
    for (let segment = 0; segment < segCount; segment += 1) {
      const end = u16(data, ends + segment * 2);
      const start = u16(data, starts + segment * 2);
      if (start > end || start === 0xffff) continue;
      const delta = u16(data, deltas + segment * 2);
      const rangeOffset = u16(data, ranges + segment * 2);
      for (let code = start; code <= end && code < 0xffff; code += 1) {
        let glyph = 0;
        if (rangeOffset === 0) {
          glyph = (code + delta) & 0xffff;
        } else {
          const address = ranges + segment * 2 + rangeOffset + (code - start) * 2;
          if (address + 2 > data.length) continue;
          const raw = u16(data, address);
          glyph = raw === 0 ? 0 : (raw + delta) & 0xffff;
        }
        if (glyph !== 0) mappings.set(code, glyph);
      }
    }
  } else {
    const groups = u32(data, best + 12);
    for (let index = 0; index < groups; index += 1) {
      const entry = best + 16 + index * 12;
      if (entry + 12 > data.length) break;
      const start = u32(data, entry);
      const end = u32(data, entry + 4);
      const startGlyph = u32(data, entry + 8);
      if (end - start > 0x10ffff || start > end) continue;
      for (let code = start; code <= end; code += 1) mappings.set(code, startGlyph + (code - start));
    }
  }
  return ok({ format: bestFormat as 4 | 12, mappings });
}

export interface SubsetManifest {
  codepoints: number[];
  missing: number[];
  css: string;
  coverage: number;
}

/** Plan a subset: code points, CSS unicode-range and an honest coverage report. */
export function subsetManifest(text: string, cmap: Cmap): ToolOutcome<SubsetManifest> {
  const codepoints = Array.from(new Set(Array.from(text).map((char) => char.codePointAt(0) as number))).sort(
    (a, b) => a - b
  );
  if (codepoints.length === 0) return fail("Paste some text to plan a subset.");
  const present = codepoints.filter((point) => cmap.mappings.has(point));
  const missing = codepoints.filter((point) => !cmap.mappings.has(point));
  const ranges: string[] = [];
  for (const point of present) {
    const value = `U+${point.toString(16).toUpperCase().padStart(4, "0")}`;
    ranges.push(value);
  }
  return ok({
    codepoints: present,
    missing,
    // WOFF1 matches what the local font-to-woff2 tool actually produces; a
    // separate external subset encoder may of course emit WOFF2 instead.
    css: `@font-face {\n  font-family: 'SubsetFont';\n  src: url('subset.woff') format('woff');\n  unicode-range: ${ranges.join(", ")};\n}`,
    coverage: (present.length / codepoints.length) * 100,
  });
}

function round4(value: number): number {
  return Math.ceil(value / 4) * 4;
}

/**
 * Build a WOFF1 container. `compress` is injected so the pure part stays
 * testable in node (where zlib exists) while the browser supplies
 * `CompressionStream("deflate")`.
 */
export async function woff1Encode(
  font: SfntFont,
  compress: (bytes: Uint8Array) => Promise<Uint8Array>
): Promise<ToolOutcome<Uint8Array>> {
  if (font.flavour !== "ttf" && font.flavour !== "otf") {
    return fail("WOFF1 output needs a TTF or OTF input — a WOFF is already compressed.");
  }
  const entries = Array.from(font.tables.values());
  if (entries.length === 0) return fail("The font has no tables to compress.");
  const headerSize = 44;
  const directorySize = entries.length * 20;
  const sfntSize = 12 + directorySize + entries.reduce((sum, table) => sum + round4(table.length), 0);

  let cursor = headerSize + directorySize;
  const directory = new Uint8Array(directorySize);
  const body: Uint8Array[] = [];
  for (let index = 0; index < entries.length; index += 1) {
    const table = entries[index];
    const compressed = await compress(table.data);
    const entry = index * 20;
    for (let i = 0; i < 4; i += 1) directory[entry + i] = table.tag.charCodeAt(i);
    const writeU32 = (at: number, value: number) => {
      directory[at] = (value >>> 24) & 0xff;
      directory[at + 1] = (value >>> 16) & 0xff;
      directory[at + 2] = (value >>> 8) & 0xff;
      directory[at + 3] = value & 0xff;
    };
    writeU32(entry + 4, cursor);
    writeU32(entry + 8, compressed.length);
    writeU32(entry + 12, table.length);
    writeU32(entry + 16, table.checksum);
    const padded = new Uint8Array(round4(compressed.length));
    padded.set(compressed);
    body.push(padded);
    cursor += padded.length;
  }

  const out = new Uint8Array(cursor);
  const magic = "wOFF";
  for (let i = 0; i < 4; i += 1) out[i] = magic.charCodeAt(i);
  const writeHeaderU16 = (at: number, value: number) => {
    out[at] = (value >>> 8) & 0xff;
    out[at + 1] = value & 0xff;
  };
  const writeHeaderU32 = (at: number, value: number) => {
    out[at] = (value >>> 24) & 0xff;
    out[at + 1] = (value >>> 16) & 0xff;
    out[at + 2] = (value >>> 8) & 0xff;
    out[at + 3] = value & 0xff;
  };
  const flavourBytes = font.flavour === "otf" ? "OTTO" : "\x00\x01\x00\x00";
  for (let i = 0; i < 4; i += 1) out[4 + i] = flavourBytes.charCodeAt(i);
  writeHeaderU32(8, cursor);
  writeHeaderU16(12, entries.length);
  writeHeaderU16(14, 0);
  writeHeaderU32(16, sfntSize);
  writeHeaderU16(20, 1);
  writeHeaderU16(22, 0);
  // meta / priv tables are deliberately absent — all four offsets stay zero.
  out.set(directory, headerSize);
  let position = headerSize + directorySize;
  for (const chunk of body) {
    out.set(chunk, position);
    position += chunk.length;
  }
  return ok(out);
}

/** Browser-only Local Font Access API wrapper; returns names, never font data. */
export async function listLocalFonts(): Promise<ToolOutcome<string[]>> {
  type FontHandle = { family: string };
  const nav = typeof navigator === "undefined" ? undefined : (navigator as Navigator & { fonts?: { queryLocalFonts?: () => Promise<FontHandle[]> } });
  if (!nav?.fonts?.queryLocalFonts) {
    return fail("This browser does not expose the Local Font Access API. Chrome or Edge with permission is required.");
  }
  try {
    const fonts = await nav.fonts.queryLocalFonts();
    return ok(Array.from(new Set(fonts.map((font) => font.family))).sort());
  } catch {
    return fail("Font access was declined. Nothing was read — you can retry and grant permission.");
  }
}
