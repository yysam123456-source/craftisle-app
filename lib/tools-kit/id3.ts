/**
 * ID3v2 tag reading and writing, for MP3 files.
 *
 * This never touches the audio frames: a tag is a block before the first frame
 * (v2) or 128 bytes at the very end (v1). Editing text therefore keeps the file
 * bit-exact in the part that matters, which is why an MP3 tag editor can be
 * instant and lossless where a re-encode would not be.
 *
 * Written tags are ID3v2.4 with UTF-8 text. v2.4 is the only version where UTF-8
 * is legal, and it removes the UTF-16 BOM juggling that made v2.3 painful.
 */

export interface Id3Picture {
  mime: string;
  description: string;
  bytes: number;
}

export interface Id3Tag {
  present: boolean;
  version: string;
  /** Canonical names: title, artist, album, albumArtist, year, track, genre, comment, composer, disc. */
  fields: Record<string, string>;
  pictures: Id3Picture[];
  /** Byte offset of the first audio frame after any tag. */
  audioStart: number;
  hasV1: boolean;
  unsynchronised: boolean;
}

export type Id3Fields = Record<string, string>;

const V24_TO_NAME: Record<string, string> = {
  TIT2: "title",
  TPE1: "artist",
  TALB: "album",
  TPE2: "albumArtist",
  TYER: "year",
  TDRC: "year",
  TRCK: "track",
  TPOS: "disc",
  TCON: "genre",
  TCOM: "composer",
  COMM: "comment",
};

const NAME_TO_V24: Record<string, string> = {
  title: "TIT2",
  artist: "TPE1",
  album: "TALB",
  albumArtist: "TPE2",
  year: "TDRC",
  track: "TRCK",
  disc: "TPOS",
  genre: "TCON",
  composer: "TCOM",
  comment: "COMM",
};

// 2.2 used three-character frame ids; files from 1998 still turn up.
const V22_TO_NAME: Record<string, string> = {
  TT2: "title",
  TP1: "artist",
  TAL: "album",
  TP2: "albumArtist",
  TYE: "year",
  TRK: "track",
  TPA: "disc",
  TCO: "genre",
  TCM: "composer",
  COM: "comment",
};

export function hasId3(bytes: Uint8Array): boolean {
  return bytes.length >= 10 && readAscii(bytes, 0, 3) === "ID3";
}

export function readId3(bytes: Uint8Array): Id3Tag {
  const tag: Id3Tag = {
    present: false,
    version: "",
    fields: {},
    pictures: [],
    audioStart: 0,
    hasV1: false,
    unsynchronised: false,
  };

  if (hasId3(bytes)) {
    const major = bytes[3];
    const revision = bytes[4];
    const flags = bytes[5];
    tag.present = true;
    tag.version = `2.${major}.${revision}`;
    tag.unsynchronised = (flags & 0x80) !== 0;
    const size = readSyncSafe(bytes, 6);
    const end = Math.min(bytes.length, 10 + size);
    // A footer, when present, is another 10 bytes after the tag body.
    tag.audioStart = 10 + size + ((flags & 0x10) !== 0 ? 10 : 0);

    let offset = 10;
    if (major === 2) {
      while (offset + 6 <= end) {
        const id = readAscii(bytes, offset, 3);
        if (!/^[A-Z0-9]{3}$/.test(id)) break;
        const frameSize = (bytes[offset + 3] << 16) | (bytes[offset + 4] << 8) | bytes[offset + 5];
        if (frameSize <= 0) break;
        const body = bytes.subarray(offset + 6, Math.min(end, offset + 6 + frameSize));
        collectFrame(tag, bytes, V22_TO_NAME[id] ?? id, body, major);
        offset += 6 + frameSize;
      }
    } else {
      const syncSafeSizes = major >= 4;
      while (offset + 10 <= end) {
        const id = readAscii(bytes, offset, 4);
        if (!/^[A-Z0-9]{4}$/.test(id)) break;
        const frameSize = syncSafeSizes
          ? readSyncSafe(bytes, offset + 4)
          : ((bytes[offset + 4] << 24) >>> 0) + (bytes[offset + 5] << 16) + (bytes[offset + 6] << 8) + bytes[offset + 7];
        if (frameSize <= 0 || offset + 10 + frameSize > end + 10) break;
        const body = bytes.subarray(offset + 10, Math.min(end, offset + 10 + frameSize));
        collectFrame(tag, bytes, V24_TO_NAME[id] ?? id, body, major);
        offset += 10 + frameSize;
      }
    }
  } else {
    tag.audioStart = 0;
  }

  tag.hasV1 = bytes.length >= 128 && readAscii(bytes, bytes.length - 128, 3) === "TAG";
  if (tag.hasV1 && !tag.fields.title && !tag.present) tag.fields = { ...readId3v1(bytes) };
  return tag;
}

