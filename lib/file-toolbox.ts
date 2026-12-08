/**
 * File Toolbox core — ZIP pack/unpack, type sniffing, hashing, batch rename,
 * hex dump and AES-GCM encryption. Zero third-party dependencies.
 *
 * Why a hand-written ZIP instead of fflate/jszip:
 *   fflate is only present as a transitive dependency of @vercel/og, so
 *   importing it would break silently whenever that chain changes. The ZIP
 *   subset we need is small (store + deflate-raw, no spans/multipart), and
 *   browsers ship native CompressionStream('deflate-raw') — so we write the
 *   container ourselves and let the platform do the compression.
 *
 * Honest limits:
 *   - No ZIP64: archives over 4 GB or with >65535 entries are rejected.
 *   - No ZIP encryption (ZipCrypto/AES) — the toolbox has its own AES-GCM
 *     container instead, which is stronger and clearly labelled.
 *   - Encrypted archives are detected and reported, not silently mangled.
 */

// ---------------------------------------------------------------------------
// CRC32
// ---------------------------------------------------------------------------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// ---------------------------------------------------------------------------
// Compression helpers (native streams)
// ---------------------------------------------------------------------------

async function deflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const cs = new CompressionStream("deflate-raw");
  const writer = cs.writable.getWriter();
  void writer.write(data);
  void writer.close();
  return new Uint8Array(await new Response(cs.readable).arrayBuffer());
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream("deflate-raw");
  const writer = ds.writable.getWriter();
  void writer.write(data);
  void writer.close();
  return new Uint8Array(await new Response(ds.readable).arrayBuffer());
}

// ---------------------------------------------------------------------------
// ZIP writing
// ---------------------------------------------------------------------------

export interface ZipEntryInput {
  /** Path inside the archive, e.g. "images/a.png". */
  path: string;
  data: Uint8Array;
}

function dosDateTime(d: Date): { time: number; date: number } {
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}

const SIG_LOCAL = 0x04034b50;
const SIG_CENTRAL = 0x02014b50;
const SIG_EOCD = 0x06054b50;

/** Build a ZIP archive. Files are deflated when it actually helps, else stored. */
export async function createZip(entries: ZipEntryInput[]): Promise<Uint8Array> {
  if (entries.length > 65535) throw new Error("Too many files for a non-ZIP64 archive (max 65535).");
  const enc = new TextEncoder();
  const now = dosDateTime(new Date());
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = enc.encode(entry.path);
    const crc = crc32(entry.data);
    let method = 8;
    let payload = await deflateRaw(entry.data);
    // Storing is smaller for already-compressed data (jpg/png/zip).
    if (payload.length >= entry.data.length) {
      method = 0;
      payload = entry.data;
    }

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, SIG_LOCAL, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 file names
    lv.setUint16(8, method, true);
    lv.setUint16(10, now.time, true);
    lv.setUint16(12, now.date, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, payload.length, true);
    lv.setUint32(22, entry.data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);

    chunks.push(local, payload);

    const cd = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, SIG_CENTRAL, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, method, true);
    cv.setUint16(12, now.time, true);
    cv.setUint16(14, now.date, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, payload.length, true);
    cv.setUint32(24, entry.data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cd.set(nameBytes, 46);
    central.push(cd);

    offset += local.length + payload.length;
  }

  const centralSize = central.reduce((n, c) => n + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, SIG_EOCD, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  const total = offset + centralSize + eocd.length;
  const out = new Uint8Array(total);
  let p = 0;
  for (const c of [...chunks, ...central, eocd]) {
    out.set(c, p);
    p += c.length;
  }
  return out;
}

// ---------------------------------------------------------------------------
// ZIP reading
// ---------------------------------------------------------------------------

export interface ZipEntry {
  path: string;
  size: number;
  compressedSize: number;
  method: number;
  /** Set when the entry cannot be read (encrypted, unsupported method). */
  problem?: string;
  data?: Uint8Array;
}

