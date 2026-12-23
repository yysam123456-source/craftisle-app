/**
 * Walk an MKV (EBML) file far enough to list tracks and pull text subtitles.
 *
 * Matroska is a tree of length-prefixed elements, so a reader can skip whole
 * clusters without decoding video: only the block headers get touched.
 */

import type { ExtractedCue } from "./mp4-text";

export type MkvTrack = {
  number: number;
  type: number;
  codec: string;
  language: string | null;
  name: string | null;
};

export type MkvInfo = {
  timecodeScaleMs: number;
  tracks: MkvTrack[];
  clusters: number;
  warnings: string[];
};

const ID = {
  segment: 0x18538067,
  info: 0x1549a966,
  timecodeScale: 0x2ad7b1,
  tracks: 0x1654ae6b,
  trackEntry: 0xae,
  trackNumber: 0xd7,
  trackType: 0x83,
  codecId: 0x86,
  language: 0x22b59c,
  name: 0x536e,
  cluster: 0x1f43b675,
  clusterTimecode: 0xe7,
  simpleBlock: 0xa3,
  blockGroup: 0xa0,
  block: 0xa1,
  blockDuration: 0x9b,
};

type Cursor = { bytes: Uint8Array; view: DataView };

function makeCursor(bytes: Uint8Array): Cursor {
  return { bytes, view: new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength) };
}

/** Element ids keep their length marker; sizes lose it. */
function readId(cursor: Cursor, pos: number): { id: number; length: number } | null {
  if (pos >= cursor.bytes.length) return null;
  const first = cursor.bytes[pos];
  let length = 0;
  for (let bit = 7; bit >= 0; bit -= 1) {
    if (first & (1 << bit)) {
      length = 8 - bit;
      break;
    }
  }
  if (length === 0 || length > 4 || pos + length > cursor.bytes.length) return null;
  let id = 0;
  for (let index = 0; index < length; index += 1) id = id * 256 + cursor.bytes[pos + index];
  return { id, length };
}

function readSize(cursor: Cursor, pos: number): { size: number; length: number } | null {
  if (pos >= cursor.bytes.length) return null;
  const first = cursor.bytes[pos];
  let length = 0;
  for (let bit = 7; bit >= 0; bit -= 1) {
    if (first & (1 << bit)) {
      length = 8 - bit;
      break;
    }
  }
  if (length === 0 || length > 8 || pos + length > cursor.bytes.length) return null;
  let value = first & ((1 << (8 - length)) - 1);
  let allOnes = value === (1 << (8 - length)) - 1;
  for (let index = 1; index < length; index += 1) {
    const byte = cursor.bytes[pos + index];
    value = value * 256 + byte;
    if (byte !== 0xff) allOnes = false;
  }
  if (allOnes) return { size: Number.MAX_SAFE_INTEGER, length };
  return { size: value, length };
}

type Element = { id: number; dataStart: number; dataEnd: number };

function readElement(cursor: Cursor, pos: number, limit: number): Element | null {
  const id = readId(cursor, pos);
  if (!id) return null;
  const size = readSize(cursor, pos + id.length);
  if (!size) return null;
  const dataStart = pos + id.length + size.length;
  const dataEnd = Math.min(limit, dataStart + Math.min(size.size, limit - dataStart));
  return { id: id.id, dataStart, dataEnd };
}

function readUint(bytes: Uint8Array, start: number, end: number): number {
  let value = 0;
  for (let index = start; index < end; index += 1) value = value * 256 + bytes[index];
  return value;
}

function readString(bytes: Uint8Array, start: number, end: number): string {
  let stop = end;
  while (stop > start && bytes[stop - 1] === 0) stop -= 1;
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes.subarray(start, stop)).trim();
}

function parseTrackEntry(cursor: Cursor, entry: Element): MkvTrack {
  const track: MkvTrack = { number: 0, type: 0, codec: "", language: null, name: null };
  let pos = entry.dataStart;
  while (pos < entry.dataEnd) {
    const child = readElement(cursor, pos, entry.dataEnd);
    if (!child) break;
    if (child.id === ID.trackNumber) track.number = readUint(cursor.bytes, child.dataStart, child.dataEnd);
    else if (child.id === ID.trackType) track.type = readUint(cursor.bytes, child.dataStart, child.dataEnd);
    else if (child.id === ID.codecId) track.codec = readString(cursor.bytes, child.dataStart, child.dataEnd);
    else if (child.id === ID.language) track.language = readString(cursor.bytes, child.dataStart, child.dataEnd) || null;
    else if (child.id === ID.name) track.name = readString(cursor.bytes, child.dataStart, child.dataEnd) || null;
    pos = child.dataEnd;
  }
  return track;
}