/** The trailing 128-byte block from 1996; kept only so stripping can find it. */
export function readId3v1(bytes: Uint8Array): Id3Fields {
  if (bytes.length < 128 || readAscii(bytes, bytes.length - 128, 3) !== "TAG") return {};
  const base = bytes.length - 128;
  const fields: Id3Fields = {};
  const title = readLat1(bytes, base + 3, 30);
  const artist = readLat1(bytes, base + 33, 30);
  const album = readLat1(bytes, base + 63, 30);
  const year = readLat1(bytes, base + 93, 4);
  if (title) fields.title = title;
  if (artist) fields.artist = artist;
  if (album) fields.album = album;
  if (year) fields.year = year;
  return fields;
}

/** Remove every tag, v2 header and v1 trailer, leaving pure audio frames. */
export function stripId3(bytes: Uint8Array): Uint8Array {
  const { audioStart, hasV1 } = readId3(bytes);
  const end = hasV1 ? bytes.length - 128 : bytes.length;
  return bytes.slice(audioStart, Math.max(audioStart, end));
}

/**
 * Replace the tag with a fresh v2.4 block. Empty values remove that frame, and
 * an all-empty field set writes no tag at all rather than an empty one.
 */
export function writeId3(bytes: Uint8Array, fields: Id3Fields): Uint8Array {
  const audio = stripId3(bytes);
  const frames: Uint8Array[] = [];

  for (const [name, frameId] of Object.entries(NAME_TO_V24)) {
    const raw = (fields[name] ?? "").trim();
    if (!raw) continue;
    if (frameId === "COMM") {
      // COMM carries a 3-byte language then a NUL-terminated description.
      const body = concat([new Uint8Array([3]), new Uint8Array([0, 0, 0]), new Uint8Array([0]), encodeUtf8(raw)]);
      frames.push(buildFrame(frameId, body));
    } else {
      frames.push(buildFrame(frameId, concat([new Uint8Array([3]), encodeUtf8(raw)])));
    }
  }

  if (frames.length === 0) return audio;

  const bodySize = frames.reduce((sum, frame) => sum + frame.length, 0);
  // 1 KiB of padding lets a later in-place edit grow without rewriting the file
  // header offsets, which is what most taggers expect.
  const padding = new Uint8Array(1024);
  const header = new Uint8Array(10);
  header[0] = 0x49;
  header[1] = 0x44;
  header[2] = 0x33;
  header[3] = 4;
  header[4] = 0;
  header[5] = 0;
  writeSyncSafe(header, 6, bodySize + padding.length);

  return concat([header, ...frames, padding, audio]);
}

export type Chapter = { startMs: number; endMs: number; title: string };

/**
 * Write ID3v2.4 with CHAP/CTOC chapters.
 *
 * Podcast players read chapters from these frames, not from a sidecar file, so
 * generating them here is what makes the chapter list survive a re-download.
 */
export function writeId3WithChapters(bytes: Uint8Array, fields: Id3Fields, chapters: Chapter[]): Uint8Array {
  const audio = stripId3(bytes);
  const frames: Uint8Array[] = [];

  for (const [name, frameId] of Object.entries(NAME_TO_V24)) {
    const raw = (fields[name] ?? "").trim();
    if (!raw) continue;
    if (frameId === "COMM") {
      const body = concat([new Uint8Array([3]), new Uint8Array([0, 0, 0]), new Uint8Array([0]), encodeUtf8(raw)]);
      frames.push(buildFrame(frameId, body));
    } else {
      frames.push(buildFrame(frameId, concat([new Uint8Array([3]), encodeUtf8(raw)])));
    }
  }

  const ordered = chapters
    .filter((chapter) => chapter.endMs > chapter.startMs)
    .slice()
    .sort((left, right) => left.startMs - right.startMs);

  const childIds: string[] = [];
  ordered.forEach((chapter, index) => {
    const id = `ch${index + 1}`;
    childIds.push(id);
    const titleFrame = buildFrame("TIT2", concat([new Uint8Array([3]), encodeUtf8(chapter.title || `Chapter ${index + 1}`)]));
    const head = new Uint8Array(4 * 4 + id.length + 1);
    let cursor = 0;
    for (const char of id) head[cursor++] = char.charCodeAt(0);
    cursor += 1; // NUL terminator after the element id
    const write32 = (offset: number, value: number) => {
      head[offset] = (value >>> 24) & 0xff;
      head[offset + 1] = (value >>> 16) & 0xff;
      head[offset + 2] = (value >>> 8) & 0xff;
      head[offset + 3] = value & 0xff;
    };
    const base = id.length + 1;
    write32(base, chapter.startMs);
    write32(base + 4, chapter.endMs);
    // Offsets are unknown until the audio is written; 0xFFFFFFFF is the
    // documented placeholder and players fall back to the time values.
    write32(base + 8, 0xffffffff);
    write32(base + 12, 0xffffffff);
    frames.push(buildFrame("CHAP", concat([head, titleFrame])));
  });

  if (childIds.length > 0) {
    const topId = "toc";
    const parts: Uint8Array[] = [];
    const header = new Uint8Array(topId.length + 1 + 2);
    let cursor = 0;
    for (const char of topId) header[cursor++] = char.charCodeAt(0);
    cursor += 1;
    header[cursor++] = 0x03; // top level + ordered
    header[cursor++] = childIds.length & 0xff;
    parts.push(header);
    for (const id of childIds) {
      const encoded = new Uint8Array(id.length + 1);
      for (let index = 0; index < id.length; index += 1) encoded[index] = id.charCodeAt(index);
      parts.push(encoded);
    }
    parts.push(buildFrame("TIT2", concat([new Uint8Array([3]), encodeUtf8("Chapters")])));
    frames.push(buildFrame("CTOC", concat(parts)));
  }

  if (frames.length === 0) return audio;

  const bodySize = frames.reduce((sum, frame) => sum + frame.length, 0);
  const padding = new Uint8Array(1024);
  const header = new Uint8Array(10);
  header[0] = 0x49;
  header[1] = 0x44;
  header[2] = 0x33;
  header[3] = 4;
  writeSyncSafe(header, 6, bodySize + padding.length);
  return concat([header, ...frames, padding, audio]);
}

