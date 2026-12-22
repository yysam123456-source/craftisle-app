/**
 * Bencode reader for .torrent metadata. Bencode is the small encoding used by
 * BitTorrent: integers, byte strings, lists and dictionaries. Parsing it needs
 * no library, which is why it belongs in the browser-only tool set.
 */

import { fail, ok, type ToolOutcome } from "./types";

export type BValue =
  | { kind: "int"; value: number }
  | { kind: "str"; text: string; bytes: Uint8Array }
  | { kind: "list"; items: BValue[] }
  | { kind: "dict"; entries: Record<string, BValue> };

const decoder = new TextDecoder("utf-8", { fatal: false });

const asText = (bytes: Uint8Array): string => {
  const decoded = decoder.decode(bytes);
  // Reject replacement characters: those mean the bytes are not UTF-8 (a hash,
  // a piece table). Keeping them would corrupt the display.
  return decoded.includes("\uFFFD") ? new TextDecoder("latin1").decode(bytes) : decoded;
};

class Reader {
  data: Uint8Array;
  pos = 0;

  constructor(data: Uint8Array) {
    this.data = data;
  }

  peek(): number {
    return this.data[this.pos];
  }

  expect(byte: number, what: string): void {
    if (this.data[this.pos] !== byte) {
      throw new Error(`Expected ${what} at byte ${this.pos}.`);
    }
    this.pos += 1;
  }

  readUntil(terminator: number): string {
    const start = this.pos;
    while (this.pos < this.data.length && this.data[this.pos] !== terminator) this.pos += 1;
    if (this.pos >= this.data.length) throw new Error("Unexpected end of input.");
    const slice = this.data.subarray(start, this.pos);
    this.pos += 1;
    return new TextDecoder("latin1").decode(slice);
  }

  value(): BValue {
    const byte = this.peek();
    if (byte === 0x69) {
      this.pos += 1;
      const raw = this.readUntil(0x65);
      const value = Number(raw);
      if (!Number.isFinite(value)) throw new Error(`Invalid integer "${raw}".`);
      return { kind: "int", value };
    }
    if (byte === 0x6c) {
      this.pos += 1;
      const items: BValue[] = [];
      while (this.pos < this.data.length && this.peek() !== 0x65) items.push(this.value());
      this.expect(0x65, "'e' closing a list");
      return { kind: "list", items };
    }
    if (byte === 0x64) {
      this.pos += 1;
      const entries: Record<string, BValue> = {};
      while (this.pos < this.data.length && this.peek() !== 0x65) {
        const key = this.value();
        if (key.kind !== "str") throw new Error("Dictionary keys must be strings.");
        entries[key.text] = this.value();
      }
      this.expect(0x65, "'e' closing a dictionary");
      return { kind: "dict", entries };
    }
    if (byte >= 0x30 && byte <= 0x39) {
      const length = Number(this.readUntil(0x3a));
      if (!Number.isFinite(length) || length < 0) throw new Error("Invalid string length.");
      if (this.pos + length > this.data.length) throw new Error("String runs past the end of the input.");
      const bytes = this.data.subarray(this.pos, this.pos + length);
      this.pos += length;
      return { kind: "str", text: asText(bytes), bytes };
    }
    throw new Error(`Unexpected byte 0x${byte?.toString(16) ?? "??"} at ${this.pos}.`);
  }
}

export function parseBencode(bytes: Uint8Array): ToolOutcome<BValue> {
  if (bytes.length === 0) return fail("The file is empty.");
  try {
    const reader = new Reader(bytes);
    const value = reader.value();
    if (reader.pos !== bytes.length) {
      return fail(`Parsed ${reader.pos} of ${bytes.length} bytes. Trailing bytes usually mean this is not a .torrent file.`);
    }
    return ok(value);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not decode the file.");
  }
}

export type TorrentSummary = {
  name: string | null;
  totalBytes: number;
  pieceLength: number | null;
  pieceCount: number | null;
  files: { path: string; bytes: number }[];
  trackers: string[];
  webSeeds: string[];
  private: boolean;
  createdBy: string | null;
  comment: string | null;
  warnings: string[];
};

const dictOf = (value: BValue | undefined): Record<string, BValue> =>
  value && value.kind === "dict" ? value.entries : {};

const textOf = (value: BValue | undefined): string | null =>
  value && value.kind === "str" ? value.text : null;

const intOf = (value: BValue | undefined): number | null =>
  value && value.kind === "int" ? value.value : null;

const listOf = (value: BValue | undefined): BValue[] =>
  value && value.kind === "list" ? value.items : [];