/** Walk the segment once: collect the track list and the timecode scale. */
export function parseMkv(bytes: Uint8Array): MkvInfo {
  const cursor = makeCursor(bytes);
  const info: MkvInfo = { timecodeScaleMs: 1, tracks: [], clusters: 0, warnings: [] };
  let pos = 0;
  let segment: Element | null = null;
  const topLimit = bytes.length;
  while (pos < topLimit) {
    const element = readElement(cursor, pos, topLimit);
    if (!element) break;
    if (element.id === ID.segment) {
      segment = element;
      break;
    }
    pos = element.dataEnd;
  }
  if (!segment) {
    info.warnings.push("没有找到 Segment：这不是 MKV/WebM，或者文件头被截断。");
    return info;
  }

  pos = segment.dataStart;
  while (pos < segment.dataEnd) {
    const element = readElement(cursor, pos, segment.dataEnd);
    if (!element) break;
    if (element.id === ID.info) {
      let at = element.dataStart;
      while (at < element.dataEnd) {
        const child = readElement(cursor, at, element.dataEnd);
        if (!child) break;
        if (child.id === ID.timecodeScale) {
          const ns = readUint(cursor.bytes, child.dataStart, child.dataEnd);
          if (ns > 0) info.timecodeScaleMs = ns / 1e6;
        }
        at = child.dataEnd;
      }
    } else if (element.id === ID.tracks) {
      let at = element.dataStart;
      while (at < element.dataEnd) {
        const child = readElement(cursor, at, element.dataEnd);
        if (!child) break;
        if (child.id === ID.trackEntry) info.tracks.push(parseTrackEntry(cursor, child));
        at = child.dataEnd;
      }
    } else if (element.id === ID.cluster) {
      info.clusters += 1;
    }
    pos = element.dataEnd;
  }

  if (!info.tracks.length) info.warnings.push("没读到任何 TrackEntry，文件可能只有 Segment 头。");
  return info;
}

function blockText(codec: string, bytes: Uint8Array, start: number, end: number): string {
  let stop = end;
  while (stop > start && bytes[stop - 1] === 0) stop -= 1;
  const raw = new TextDecoder("utf-8", { fatal: false }).decode(bytes.subarray(start, stop));
  const text = raw.replace(/\r$/g, "");
  if (/S_TEXT\/(ASS|SSA)/i.test(codec)) {
    // Matroska stores ASS dialogue fields without the "Dialogue:" keyword.
    const parts: string[] = [];
    let cursor = 0;
    for (let field = 0; field < 8; field += 1) {
      const comma = text.indexOf(",", cursor);
      if (comma < 0) return text;
      parts.push(text.slice(cursor, comma));
      cursor = comma + 1;
    }
    return text.slice(cursor).replace(/\\N/g, "\n").trim();
  }
  return text.trim();
}