function collectFrame(tag: Id3Tag, bytes: Uint8Array, name: string, body: Uint8Array, major: number): void {
  if (body.length === 0) return;
  if (name === "APIC" || name === "PIC") {
    tag.pictures.push({ mime: "image/*", description: "", bytes: body.length });
    return;
  }
  if (!Object.values(V24_TO_NAME).includes(name) && !Object.values(V22_TO_NAME).includes(name)) return;
  if (name === "comment") {
    // encoding, language(3), description(NUL-terminated), text
    const encoding = body[0];
    let cursor = 4;
    const wide = encoding === 1 || encoding === 2;
    while (cursor < body.length) {
      if (wide) {
        if (body[cursor] === 0 && body[cursor + 1] === 0) {
          cursor += 2;
          break;
        }
        cursor += 2;
      } else {
        if (body[cursor] === 0) {
          cursor += 1;
          break;
        }
        cursor += 1;
      }
    }
    // The description sits between the language and the text; only the text is
    // the comment, so decode from the byte after the terminator.
    const textBody = concat([new Uint8Array([encoding]), body.subarray(cursor)]);
    tag.fields.comment = decodeText(textBody, encoding).trim();
    return;
  }
  const text = decodeText(body, body[0]).trim();
  if (text) tag.fields[name] = text;
  void bytes;
  void major;
}

function decodeText(body: Uint8Array, encoding: number): string {
  if (body.length === 0) return "";
  const payload = body.subarray(1);
  if (encoding === 3) return decodeUtf8(payload);
  if (encoding === 1) {
    if (payload[0] === 0xff && payload[1] === 0xfe) return decodeUtf16(payload.subarray(2), true);
    if (payload[0] === 0xfe && payload[1] === 0xff) return decodeUtf16(payload.subarray(2), false);
    return decodeUtf16(payload, true);
  }
  if (encoding === 2) return decodeUtf16(payload, false);
  return readLat1(payload, 0, payload.length);
}

function buildFrame(id: string, body: Uint8Array): Uint8Array {
  const frame = new Uint8Array(10 + body.length);
  for (let index = 0; index < 4; index += 1) frame[index] = id.charCodeAt(index);
  writeSyncSafe(frame, 4, body.length);
  frame[10 - 2] = 0;
  frame[10 - 1] = 0;
  frame.set(body, 10);
  return frame;
}

function readSyncSafe(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] & 0x7f) << 21) |
    ((bytes[offset + 1] & 0x7f) << 14) |
    ((bytes[offset + 2] & 0x7f) << 7) |
    (bytes[offset + 3] & 0x7f)
  );
}

function writeSyncSafe(bytes: Uint8Array, offset: number, value: number): void {
  bytes[offset] = (value >> 21) & 0x7f;
  bytes[offset + 1] = (value >> 14) & 0x7f;
  bytes[offset + 2] = (value >> 7) & 0x7f;
  bytes[offset + 3] = value & 0x7f;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function encodeUtf8(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

function decodeUtf8(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes).replace(/\0+$/g, "");
}

function decodeUtf16(bytes: Uint8Array, littleEndian: boolean): string {
  let out = "";
  for (let index = 0; index + 1 < bytes.length; index += 2) {
    const code = littleEndian ? bytes[index] | (bytes[index + 1] << 8) : (bytes[index] << 8) | bytes[index + 1];
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out;
}

function readLat1(bytes: Uint8Array, offset: number, length: number): string {
  let out = "";
  for (let index = 0; index < length && offset + index < bytes.length; index += 1) {
    const code = bytes[offset + index];
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out.replace(/\0+$/g, "").trim();
}

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  let out = "";
  for (let index = 0; index < length; index += 1) out += String.fromCharCode(bytes[offset + index] ?? 0);
  return out;
}