export function summariseTorrent(root: BValue): ToolOutcome<TorrentSummary> {
  if (root.kind !== "dict") return fail("A .torrent file is a dictionary at the top level.");
  const info = dictOf(root.entries.info);
  if (Object.keys(info).length === 0) return fail("No info dictionary: this is not a torrent metainfo file.");

  const name = textOf(info.name);
  const pieceLength = intOf(info["piece length"]);
  const pieces = info.pieces;
  const pieceCount = pieces && pieces.kind === "str" ? Math.floor(pieces.bytes.length / 20) : null;

  const files: { path: string; bytes: number }[] = [];
  const multi = listOf(info.files);
  for (const entry of multi) {
    const dict = dictOf(entry);
    const parts = listOf(dict.path).map((part) => textOf(part) ?? "?").join("/");
    files.push({ path: parts || "?", bytes: intOf(dict.length) ?? 0 });
  }
  const singleLength = intOf(info.length);

  const trackers: string[] = [];
  const announce = textOf(root.entries.announce);
  if (announce) trackers.push(announce);
  for (const tier of listOf(root.entries["announce-list"])) {
    for (const item of listOf(tier)) {
      const url = textOf(item);
      if (url && !trackers.includes(url)) trackers.push(url);
    }
  }

  const webSeeds = listOf(root.entries["url-list"]).map((item) => textOf(item)).filter((url): url is string => Boolean(url));

  const warnings: string[] = [];
  if (!name) warnings.push("The info dictionary has no name, so the torrent has no display name.");
  if (!pieceLength) warnings.push("No piece length is declared; most clients will refuse the file.");
  const totalBytes = singleLength ?? files.reduce((sum, file) => sum + file.bytes, 0);
  if (totalBytes === 0) warnings.push("The declared total size is zero.");
  if (trackers.length === 0) warnings.push("There are no trackers; the torrent relies on DHT or peer exchange only.");
  if (multi.length > 0 && singleLength !== null) warnings.push("Both info.length and info.files are present; clients ignore one of them, so the file list is ambiguous.");
  if (pieceCount !== null && pieceLength && Math.ceil(totalBytes / pieceLength) !== pieceCount) {
    warnings.push(`The piece table has ${pieceCount} hashes but the size implies ${Math.ceil(totalBytes / pieceLength)}. The metadata is inconsistent.`);
  }

  return ok({
    name,
    totalBytes,
    pieceLength,
    pieceCount,
    files,
    trackers,
    webSeeds,
    private: intOf(info.private) === 1,
    createdBy: textOf(root.entries["created by"]),
    comment: textOf(root.entries.comment),
    warnings,
  });
}

const fmtBytes = (bytes: number): string => {
  const units = ["B", "KiB", "MiB", "GiB", "TiB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${unit === 0 ? value : value.toFixed(2)} ${units[unit]}`;
};

export function formatTorrentSummary(summary: TorrentSummary): string {
  const out: string[] = [];
  out.push(`Name              ${summary.name ?? "—"}`);
  out.push(`Total size        ${fmtBytes(summary.totalBytes)} (${summary.totalBytes} bytes)`);
  out.push(`Piece length      ${summary.pieceLength ? fmtBytes(summary.pieceLength) : "—"}`);
  out.push(`Pieces            ${summary.pieceCount ?? "—"}`);
  out.push(`Private           ${summary.private ? "yes (DHT and PEX disabled)" : "no"}`);
  if (summary.createdBy) out.push(`Created by        ${summary.createdBy}`);
  if (summary.comment) out.push(`Comment           ${summary.comment}`);
  out.push("");
  out.push(`TRACKERS (${summary.trackers.length})`);
  if (summary.trackers.length === 0) out.push("  none");
  for (const tracker of summary.trackers) out.push(`  ${tracker}`);
  if (summary.webSeeds.length) {
    out.push("");
    out.push(`WEB SEEDS (${summary.webSeeds.length})`);
    for (const seed of summary.webSeeds) out.push(`  ${seed}`);
  }
  if (summary.files.length) {
    out.push("");
    out.push(`FILES (${summary.files.length})`);
    for (const file of summary.files.slice(0, 200)) out.push(`  ${fmtBytes(file.bytes).padStart(12)}  ${file.path}`);
    if (summary.files.length > 200) out.push(`  … ${summary.files.length - 200} more`);
  }
  if (summary.warnings.length) {
    out.push("");
    out.push("WARNINGS");
    for (const warning of summary.warnings) out.push(`  ! ${warning}`);
  }
  return out.join("\n");
}
