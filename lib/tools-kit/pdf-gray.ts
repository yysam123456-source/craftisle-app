/**
 * Grayscale conversion for rasterised pages.
 *
 * The PDF content stream would need to be rewritten to recolour text and vector
 * art, and that means parsing operators and patching every colour space — a
 * renderer's job, not a patcher's. So pages are rendered and converted instead,
 * which is lossless in tone and lossy in text: the copied text is gone, and the
 * page says so.
 */

/**
 * Rec. 709 luma, in place. The eye weights green far heavier than blue, so a
 * flat (r+g+b)/3 turns red text into the same grey as blue text and loses the
 * contrast that a straight average promises.
 */
export function grayscalePixels(rgba: Uint8ClampedArray): void {
  for (let index = 0; index < rgba.length; index += 4) {
    const luma = 0.2126 * rgba[index] + 0.7152 * rgba[index + 1] + 0.0722 * rgba[index + 2];
    const value = luma < 0 ? 0 : luma > 255 ? 255 : luma;
    rgba[index] = value;
    rgba[index + 1] = value;
    rgba[index + 2] = value;
  }
}

/** Binarisation for ink saving: everything above the threshold becomes white. */
export function thresholdPixels(rgba: Uint8ClampedArray, threshold: number): void {
  const cut = Math.max(0, Math.min(255, threshold));
  for (let index = 0; index < rgba.length; index += 4) {
    const luma = 0.2126 * rgba[index] + 0.7152 * rgba[index + 1] + 0.0722 * rgba[index + 2];
    const value = luma >= cut ? 255 : 0;
    rgba[index] = value;
    rgba[index + 1] = value;
    rgba[index + 2] = value;
  }
}

export interface GrayPreset {
  id: string;
  label: string;
  dpi: number;
  quality: number;
  /** Undefined keeps greys; a number binarises at that luma. */
  threshold?: number;
}

export const GRAY_PRESETS: GrayPreset[] = [
  { id: "lean", label: "轻量（120 dpi，小文件）", dpi: 120, quality: 0.6 },
  { id: "read", label: "阅读（150 dpi，屏幕看）", dpi: 150, quality: 0.75 },
  { id: "print", label: "打印（200 dpi，清晰）", dpi: 200, quality: 0.85 },
  { id: "ink", label: "省墨（200 dpi，黑白二值）", dpi: 200, quality: 0.8, threshold: 200 },
];

export function findPreset(id: string): GrayPreset {
  return GRAY_PRESETS.find((preset) => preset.id === id) ?? GRAY_PRESETS[1];
}
