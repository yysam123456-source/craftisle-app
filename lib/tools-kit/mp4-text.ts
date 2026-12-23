/**
 * Pull the text track out of an MP4 and turn it into cues.
 *
 * Subtitle tracks in MP4 are ordinary samples: a table says how long each one
 * lasts and where its bytes live. That is enough to rebuild an SRT without
 * touching the video, so nothing is re-encoded.
 */

import { readBoxes, type Box } from "./mp4";

export type TextTrackInfo = {
  trackId: number;
  handler: string;
  format: string;
  sampleCount: number;
  language: string | null;
};

export type ExtractedCue = { startMs: number; endMs: number; text: string };

export type TextExtractResult = {
  tracks: TextTrackInfo[];
  cues: ExtractedCue[];
  warnings: string[];
};

const TEXT_FORMATS = new Set(["tx3g", "text", "wvtt", "stpp"]);

function dv(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function ascii(bytes: Uint8Array, start: number, length: number): string {
  let out = "";
  for (let index = 0; index < length; index += 1) out += String.fromCharCode(bytes[start + index] ?? 0);
  return out;
}

function body(box: Box): { start: number; end: number } {
  return { start: box.start + box.header, end: box.start + box.size };
}

function child(bytes: Uint8Array, parent: Box, type: string): Box | undefined {
  const { start, end } = body(parent);
  return readBoxes(bytes, start, end).find((candidate) => candidate.type === type);
}

function decodeUtf8(bytes: Uint8Array, start: number, length: number): string {
  try {
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes.subarray(start, start + length));
  } catch {
    return ascii(bytes, start, length);
  }
}

function readFullBoxHeader(bytes: Uint8Array, box: Box): { version: number; start: number } {
  const { start } = body(box);
  const version = bytes[start] ?? 0;
  return { version, start: start + 4 };
}

function parseMdhd(bytes: Uint8Array, box: Box): { timescale: number; language: string | null } {
  const { version, start } = readFullBoxHeader(bytes, box);
  const view = dv(bytes);
  const timescale = version === 1 ? view.getUint32(start + 16) : view.getUint32(start + 8);
  const langOffset = version === 1 ? start + 24 : start + 16;
  const packed = view.getUint16(langOffset);
  let language: string | null = null;
  if (packed) {
    const a = ((packed >> 10) & 0x1f) + 0x60;
    const b = ((packed >> 5) & 0x1f) + 0x60;
    const c = (packed & 0x1f) + 0x60;
    language = String.fromCharCode(a, b, c);
    if (!/^[a-z]{3}$/.test(language)) language = null;
  }
  return { timescale: timescale || 1000, language };
}

function parseStts(bytes: Uint8Array, box: Box): { count: number; delta: number }[] {
  const { start } = readFullBoxHeader(bytes, box);
  const view = dv(bytes);
  const count = view.getUint32(start);
  const entries: { count: number; delta: number }[] = [];
  for (let index = 0; index < count; index += 1) {
    const at = start + 4 + index * 8;
    if (at + 8 > bytes.length) break;
    entries.push({ count: view.getUint32(at), delta: view.getUint32(at + 4) });
  }
  return entries;
}

function parseStsz(bytes: Uint8Array, box: Box): number[] {
  const { start } = readFullBoxHeader(bytes, box);
  const view = dv(bytes);
  // stsz is sample_size then sample_count; a fixed size means no per-sample table.
  const fixed = view.getUint32(start);
  const count = view.getUint32(start + 4);
  if (fixed) return Array.from({ length: count }, () => fixed);
  const sizes: number[] = [];
  for (let index = 0; index < count; index += 1) {
    const at = start + 8 + index * 4;
    if (at + 4 > bytes.length) break;
    sizes.push(view.getUint32(at));
  }
  return sizes;
}

function parseStsc(bytes: Uint8Array, box: Box): { firstChunk: number; perChunk: number }[] {
  const { start } = readFullBoxHeader(bytes, box);
  const view = dv(bytes);
  const count = view.getUint32(start);
  const entries: { firstChunk: number; perChunk: number }[] = [];
  for (let index = 0; index < count; index += 1) {
    const at = start + 4 + index * 12;
    if (at + 12 > bytes.length) break;
    entries.push({ firstChunk: view.getUint32(at), perChunk: view.getUint32(at + 4) });
  }
  return entries;
}

function parseChunkOffsets(bytes: Uint8Array, box: Box): number[] {
  const { version, start } = readFullBoxHeader(bytes, box);
  const view = dv(bytes);
  const count = view.getUint32(start);
  const offsets: number[] = [];
  for (let index = 0; index < count; index += 1) {
    if (version === 1) {
      const at = start + 4 + index * 8;
      if (at + 8 > bytes.length) break;
      offsets.push(Number(view.getBigUint64(at)));
    } else {
      const at = start + 4 + index * 4;
      if (at + 4 > bytes.length) break;
      offsets.push(view.getUint32(at));
    }
  }
  return offsets;
}

