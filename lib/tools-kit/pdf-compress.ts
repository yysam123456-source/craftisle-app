/**
 * Compress-PDF arithmetic: presets, and which route a file should take.
 *
 * Kept out of the component so the decision can be unit-tested: "auto" is the
 * only setting most people will use, and it must never rasterise a text PDF —
 * that turns 40 KB of instructions into megabytes of photographs.
 */

export interface CompressPreset {
  id: string;
  label: string;
  dpi: number;
  quality: number;
  hint: string;
}

export const COMPRESS_PRESETS: CompressPreset[] = [
  { id: "screen", label: "Screen — email, web", dpi: 110, quality: 0.55, hint: "Smallest, fine on a phone" },
  { id: "balanced", label: "Balanced — most documents", dpi: 150, quality: 0.7, hint: "Good on screen, readable in print" },
  { id: "print", label: "Print — keep detail", dpi: 200, quality: 0.82, hint: "Largest of the three, still much smaller than a scan" },
];

export function findCompressPreset(id: string): CompressPreset {
  return COMPRESS_PRESETS.find((preset) => preset.id === id) ?? COMPRESS_PRESETS[1];
}

export type CompressMode = "auto" | "raster" | "container";
export type CompressRoute = "raster" | "container";

/**
 * A born-digital page carries hundreds of characters of text; a scan reports a
 * handful (or none, if there is no OCR layer). 200 per page is the line: below
 * it the page is a picture and JPEG is the win, above it the text is cheaper than
 * any image of it.
 */
export const TEXT_PAGE_THRESHOLD = 200;

export function pickCompressRoute(mode: CompressMode, charsPerPage: number): CompressRoute {
  if (mode === "raster" || mode === "container") return mode;
  return charsPerPage >= TEXT_PAGE_THRESHOLD ? "container" : "raster";
}

/** Percentage saved, rounded; negative when the output grew. */
export function savedPercent(before: number, after: number): number {
  if (before <= 0) return 0;
  return Math.round((1 - after / before) * 100);
}