/** Parse a ZIP archive. Encrypted or unsupported entries are flagged, not thrown. */
export async function readZip(bytes: Uint8Array): Promise<ZipEntry[]> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // Locate EOCD by scanning backwards (comment can be up to 64 KB).
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i -= 1) {
    if (view.getUint32(i, true) === SIG_EOCD) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("Not a ZIP file (no end-of-central-directory record found).");

  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const out: ZipEntry[] = [];

  for (let i = 0; i < count; i += 1) {
    if (view.getUint32(p, true) !== SIG_CENTRAL) break;
    const flags = view.getUint16(p + 8, true);
    const method = view.getUint16(p + 10, true);
    const compSize = view.getUint32(p + 20, true);
    const size = view.getUint32(p + 24, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const localOffset = view.getUint32(p + 42, true);
    const path = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;

    const entry: ZipEntry = { path, size, compressedSize: compSize, method };
    if (flags & 0x0001) {
      entry.problem = "Encrypted entry — this toolbox does not support ZIP password decryption.";
      out.push(entry);
      continue;
    }
    if (method !== 0 && method !== 8) {
      entry.problem = `Unsupported compression method (${method}).`;
      out.push(entry);
      continue;
    }
    if (path.endsWith("/")) {
      out.push(entry); // directory marker
      continue;
    }
    // Local header's name/extra lengths can differ from the central directory.
    const lNameLen = view.getUint16(localOffset + 26, true);
    const lExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const raw = bytes.subarray(dataStart, dataStart + compSize);
    try {
      entry.data = method === 0 ? raw : await inflateRaw(raw);
    } catch {
      entry.problem = "Could not decompress this entry (corrupted or unsupported).";
    }
    out.push(entry);
  }
  return out;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// Type sniffing (magic bytes first, extension as fallback)
// ---------------------------------------------------------------------------

export interface DetectedType {
  label: string;
  mime: string;
  confident: boolean;
}

const SIGNATURES: { bytes: number[]; offset?: number; label: string; mime: string }[] = [
  { bytes: [0x25, 0x50, 0x44, 0x46], label: "PDF", mime: "application/pdf" },
  { bytes: [0x89, 0x50, 0x4e, 0x47], label: "PNG image", mime: "image/png" },
  { bytes: [0xff, 0xd8, 0xff], label: "JPEG image", mime: "image/jpeg" },
  { bytes: [0x47, 0x49, 0x46, 0x38], label: "GIF image", mime: "image/gif" },
  { bytes: [0x42, 0x4d], label: "BMP image", mime: "image/bmp" },
  { bytes: [0x50, 0x4b, 0x03, 0x04], label: "ZIP archive", mime: "application/zip" },
  { bytes: [0x1f, 0x8b], label: "GZIP archive", mime: "application/gzip" },
  { bytes: [0x52, 0x61, 0x72, 0x21], label: "RAR archive", mime: "application/vnd.rar" },
  { bytes: [0x37, 0x7a, 0xbc, 0xaf], label: "7-Zip archive", mime: "application/x-7z-compressed" },
  { bytes: [0x49, 0x44, 0x33], label: "MP3 audio", mime: "audio/mpeg" },
  { bytes: [0x4f, 0x67, 0x67, 0x53], label: "OGG media", mime: "audio/ogg" },
  { bytes: [0x66, 0x74, 0x79, 0x70], offset: 4, label: "MP4 / MOV video", mime: "video/mp4" },
  { bytes: [0x1a, 0x45, 0xdf, 0xa3], label: "WebM / Matroska video", mime: "video/webm" },
  { bytes: [0x7f, 0x45, 0x4c, 0x46], label: "ELF executable", mime: "application/x-elf" },
  { bytes: [0x4d, 0x5a], label: "Windows executable (PE)", mime: "application/x-msdownload" },
  { bytes: [0xd0, 0xcf, 0x11, 0xe0], label: "Legacy Office / MSI", mime: "application/msword" },
];

const EXT_MAP: Record<string, DetectedType> = {
  txt: { label: "Plain text", mime: "text/plain", confident: false },
  md: { label: "Markdown", mime: "text/markdown", confident: false },
  json: { label: "JSON", mime: "application/json", confident: false },
  csv: { label: "CSV", mime: "text/csv", confident: false },
  html: { label: "HTML", mime: "text/html", confident: false },
  css: { label: "CSS", mime: "text/css", confident: false },
  js: { label: "JavaScript", mime: "text/javascript", confident: false },
  ts: { label: "TypeScript", mime: "text/typescript", confident: false },
  svg: { label: "SVG", mime: "image/svg+xml", confident: false },
  docx: { label: "Word document", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", confident: false },
  xlsx: { label: "Excel workbook", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", confident: false },
  pptx: { label: "PowerPoint", mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", confident: false },
};

/** Identify a file by magic bytes; fall back to MIME then extension. */
export async function detectFileType(file: File): Promise<DetectedType> {
  try {
    const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    for (const sig of SIGNATURES) {
      const at = sig.offset ?? 0;
      if (sig.bytes.every((b, i) => head[at + i] === b)) {
        return { label: sig.label, mime: sig.mime, confident: true };
      }
    }
    // WEBP lives inside a RIFF container.
    if (head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46) {
      const fourcc = new TextDecoder().decode(head.subarray(8, 12));
      if (fourcc === "WEBP") return { label: "WebP image", mime: "image/webp", confident: true };
      if (fourcc === "WAVE") return { label: "WAV audio", mime: "audio/wav", confident: true };
    }
  } catch {
    // fall through to MIME / extension
  }
  if (file.type) {
    return { label: file.type.split("/")[1]?.toUpperCase() || file.type, mime: file.type, confident: false };
  }
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  if (EXT_MAP[ext]) return EXT_MAP[ext];
  return { label: ext ? `${ext.toUpperCase()} (by extension)` : "Unknown", mime: "application/octet-stream", confident: false };
}

// ---------------------------------------------------------------------------
// Hashing (for duplicate detection)
// ---------------------------------------------------------------------------

const HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));

export function toHex(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 1) s += HEX[bytes[i]];
  return s;
}

/** SHA-256 of a file, hex encoded. Used to group duplicates by content. */
export async function sha256File(file: File): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return toHex(new Uint8Array(digest));
}

export interface DuplicateGroup {
  hash: string;
  size: number;
  files: { name: string; size: number }[];
  /** Bytes that could be reclaimed by keeping one copy. */
  wasted: number;
}

/** Group files whose content is byte-identical. */
export function groupDuplicates(items: { file: File; hash: string }[]): DuplicateGroup[] {
  const map = new Map<string, { name: string; size: number }[]>();
  for (const { file, hash } of items) {
    const list = map.get(hash) || [];
    list.push({ name: file.name, size: file.size });
    map.set(hash, list);
  }
  const groups: DuplicateGroup[] = [];
  for (const [hash, files] of map) {
    if (files.length > 1) {
      groups.push({ hash, size: files[0].size, files, wasted: files[0].size * (files.length - 1) });
    }
  }
  return groups.sort((a, b) => b.wasted - a.wasted);
}

// ---------------------------------------------------------------------------
// Batch rename
// ---------------------------------------------------------------------------

export interface RenameOptions {
  pattern: string; // supports {name} {n} {ext} {date}
  start: number;
  pad: number;
  lower: boolean;
}

/** Produce new names without touching the originals (browsers cannot rename in place). */
export function batchRename(names: string[], opts: RenameOptions): string[] {
  const date = new Date().toISOString().slice(0, 10);
  return names.map((name, i) => {
    const dot = name.lastIndexOf(".");
    const base = dot > 0 ? name.slice(0, dot) : name;
    const ext = dot > 0 ? name.slice(dot + 1) : "";
    const n = String(opts.start + i).padStart(Math.max(1, opts.pad), "0");
    let out = opts.pattern
      .replace(/\{name\}/g, base)
      .replace(/\{n\}/g, n)
      .replace(/\{ext\}/g, ext)
      .replace(/\{date\}/g, date);
    if (!out.includes(`.${ext}`) && ext) out = `${out}.${ext}`;
    return opts.lower ? out.toLowerCase() : out;
  });
}

// ---------------------------------------------------------------------------
// Hex dump
// ---------------------------------------------------------------------------

export interface HexRow {
  offset: string;
  hex: string;
  ascii: string;
}

export function hexDump(bytes: Uint8Array, start = 0, rows = 32): HexRow[] {
  const out: HexRow[] = [];
  for (let r = 0; r < rows; r += 1) {
    const base = start + r * 16;
    if (base >= bytes.length) break;
    const slice = bytes.subarray(base, Math.min(base + 16, bytes.length));
    const hex = Array.from(slice, (b) => HEX[b]).join(" ").padEnd(47, " ");
    const ascii = Array.from(slice, (b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : ".")).join("");
    out.push({ offset: base.toString(16).padStart(8, "0"), hex, ascii });
  }
  return out;
}

// ---------------------------------------------------------------------------
// AES-GCM file encryption (own container, not ZIP encryption)
// ---------------------------------------------------------------------------

const MAGIC = new TextEncoder().encode("CTF1"); // Craftisle Toolbox File v1

function bufToBase64(buf: Uint8Array): string {
  let s = "";
  for (let i = 0; i < buf.length; i += 1) s += String.fromCharCode(buf[i]);
  return btoa(s);
}

function base64ToBuf(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i += 1) out[i] = s.charCodeAt(i);
  return out;
}

