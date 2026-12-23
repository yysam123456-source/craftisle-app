import { describe, expect, it } from "vitest";
import {
  describeLayout,
  detectImage,
  hasIsoMarker,
  hasRawSync,
  msfToSectors,
  parseCue,
  rawToIso,
  sectorsToMsf,
} from "../disc-image";

function rawSector(payload: Uint8Array, mode = 1): Uint8Array {
  const sector = new Uint8Array(2352);
  sector[0] = 0x00;
  sector.fill(0xff, 1, 11);
  sector[11] = 0x00;
  // MSF header at 12..14, mode at 15.
  sector[15] = mode;
  sector.set(payload, mode === 2 ? 24 : 16);
  return sector;
}

describe("MSF", () => {
  it("converts cue timestamps to sectors", () => {
    expect(msfToSectors("00:02:00")).toBe(150);
    expect(msfToSectors("01:00:00")).toBe(4500);
    expect(msfToSectors("00:00:74")).toBe(74);
  });

  it("rejects malformed timestamps", () => {
    expect(msfToSectors("00:99:00")).toBeNull();
    expect(msfToSectors("nope")).toBeNull();
  });

  it("round-trips back to a timestamp", () => {
    expect(sectorsToMsf(150)).toBe("00:02:00");
    expect(sectorsToMsf(4500)).toBe("01:00:00");
  });
});

describe("parseCue", () => {
  const cue = [
    'FILE "album.bin" BINARY',
    "  TRACK 01 MODE1/2352",
    "    INDEX 01 00:00:00",
    "  TRACK 02 AUDIO",
    "    INDEX 00 03:12:30",
    "    INDEX 01 03:12:35",
  ].join("\n");

  it("reads the file name and tracks", () => {
    const sheet = parseCue(cue);
    expect(sheet.file).toBe("album.bin");
    expect(sheet.tracks).toHaveLength(2);
    expect(sheet.tracks[1]).toMatchObject({ number: 2, mode: "AUDIO" });
    expect(sheet.tracks[1].index01).toBe(msfToSectors("03:12:35"));
  });

  it("tolerates unquoted file names", () => {
    expect(parseCue("FILE disc.bin BINARY").file).toBe("disc.bin");
  });
});

describe("detectImage", () => {
  it("spots raw MODE1 sectors and the ISO marker", () => {
    const sectors = 20;
    const bytes = new Uint8Array(2352 * sectors);
    for (let i = 0; i < sectors; i += 1) bytes.set(rawSector(new Uint8Array(2048)), i * 2352);
    expect(hasRawSync(bytes)).toBe(true);
    const descriptor = new TextEncoder().encode("CD001");
    bytes.set(descriptor, 16 * 2352 + 16);
    const layout = detectImage(bytes);
    expect(layout.sectorSize).toBe(2352);
    expect(layout.dataOffset).toBe(16);
    expect(layout.hasIso).toBe(true);
    expect(layout.sectors).toBe(sectors);
    expect(describeLayout(layout)).toContain("ISO 9660");
  });

  it("spots MODE2 form 1 sectors", () => {
    const bytes = new Uint8Array(2352 * 4);
    for (let i = 0; i < 4; i += 1) bytes.set(rawSector(new Uint8Array(2048), 2), i * 2352);
    const layout = detectImage(bytes);
    expect(layout.dataOffset).toBe(24);
    expect(layout.hasIso).toBe(false);
  });

  it("falls back to plain ISO", () => {
    const bytes = new Uint8Array(2048 * 40);
    bytes.set(new TextEncoder().encode("CD001"), 16 * 2048);
    const layout = detectImage(bytes);
    expect(layout.sectorSize).toBe(2048);
    expect(layout.hasIso).toBe(true);
    expect(hasIsoMarker(bytes, 0, 2048)).toBe(true);
  });
});

describe("rawToIso", () => {
  it("drops the header and ECC of every sector", () => {
    const bytes = new Uint8Array(2352 * 2);
    const first = new Uint8Array(2048).fill(0xaa);
    const second = new Uint8Array(2048).fill(0xbb);
    bytes.set(rawSector(first), 0);
    bytes.set(rawSector(second), 2352);
    const iso = rawToIso(bytes, detectImage(bytes));
    expect(iso.length).toBe(4096);
    expect(iso[0]).toBe(0xaa);
    expect(iso[2048]).toBe(0xbb);
    expect(iso[4095]).toBe(0xbb);
  });

  it("copies an ISO unchanged", () => {
    const bytes = new Uint8Array([1, 2, 3]);
    const iso = rawToIso(bytes, { sectorSize: 2048, dataOffset: 0, payload: 2048, hasIso: false, sectors: 0 });
    expect([...iso]).toEqual([1, 2, 3]);
  });
});