/** Sample byte offsets in presentation order, resolved from stsc + stco + stsz. */
function sampleOffsets(sizes: number[], chunks: number[], stsc: { firstChunk: number; perChunk: number }[]): number[] {
  const offsets: number[] = [];
  let sample = 0;
  for (let chunk = 1; chunk <= chunks.length && sample < sizes.length; chunk += 1) {
    let entry = stsc[0];
    for (const candidate of stsc) if (candidate.firstChunk <= chunk) entry = candidate;
    if (!entry) break;
    let cursor = chunks[chunk - 1];
    for (let index = 0; index < entry.perChunk && sample < sizes.length; index += 1) {
      offsets.push(cursor);
      cursor += sizes[sample];
      sample += 1;
    }
  }
  return offsets;
}

/** Strip the 2-byte length prefix and any trailing style boxes from a tx3g sample. */
function decodeTextSample(bytes: Uint8Array, offset: number, size: number, format: string): string {
  if (offset + size > bytes.length) return "";
  if (format === "tx3g" || format === "text") {
    if (size < 2) return "";
    const view = dv(bytes);
    const length = view.getUint16(offset);
    return decodeUtf8(bytes, offset + 2, Math.min(length, size - 2)).trim();
  }
  return decodeUtf8(bytes, offset, size).trim();
}

/** Read every text track and expand its samples into cues. */
export function extractTextTracks(bytes: Uint8Array): TextExtractResult {
  const warnings: string[] = [];
  const tracks: TextTrackInfo[] = [];
  const cues: ExtractedCue[] = [];
  const top = readBoxes(bytes);
  const moov = top.find((box) => box.type === "moov");
  if (!moov) return { tracks, cues, warnings: ["没有 moov 盒：这可能不是 MP4，或文件被截断。"] };

  const moovStart = body(moov).start;
  const traks = readBoxes(bytes, moovStart, moov.start + moov.size).filter((box) => box.type === "trak");
  if (!traks.length) warnings.push("moov 里没有 trak，读不到任何轨。");

  traks.forEach((trak, index) => {
    const trakBody = body(trak).start;
    const children = readBoxes(bytes, trakBody, trak.start + trak.size);
    const tkhd = children.find((box) => box.type === "tkhd");
    let trackId = index + 1;
    if (tkhd) {
      const { version, start } = readFullBoxHeader(bytes, tkhd);
      const view = dv(bytes);
      trackId = version === 1 ? view.getUint32(start + 16) : view.getUint32(start + 8);
    }
    const mdia = children.find((box) => box.type === "mdia");
    if (!mdia) return;
    const mdiaChildren = readBoxes(bytes, body(mdia).start, mdia.start + mdia.size);
    const hdlr = mdiaChildren.find((box) => box.type === "hdlr");
    const handler = hdlr ? ascii(bytes, body(hdlr).start + 8, 4) : "";
    const mdhd = mdiaChildren.find((box) => box.type === "mdhd");
    const timing = mdhd ? parseMdhd(bytes, mdhd) : { timescale: 1000, language: null };
    const minf = mdiaChildren.find((box) => box.type === "minf");
    if (!minf) return;
    const stbl = child(bytes, minf, "stbl");
    if (!stbl) return;
    const stblChildren = readBoxes(bytes, body(stbl).start, stbl.start + stbl.size);
    const stsd = stblChildren.find((box) => box.type === "stsd");
    if (!stsd) return;
    const { start: stsdStart } = readFullBoxHeader(bytes, stsd);
    const entryCount = dv(bytes).getUint32(stsdStart);
    let format = "";
    if (entryCount > 0) {
      const entries = readBoxes(bytes, stsdStart + 4, stsd.start + stsd.size);
      format = entries[0]?.type ?? "";
    }
    if (!TEXT_FORMATS.has(format)) return;

    const stts = stblChildren.find((box) => box.type === "stts");
    const stsz = stblChildren.find((box) => box.type === "stsz");
    const stsc = stblChildren.find((box) => box.type === "stsc");
    const stco = stblChildren.find((box) => box.type === "stco") ?? stblChildren.find((box) => box.type === "co64");
    if (!stts || !stsz || !stsc || !stco) {
      warnings.push(`轨 ${trackId} 是 ${format}，但缺少取样表，跳过。`);
      return;
    }
    const sizes = parseStsz(bytes, stsz);
    const offsets = sampleOffsets(sizes, parseChunkOffsets(bytes, stco), parseStsc(bytes, stsc));
    const durations: number[] = [];
    for (const entry of parseStts(bytes, stts)) {
      for (let index = 0; index < entry.count; index += 1) durations.push(entry.delta);
    }

    tracks.push({ trackId, handler: handler || "sbtl", format, sampleCount: sizes.length, language: timing.language });
    if (format === "wvtt" || format === "stpp") {
      warnings.push(`轨 ${trackId} 是 ${format}，码流里没有可直接取出的纯文本，先跳过。`);
    }

    let cursorMs = 0;
    const count = Math.min(sizes.length, offsets.length);
    for (let index = 0; index < count; index += 1) {
      const durationMs = ((durations[index] ?? 0) / timing.timescale) * 1000;
      const text = format === "wvtt" || format === "stpp" ? "" : decodeTextSample(bytes, offsets[index], sizes[index], format);
      if (text) cues.push({ startMs: Math.round(cursorMs), endMs: Math.round(cursorMs + durationMs), text });
      cursorMs += durationMs;
    }
  });

  if (!tracks.length) warnings.push("这个 MP4 里没有文本字幕轨。字幕可能是烧进画面的，也可能在旁边的 .srt 里。");
  cues.sort((a, b) => a.startMs - b.startMs);
  return { tracks, cues, warnings };
}