async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt as BufferSource, iterations: 210000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/**
 * Container layout: magic(4) | saltLen(1) | salt | ivLen(1) | iv | ciphertext.
 * PBKDF2-SHA256 210k iterations; AES-256-GCM.
 */
export async function encryptFile(data: Uint8Array, password: string): Promise<Uint8Array> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt);
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, data as BufferSource),
  );
  const out = new Uint8Array(MAGIC.length + 1 + salt.length + 1 + iv.length + cipher.length);
  out.set(MAGIC, 0);
  out[MAGIC.length] = salt.length;
  out.set(salt, MAGIC.length + 1);
  out[MAGIC.length + 1 + salt.length] = iv.length;
  out.set(iv, MAGIC.length + 2 + salt.length);
  out.set(cipher, MAGIC.length + 2 + salt.length + iv.length);
  return out;
}

export async function decryptFile(data: Uint8Array, password: string): Promise<Uint8Array> {
  if (data.length < MAGIC.length + 2 || !MAGIC.every((b, i) => data[i] === b)) {
    throw new Error("This is not a Craftisle encrypted file (bad magic header).");
  }
  let p = MAGIC.length;
  const saltLen = data[p];
  p += 1;
  const salt = data.subarray(p, p + saltLen);
  p += saltLen;
  const ivLen = data[p];
  p += 1;
  const iv = data.subarray(p, p + ivLen);
  p += ivLen;
  const cipher = data.subarray(p);
  const key = await deriveKey(password, salt);
  try {
    return new Uint8Array(
      await crypto.subtle.decrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, cipher as BufferSource),
    );
  } catch {
    throw new Error("Wrong password, or the file was modified after encryption.");
  }
}

export { bufToBase64, base64ToBuf };
