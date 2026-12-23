/**
 * SVG sizing for rasterisation.
 *
 * An SVG's intrinsic size lives in width/height, or only in the viewBox, or in
 * neither. Getting this wrong is why "export SVG" buttons produce a 300×150
 * thumbnail or a 20000 px monster, so all three cases are resolved here.
 */

export interface SvgSize {
  width: number;
  height: number;
  /** Where the numbers came from, so the UI can say "assumed square". */
  basis: "width-height" | "viewBox" | "default";
}

const DEFAULT_SIZE = 1024;
const MAX_SIDE = 8192;

export function parseSvgSize(svg: string): SvgSize {
  const open = svg.match(/<svg\b[^>]*>/i);
  if (!open) throw new Error("这个文件里没有 <svg> 标签，可能不是 SVG。");
  const tag = open[0];

  const attr = (name: string) => {
    const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, "i"));
    return match ? match[1].trim() : null;
  };

  const width = length(attr("width"));
  const height = length(attr("height"));
  if (width && height) {
    return { width: clampSide(width), height: clampSide(height), basis: "width-height" };
  }

  const viewBox = attr("viewBox");
  if (viewBox) {
    const parts = viewBox.split(/[\s,]+/).map(Number).filter((value) => !Number.isNaN(value));
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      return { width: clampSide(parts[2]), height: clampSide(parts[3]), basis: "viewBox" };
    }
  }

  return { width: DEFAULT_SIZE, height: DEFAULT_SIZE, basis: "default" };
}

export type RasterBackground = "transparent" | "white";

export interface RasterPlan {
  width: number;
  height: number;
  scale: number;
  /** True when the requested scale hit the pixel cap. */
  capped: boolean;
}

/** Plan a raster at `scale` times intrinsic size, capped by total pixels. */
export function planRaster(size: SvgSize, scale: number, maxPixels = 36_000_000): RasterPlan {
  const safeScale = Math.min(Math.max(scale, 0.1), 16);
  let width = Math.round(size.width * safeScale);
  let height = Math.round(size.height * safeScale);
  let capped = false;
  if (width * height > maxPixels) {
    const shrink = Math.sqrt(maxPixels / (width * height));
    width = Math.max(1, Math.floor(width * shrink));
    height = Math.max(1, Math.floor(height * shrink));
    capped = true;
  }
  return { width, height, scale: safeScale, capped };
}

function length(value: string | null): number | null {
  if (!value) return null;
  const match = value.match(/^([\d.]+)\s*(px|pt|in|cm|mm)?$/i);
  if (!match) return null;
  const number = Number(match[1]);
  if (!Number.isFinite(number) || number <= 0) return null;
  const unit = (match[2] ?? "px").toLowerCase();
  // 96 CSS pixels per inch, which is what a browser canvas assumes.
  const factor = unit === "px" ? 1 : unit === "pt" ? 96 / 72 : unit === "in" ? 96 : unit === "cm" ? 96 / 2.54 : 96 / 25.4;
  return number * factor;
}

function clampSide(value: number): number {
  return Math.min(Math.max(Math.round(value), 1), MAX_SIDE);
}
