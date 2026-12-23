/**
 * Reverberation time from the Sabine and Eyring formulas.
 *
 * Sabine is the right model for ordinary rooms up to about 0.4 average
 * absorption; above that it over-predicts, and Eyring is the better estimate.
 * Both are here because a treated studio control room sits exactly on that line.
 */

export const OCTAVE_BANDS = [125, 250, 500, 1000, 2000, 4000] as const;
export type BandIndex = 0 | 1 | 2 | 3 | 4 | 5;

export type Material = {
  id: string;
  label: string;
  /** Absorption coefficients at 125, 250, 500, 1k, 2k, 4k Hz. */
  coefficients: [number, number, number, number, number, number];
};

export const MATERIALS: Material[] = [
  { id: "plaster", label: "抹灰墙面 / 硬石膏板", coefficients: [0.02, 0.02, 0.03, 0.03, 0.04, 0.05] },
  { id: "brick", label: "裸砖墙", coefficients: [0.03, 0.03, 0.03, 0.04, 0.05, 0.07] },
  { id: "concrete", label: "混凝土（清水）", coefficients: [0.01, 0.01, 0.02, 0.02, 0.02, 0.03] },
  { id: "glass", label: "玻璃窗（普通）", coefficients: [0.35, 0.25, 0.18, 0.12, 0.07, 0.04] },
  { id: "wood-floor", label: "木地板（架空）", coefficients: [0.15, 0.11, 0.1, 0.07, 0.06, 0.07] },
  { id: "carpet-thin", label: "薄地毯", coefficients: [0.05, 0.1, 0.2, 0.3, 0.35, 0.4] },
  { id: "carpet-thick", label: "厚地毯 + 垫层", coefficients: [0.08, 0.24, 0.57, 0.69, 0.71, 0.73] },
  { id: "curtain", label: "厚布窗帘（打褶）", coefficients: [0.14, 0.35, 0.55, 0.72, 0.7, 0.65] },
  { id: "acoustic-foam", label: "聚氨酯吸音棉 50mm", coefficients: [0.1, 0.25, 0.55, 0.8, 0.9, 0.9] },
  { id: "fiber-panel", label: "玻纤吸音板 50mm", coefficients: [0.2, 0.6, 0.9, 0.95, 0.95, 0.9] },
  { id: "perforated", label: "穿孔板 + 空腔", coefficients: [0.3, 0.55, 0.6, 0.5, 0.4, 0.35] },
  { id: "wood-slat", label: "木格栅扩散面", coefficients: [0.15, 0.2, 0.15, 0.1, 0.1, 0.1] },
  { id: "audience", label: "满座观众（按人计）", coefficients: [0.3, 0.45, 0.6, 0.7, 0.75, 0.75] },
  { id: "carpet-stage", label: "舞台地毯（薄）", coefficients: [0.02, 0.06, 0.14, 0.37, 0.6, 0.65] },
];

export function findMaterial(id: string): Material | undefined {
  return MATERIALS.find((material) => material.id === id);
}

export type Surface = {
  id: string;
  label: string;
  area: number;
  materialId: string;
};

export type Rt60Band = { frequency: number; seconds: number; absorption: number };

export type Rt60Result = {
  volume: number;
  totalSurface: number;
  /** Mean absorption coefficient across all surfaces, per band. */
  meanAbsorption: number[];
  bands: Rt60Band[];
  /** Mean of the 500 Hz and 1 kHz bands, the usual single-number figure. */
  mid: number;
  method: "sabine" | "eyring";
};

const SPEED_OF_SOUND_TERM = 0.161;

export function rt60(surfaces: Surface[], volume: number, method: "sabine" | "eyring" = "sabine"): Rt60Result {
  const totalSurface = surfaces.reduce((sum, surface) => sum + surface.area, 0);
  const bands: Rt60Band[] = [];
  const meanAbsorption: number[] = [];

  for (let band = 0 as BandIndex; band < OCTAVE_BANDS.length; band += 1) {
    let absorption = 0;
    for (const surface of surfaces) {
      const material = findMaterial(surface.materialId);
      const coefficient = material ? material.coefficients[band] : 0.05;
      absorption += surface.area * coefficient;
    }
    const mean = totalSurface > 0 ? absorption / totalSurface : 0;
    meanAbsorption.push(mean);

    let seconds: number;
    if (totalSurface <= 0 || volume <= 0) seconds = 0;
    else if (method === "eyring") {
      const safe = Math.min(0.99, Math.max(0.001, mean));
      seconds = (SPEED_OF_SOUND_TERM * volume) / (-totalSurface * Math.log(1 - safe));
    } else {
      seconds = (SPEED_OF_SOUND_TERM * volume) / Math.max(0.001, absorption);
    }
    bands.push({ frequency: OCTAVE_BANDS[band], seconds, absorption });
  }

  const mid = (bands[2].seconds + bands[3].seconds) / 2;
  return { volume, totalSurface, meanAbsorption, bands, mid, method };
}

/** Absorption that has to be added in a band to reach a target RT60. */
export function absorptionForTarget(volume: number, target: number, method: "sabine" | "eyring" = "sabine"): number {
  if (volume <= 0 || target <= 0) return 0;
  if (method === "eyring") return 0;
  return (SPEED_OF_SOUND_TERM * volume) / target;
}

export const RT60_TARGETS: { id: string; label: string; range: [number, number] }[] = [
  { id: "studio", label: "录音棚 / 控制室", range: [0.2, 0.35] },
  { id: "classroom", label: "教室 / 会议室（语言）", range: [0.4, 0.6] },
  { id: "office", label: "开放办公", range: [0.5, 0.8] },
  { id: "theatre", label: "话剧院 / 礼堂", range: [0.9, 1.2] },
  { id: "hall", label: "音乐厅", range: [1.8, 2.2] },
  { id: "gym", label: "体育馆 / 泳池", range: [2.0, 3.5] },
];

export function verdict(mid: number, target: [number, number]): "ok" | "dry" | "live" {
  if (mid < target[0]) return "dry";
  if (mid > target[1]) return "live";
  return "ok";
}
