/**
 * Disc images: CUE sheets and raw 2352-byte sectors → plain ISO 2048-byte data.
 * This is a byte-level conversion, not a mount: no emulation, no drivers.
 */

export type SectorSize = 2048 | 2352;

export interface CueTrack {
  number: number;
  mode: string;
  /** INDEX 01 in sectors (75 per second). */
  index01: number;
}

export interface CueSheet {
  file: string | null;
  tracks: CueTrack[];
}

/** "00:02:00" → sectors. Minutes, seconds, frames (75 frames per second). */
export function msfToSectors(msf: string): number | null {
  const match = /^(\d{1,3}):(\d{1,2}):(\d{1,2})$/.exec(msf.trim());
  if (!match) return null;
  const [, m, s, f] = match;
  const seconds = Number(m) * 60 + Number(s);
  if (Number(s) > 59 || Number(f) > 74) return null;
  return seconds * 75 + Number(f);
}

export function sectorsToMsf(sectors: number): string {
  const total = Math.max(0, Math.round(sectors));
  const frames = total % 75;
  const seconds = Math.floor(total / 75) % 60;
  const minutes = Math.floor(total / (75 * 60));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(minutes)}:${pad(seconds)}:${pad(frames)}`;
}

export function parseCue(text: string): CueSheet {
  const sheet: CueSheet = { file: null, tracks: [] };
  let current: CueTrack | null = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    const file = /^FILE\s+(?:"([^"]+)"|(\S+))/i.exec(line);
    if (file) {
      sheet.file = (file[1] ?? file[2] ?? "").trim();
      continue;
    }
    const track = /^TRACK\s+(\d{1,2})\s+(\S+)/i.exec(line);
    if (track) {
      current = { number: Number(track[1]), mode: track[2].toUpperCase(), index01: 0 };
      sheet.tracks.push(current);
      continue;
    }
    const index = /^INDEX\s+01\s+(\d{1,3}:\d{1,2}:\d{1,2})/i.exec(line);
    if (index && current) {
      const sectors = msfToSectors(index[1]);
      if (sectors !== null) current.index01 = sectors;
    }
  }
  return sheet;
}

/** 00 FF … 00 sync pattern every 2352 bytes means raw CD sectors. */
export function hasRawSync(bytes: Uint8Array, offset = 0): boolean {
  if (bytes.length < offset + 12) return false;
  if (bytes[offset] !== 0x00) return false;
  for (let i = 1; i <= 10; i += 1) if (bytes[offset + i] !== 0xff) return false;
  return bytes[offset + 11] === 0x00;
}

/** "CD001" at sector 16 marks an ISO 9660 volume descriptor. */
export function hasIsoMarker(bytes: Uint8Array, dataOffset: number, sectorSize: SectorSize): boolean {
  const at = 16 * sectorSize + dataOffset;
  if (bytes.length < at + 5) return false;
  return String.fromCharCode(...bytes.subarray(at, at + 5)) === "CD001";
}

export interface ImageLayout {
  sectorSize: SectorSize;
  /** Bytes to skip inside each sector before user data. */
  dataOffset: number;
  /** User data bytes per sector. */
  payload: number;
  hasIso: boolean;
  sectors: number;
}

/** Work out what kind of dump this is, from the sync pattern and the ISO marker. */
export function detectImage(bytes: Uint8Array): ImageLayout {
  if (hasRawSync(bytes) && (bytes.length < 2352 || hasRawSync(bytes, 2352))) {
    // Byte 15 is the mode: 1 = MODE1 (data at +16), 2 = MODE2 (subheader at +16, data at +24).
    const mode2 = bytes.length > 15 && (bytes[15] & 0x02) !== 0;
    const dataOffset = mode2 ? 24 : 16;
    const layout: ImageLayout = {
      sectorSize: 2352,
      dataOffset,
      payload: 2048,
      hasIso: hasIsoMarker(bytes, dataOffset, 2352),
      sectors: Math.floor(bytes.length / 2352),
    };
    return layout;
  }
  return {
    sectorSize: 2048,
    dataOffset: 0,
    payload: 2048,
    hasIso: hasIsoMarker(bytes, 0, 2048),
    sectors: Math.floor(bytes.length / 2048),
  };
}

/** Strip headers and error correction, keeping only user data. */
export function rawToIso(bytes: Uint8Array, layout: ImageLayout): Uint8Array {
  if (layout.sectorSize === 2048) return bytes.slice();
  const sectors = Math.floor(bytes.length / layout.sectorSize);
  const out = new Uint8Array(sectors * layout.payload);
  for (let i = 0; i < sectors; i += 1) {
    const from = i * layout.sectorSize + layout.dataOffset;
    out.set(bytes.subarray(from, from + layout.payload), i * layout.payload);
  }
  return out;
}

/** Human-readable summary for the UI. */
export function describeLayout(layout: ImageLayout): string {
  const kind =
    layout.sectorSize === 2048
      ? "ISO, 2048-byte sectors"
      : `raw 2352-byte sectors, user data at +${layout.dataOffset}${layout.dataOffset === 24 ? " (MODE2 form 1)" : " (MODE1)"}`;
  return `${kind} · ${layout.sectors.toLocaleString()} sectors · ${layout.hasIso ? "ISO 9660 volume found" : "no ISO 9660 volume marker"}`;
}
