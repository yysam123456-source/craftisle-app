/**
 * Canvas/DOM glue for the image tools.
 *
 * Everything that needs `document` or `createImageBitmap` lives here so the
 * pixel operators in `image-pixel.ts` stay pure and node-testable.
 *
 * Notes kept in the code because they bit us elsewhere:
 *  - We use `document.createElement("canvas")` rather than OffscreenCanvas
 *    (Safari support is uneven).
 *  - Decoding falls back to `Image` + object URL when `createImageBitmap`
 *    rejects a format, and every object URL is revoked.
 */

import { fail, ok, type ToolOutcome } from "./types";
import type { Bitmap } from "./png-apng";
import { fmtBytes } from "./format";

/** Browsers refuse to allocate canvases beyond roughly this side. */
export const MAX_CANVAS_SIDE = 16000;

/** Scale (w, h) so the longest side is at most `maxSide`. */
export function fitSize(w: number, h: number, maxSide: number): { width: number; height: number } {
  const longest = Math.max(w, h);
  if (longest <= maxSide || longest === 0) return { width: w, height: h };
  const scale = maxSide / longest;
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

/** Create a canvas element with the given size. */
export function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** Paint a bitmap into a fresh canvas. */
export function bitmapToCanvas(bmp: Bitmap): HTMLCanvasElement {
  const canvas = createCanvas(bmp.width, bmp.height);
  const ctx = canvas.getContext("2d");
  if (ctx) ctx.putImageData(new ImageData(bmp.data, bmp.width, bmp.height), 0, 0);
  return canvas;
}

/** Redraw a bitmap at a new size (used to give every APNG frame one canvas size). */
export function resizeBitmap(bmp: Bitmap, width: number, height: number): Bitmap {
  const canvas = createCanvas(Math.max(1, Math.round(width)), Math.max(1, Math.round(height)));
  const ctx = canvas.getContext("2d");
  if (!ctx) return bmp;
  const source = bitmapToCanvas(bmp);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: canvas.width, height: canvas.height, data: new Uint8ClampedArray(image.data) };
}

/** Read a canvas back into a bitmap. */
export function bitmapFromCanvas(canvas: HTMLCanvasElement): ToolOutcome<Bitmap> {
  const ctx = canvas.getContext("2d");
  if (!ctx) return fail("This browser did not provide a 2D canvas context.");
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return ok({ width: canvas.width, height: canvas.height, data: new Uint8ClampedArray(data.data) });
}

/**
 * Decode an image file (or blob) into a bitmap.
 * `maxSide` scales the result down while decoding where the browser allows it.
 */
export async function bitmapFromFile(file: Blob, options: { maxSide?: number } = {}): Promise<ToolOutcome<Bitmap>> {
  if (typeof document === "undefined") return fail("Image decoding needs a browser.");

  const maxSide = options.maxSide ?? MAX_CANVAS_SIDE;

  const draw = (source: CanvasImageSource, width: number, height: number): ToolOutcome<Bitmap> => {
    if (!width || !height) return fail("The image has no dimensions — it may be corrupt.");
    const size = fitSize(width, height, maxSide);
    if (Math.max(size.width, size.height) > MAX_CANVAS_SIDE) {
      return fail(
        `That image is ${width} x ${height}. Canvases beyond ${MAX_CANVAS_SIDE}px on a side are rejected by browsers.`
      );
    }
    const canvas = createCanvas(size.width, size.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) return fail("This browser did not provide a 2D canvas context.");
    ctx.drawImage(source, 0, 0, size.width, size.height);
    const image = ctx.getImageData(0, 0, size.width, size.height);
    return ok({ width: size.width, height: size.height, data: new Uint8ClampedArray(image.data) });
  };

  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      const result = draw(bitmap, bitmap.width, bitmap.height);
      bitmap.close();
      return result;
    } catch {
      // Fall through to the <img> path — some formats decode there but not here.
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () =>
        reject(new Error("The file could not be decoded as an image. HEIC needs a different path."));
      image.src = url;
    });
    return draw(image, image.naturalWidth, image.naturalHeight);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "The file could not be decoded as an image.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Encode a bitmap as JPEG / PNG / WebP. JPEG has no alpha, so it gets a white matte. */
export async function encodeBitmap(
  bmp: Bitmap,
  mime: string,
  quality = 0.92
): Promise<ToolOutcome<Blob>> {
  const canvas = createCanvas(bmp.width, bmp.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) return fail("This browser did not provide a 2D canvas context.");

  if (mime === "image/jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, bmp.width, bmp.height);
  }
  ctx.putImageData(new ImageData(bmp.data, bmp.width, bmp.height), 0, 0);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((result) => resolve(result), mime, quality)
  );
  if (!blob) {
    return fail(
      `This browser could not encode ${mime}. Try PNG, or a different browser.`
    );
  }
  return ok(blob);
}

/** Describe a bitmap for aria labels ("1280 × 720 PNG, 240 KB"). */
export function describeBitmap(bmp: Bitmap, mime?: string, bytes?: number): string {
  const size = `${bmp.width} × ${bmp.height}`;
  const type = mime ? mime.replace("image/", "").toUpperCase() : "";
  const weight = bytes === undefined ? "" : `, ${fmtBytes(bytes)}`;
  return `${size}${type ? ` ${type}` : ""}${weight}`;
}