/** Collect the subtitle blocks of one track as cues, waiting for the next block for an end time. */
export function extractMkvSubtitles(bytes: Uint8Array, trackNumber: number): { cues: ExtractedCue[]; warnings: string[] } {
  const cursor = makeCursor(bytes);
  const info = parseMkv(bytes);
  const track = info.tracks.find((candidate) => candidate.number === trackNumber);
  const warnings: string[] = [];
  if (!track) return { cues: [], warnings: ["没有这条轨。"] };

  const scale = info.timecodeScaleMs;
  const cues: ExtractedCue[] = [];
  let segmentStart = -1;
  let segmentEnd = bytes.length;
  {
    let pos = 0;
    while (pos < bytes.length) {
      const element = readElement(cursor, pos, bytes.length);
      if (!element) break;
      if (element.id === ID.segment) {
        segmentStart = element.dataStart;
        segmentEnd = element.dataEnd;
        break;
      }
      pos = element.dataEnd;
    }
  }
  if (segmentStart < 0) return { cues, warnings: ["没有找到 Segment。"] };

  let pos = segmentStart;
  while (pos < segmentEnd) {
    const cluster = readElement(cursor, pos, segmentEnd);
    if (!cluster) break;
    if (cluster.id !== ID.cluster) {
      pos = cluster.dataEnd;
      continue;
    }
    let clusterTime = 0;
    let at = cluster.dataStart;
    const found: { startMs: number; text: string; durationMs: number | null }[] = [];
    while (at < cluster.dataEnd) {
      const child = readElement(cursor, at, cluster.dataEnd);
      if (!child) break;
      if (child.id === ID.clusterTimecode) {
        clusterTime = readUint(cursor.bytes, child.dataStart, child.dataEnd) * scale;
      } else if (child.id === ID.simpleBlock) {
        const block = readBlock(cursor, child.dataStart, child.dataEnd);
        if (block && block.track === trackNumber) {
          if (block.laced) warnings.push("这条轨用了 lacing，只取了第一帧。");
          const text = blockText(track.codec, cursor.bytes, block.dataStart, block.dataEnd);
          if (text) found.push({ startMs: clusterTime + block.relativeMs, text, durationMs: null });
        }
      } else if (child.id === ID.blockGroup) {
        let inner = child.dataStart;
        let blockTime: { track: number; relativeMs: number; dataStart: number; dataEnd: number; laced: boolean } | null = null;
        let duration: number | null = null;
        while (inner < child.dataEnd) {
          const grand = readElement(cursor, inner, child.dataEnd);
          if (!grand) break;
          if (grand.id === ID.block) blockTime = readBlock(cursor, grand.dataStart, grand.dataEnd);
          else if (grand.id === ID.blockDuration) duration = readUint(cursor.bytes, grand.dataStart, grand.dataEnd) * scale;
          inner = grand.dataEnd;
        }
        if (blockTime && blockTime.track === trackNumber) {
          const text = blockText(track.codec, cursor.bytes, blockTime.dataStart, blockTime.dataEnd);
          if (text) found.push({ startMs: clusterTime + blockTime.relativeMs, text, durationMs: duration });
        }
      }
      at = child.dataEnd;
    }
    cues.push(...found.map((entry) => ({ startMs: Math.max(0, Math.round(entry.startMs)), endMs: 0, text: entry.text })));
    // Attach the explicit duration where the file provided one; otherwise the next cue closes it.
    for (let index = 0; index < found.length; index += 1) {
      const cue = cues[cues.length - found.length + index];
      if (found[index].durationMs) cue.endMs = cue.startMs + Math.round(found[index].durationMs ?? 0);
    }
    pos = cluster.dataEnd;
  }

  cues.sort((a, b) => a.startMs - b.startMs);
  for (let index = 0; index < cues.length; index += 1) {
    if (cues[index].endMs > cues[index].startMs) continue;
    const next = cues[index + 1];
    cues[index].endMs = next ? Math.max(cues[index].startMs + 200, next.startMs) : cues[index].startMs + 2000;
  }
  if (!cues.length) warnings.push("这条轨在本文件里没有可读的文本块。");
  return { cues, warnings };
}

function readBlock(cursor: Cursor, start: number, end: number): { track: number; relativeMs: number; dataStart: number; dataEnd: number; laced: boolean } | null {
  if (start >= end) return null;
  const first = cursor.bytes[start];
  let length = 0;
  for (let bit = 7; bit >= 0; bit -= 1) {
    if (first & (1 << bit)) {
      length = 8 - bit;
      break;
    }
  }
  if (!length) return null;
  let track = first & ((1 << (8 - length)) - 1);
  for (let index = 1; index < length; index += 1) track = track * 256 + cursor.bytes[start + index];
  const timePos = start + length;
  if (timePos + 3 > end) return null;
  const raw = (cursor.bytes[timePos] << 8) | cursor.bytes[timePos + 1];
  const relativeMs = raw >= 0x8000 ? raw - 0x10000 : raw;
  const flags = cursor.bytes[timePos + 2];
  const laced = (flags & 0x06) !== 0;
  return { track, relativeMs, dataStart: timePos + 3, dataEnd: end, laced };
}
