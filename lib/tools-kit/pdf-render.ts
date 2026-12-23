/**
 * Render arithmetic for rasterising PDF pages: the scale a DPI asks for, and the
 * cap that keeps a large page from allocating a gigabyte of canvas.
 */

/** 72 points per inch, so the render scale is simply dpi/72. */
export function dpiToScale(dpi: number): number {
  return clamp(dpi, 36, 600) / 72;
}

export interface RenderPlan {
  scale: number;
  width: number;
  height: number;
  /** True when the cap reduced the requested scale. */
  capped: boolean;
}

/**
 * A 600 dpi A0 page is 28000 × 40000 pixels — 4.5 GB of canvas, which no browser
 * will allocate. Cap the pixel count and report that the scale was reduced
 * instead of failing with a blank canvas.
 */
export function planRender(
  pageWidth: number,
  pageHeight: number,
  dpi: number,
  maxPixels = 40_000_000,
): RenderPlan {
  const requested = dpiToScale(dpi);
  let scale = requested;
  let width = Math.ceil(pageWidth * scale);
  let height = Math.ceil(pageHeight * scale);
  let capped = false;

  if (width * height > maxPixels) {
    const shrink = Math.sqrt(maxPixels / (width * height));
    scale = Math.max(0.1, scale * shrink);
    // Floor, not ceil: rounding up a dimension puts the product back over the cap.
    height = Math.min(Math.floor(pageHeight * scale), maxPixels);
    width = Math.floor(Math.min(pageWidth * scale, maxPixels / height));
    capped = true;
  }

  return { scale, width, height, capped };
}

/** Name page images so they sort correctly in a file manager (…-p10 after …-p02). */
export function pageImageName(stem: string, page: number, total: number, ext: "png" | "jpg"): string {
  const width = String(total).length;
  return `${stem}-p${String(page).padStart(Math.max(2, width), "0")}.${ext}`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
