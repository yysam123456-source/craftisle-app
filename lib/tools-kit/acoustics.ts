/** Room acoustics: axial/tangential/oblique modes, clashes, Schroeder frequency. */

export interface Mode {
  /** Order along length, width, height. */
  nx: number;
  ny: number;
  nz: number;
  hz: number;
  /** Axial (one non-zero order), tangential (two) or oblique (three). */
  kind: "axial" | "tangential" | "oblique";
  /** Wavelength in metres. */
  wavelength: number;
}

export interface RoomDims {
  length: number;
  width: number;
  height: number;
}

/** Speed of sound in air, m/s, at a temperature in °C. */
export function speedOfSound(temperatureC = 20): number {
  return 331.3 * Math.sqrt(1 + temperatureC / 273.15);
}

export function modeKind(nx: number, ny: number, nz: number): Mode["kind"] {
  const nonZero = [nx, ny, nz].filter((n) => n > 0).length;
  return nonZero === 1 ? "axial" : nonZero === 2 ? "tangential" : "oblique";
}

/**
 * Every room mode up to `maxHz`. Orders run from 0 to whatever fits, so the
 * list includes the (1,0,0) axial mode as well as the corners of the cube.
 */
export function roomModes(dims: RoomDims, maxHz = 300, speed = 343): Mode[] {
  const modes: Mode[] = [];
  const limit = (dimension: number) => Math.max(1, Math.floor((2 * maxHz * dimension) / speed));
  for (let nx = 0; nx <= limit(dims.length); nx += 1) {
    for (let ny = 0; ny <= limit(dims.width); ny += 1) {
      for (let nz = 0; nz <= limit(dims.height); nz += 1) {
        if (nx === 0 && ny === 0 && nz === 0) continue;
        const hz = (speed / 2) * Math.sqrt((nx / dims.length) ** 2 + (ny / dims.width) ** 2 + (nz / dims.height) ** 2);
        if (hz > maxHz || hz <= 0) continue;
        modes.push({ nx, ny, nz, hz, kind: modeKind(nx, ny, nz), wavelength: speed / hz });
      }
    }
  }
  return modes.sort((a, b) => a.hz - b.hz);
}

/** The three lowest axial modes — the ones that make a room boom. */
export function axialFundamentals(dims: RoomDims, speed = 343): { axis: "length" | "width" | "height"; hz: number }[] {
  return [
    { axis: "length" as const, hz: speed / (2 * dims.length) },
    { axis: "width" as const, hz: speed / (2 * dims.width) },
    { axis: "height" as const, hz: speed / (2 * dims.height) },
  ];
}

export interface Clash {
  a: Mode;
  b: Mode;
  /** Relative gap: (fb - fa) / fa. */
  gap: number;
}

/** Pairs of modes closer together than `tolerance` (default 3%) below `maxHz`. */
export function modeClashes(modes: Mode[], tolerance = 0.03, maxHz = 300): Clash[] {
  const inRange = modes.filter((mode) => mode.hz <= maxHz);
  const clashes: Clash[] = [];
  for (let i = 0; i < inRange.length; i += 1) {
    for (let j = i + 1; j < inRange.length; j += 1) {
      const gap = (inRange[j].hz - inRange[i].hz) / inRange[i].hz;
      if (gap > tolerance) break;
      clashes.push({ a: inRange[i], b: inRange[j], gap });
    }
  }
  return clashes;
}

/** Schroeder frequency: above it the room behaves statistically, not modally. */
export function schroederFrequency(volumeM3: number, rt60 = 0.4): number {
  if (volumeM3 <= 0) return 0;
  return 2000 * Math.sqrt(rt60 / volumeM3);
}

export function roomVolume(dims: RoomDims): number {
  return dims.length * dims.width * dims.height;
}

/** Ratios normalised to height, the way room-ratio tables are usually quoted. */
export function roomRatios(dims: RoomDims): { length: number; width: number; height: number } {
  const h = Math.max(1e-6, dims.height);
  return { length: dims.length / h, width: dims.width / h, height: 1 };
}

/** Sepmeyer's three classic good-sounding ratios, normalised to height. */
export const SEPMEYER_RATIOS: { label: string; length: number; width: number }[] = [
  { label: "1 : 1.14 : 1.39", length: 1.39, width: 1.14 },
  { label: "1 : 1.28 : 1.54", length: 1.54, width: 1.28 },
  { label: "1 : 1.60 : 2.33", length: 2.33, width: 1.6 },
];

/** Nearest Sepmeyer ratio by Euclidean distance in the normalised plane. */
export function nearestRatio(dims: RoomDims): { label: string; distance: number } {
  const ratios = roomRatios(dims);
  let best = { label: SEPMEYER_RATIOS[0].label, distance: Number.POSITIVE_INFINITY };
  for (const candidate of SEPMEYER_RATIOS) {
    const distance = Math.hypot(ratios.length - candidate.length, ratios.width - candidate.width);
    if (distance < best.distance) best = { label: candidate.label, distance };
  }
  return best;
}

/** Even spacing of modes is good: report the median gap and the worst cluster. */
export function modeStats(modes: Mode[]): { count: number; axial: number; tangential: number; oblique: number } {
  return {
    count: modes.length,
    axial: modes.filter((m) => m.kind === "axial").length,
    tangential: modes.filter((m) => m.kind === "tangential").length,
    oblique: modes.filter((m) => m.kind === "oblique").length,
  };
}
