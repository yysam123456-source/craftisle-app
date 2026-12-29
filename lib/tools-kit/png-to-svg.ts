/**
 * Browser-side raster-to-vector tracing for /tools/png-to-svg.
 *
 * Uses imagetracerjs (Unlicense / public domain, ~47 KB single JS file).
 * No WASM, no SharedArrayBuffer/COOP-COEP requirement, no upload:
 * ImageData is traced into layered SVG <path> elements entirely on the device.
 *
 * Parameter names intentionally match the public tool copy:
 * corner threshold, blur, path precision.
 */
import ImageTracer, { type ImageTracerOptions } from "imagetracerjs";

export interface PngToSvgOptions {
  numberOfColors: number;
  cornerThreshold: number;
  blurRadius: number;
  pathPrecision: number;
}

export const DEFAULT_PNG_TO_SVG_OPTIONS: PngToSvgOptions = {
  numberOfColors: 16,
  cornerThreshold: 2,
  blurRadius: 0,
  pathPrecision: 8,
};

export interface RasterImageData {
  width: number;
  height: number;
  data: Uint8ClampedArray | number[];
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function buildTracerOptions(options: Partial<PngToSvgOptions> = {}): ImageTracerOptions {
  const merged = { ...DEFAULT_PNG_TO_SVG_OPTIONS, ...options };
  const cornerThreshold = clamp(merged.cornerThreshold, 0, 10);
  return {
    // Deterministic palette from the image instead of random sampling.
    colorsampling: 2,
    numberofcolors: clamp(merged.numberOfColors, 2, 64),
    colorquantcycles: 3,
    // Higher corner threshold = more tolerant of imperfect straight lines,
    // and right-angle snapping only when the user asks for it.
    rightangleenhance: cornerThreshold > 0,
    ltres: Number((0.2 + cornerThreshold * 0.2).toFixed(2)),
    qtres: Number((0.1 + cornerThreshold * 0.15).toFixed(2)),
    // Preprocessing blur for noisy JPEG / scans.
    blurradius: clamp(merged.blurRadius, 0, 5),
    blurdelta: 20,
    // Shorter edge-node paths are discarded above this length (= path precision).
    pathomit: clamp(merged.pathPrecision, 1, 30),
    linefilter: false,
    roundcoords: 1,
    layering: 0,
    strokewidth: 1,
    viewbox: true,
    desc: false,
  };
}

/**
 * Trace ImageData into an editable, layered SVG made of real <path> elements.
 * Throws if the tracer fails to emit vector paths or emits an embedded bitmap.
 */
export function traceImageDataToSvg(
  imageData: RasterImageData,
  options: Partial<PngToSvgOptions> = {},
): string {
  if (!imageData || imageData.width < 1 || imageData.height < 1 || !imageData.data?.length) {
    throw new Error("Empty image data");
  }
  const opts = buildTracerOptions(options);
  const raw = ImageTracer.imagedataToSVG(imageData, opts);
  if (!/<svg\b/i.test(raw) || !/<path\b/i.test(raw) || /<image\b/i.test(raw)) {
    throw new Error("Tracer did not produce vector paths");
  }
  // imagetracerjs emits viewBox without width/height when viewbox=true;
  // add intrinsic dimensions so the SVG renders predictably in editors.
  return raw.replace(/^<svg\s/i, `<svg width="${imageData.width}" height="${imageData.height}" `);
}
