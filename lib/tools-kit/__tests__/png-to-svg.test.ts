import { describe, expect, it } from "vitest";

import {
  buildTracerOptions,
  DEFAULT_PNG_TO_SVG_OPTIONS,
  traceImageDataToSvg,
  type RasterImageData,
} from "../png-to-svg";

function makeTwoColorImage(width: number, height: number): RasterImageData {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const inner = x >= 2 && x < width - 2 && y >= 2 && y < height - 2;
      data[i] = inner ? 220 : 255;
      data[i + 1] = inner ? 30 : 255;
      data[i + 2] = inner ? 30 : 255;
      data[i + 3] = 255;
    }
  }
  return { width, height, data };
}

describe("png-to-svg: real vector tracing", () => {
  it("emits layered <path> elements and no embedded <image> bitmap", () => {
    const svg = traceImageDataToSvg(makeTwoColorImage(16, 16));
    expect(svg).toMatch(/^<svg\s/);
    expect(svg).toContain('width="16" height="16"');
    expect(svg).toMatch(/<path\b/);
    expect(svg).not.toMatch(/<image\b/i);
    expect(svg).not.toContain("data:image/");
    expect(svg.endsWith("</svg>")).toBe(true);
  });

  it("maps user controls to tracer options with safe bounds", () => {
    expect(buildTracerOptions()).toMatchObject({
      numberofcolors: DEFAULT_PNG_TO_SVG_OPTIONS.numberOfColors,
      pathomit: DEFAULT_PNG_TO_SVG_OPTIONS.pathPrecision,
      blurradius: DEFAULT_PNG_TO_SVG_OPTIONS.blurRadius,
      viewbox: true,
    });
    expect(buildTracerOptions({ cornerThreshold: 0 }).rightangleenhance).toBe(false);
    expect(buildTracerOptions({ cornerThreshold: 5 }).rightangleenhance).toBe(true);
    expect(buildTracerOptions({ numberOfColors: 999 }).numberofcolors).toBe(64);
    expect(buildTracerOptions({ blurRadius: 999 }).blurradius).toBe(5);
    expect(buildTracerOptions({ pathPrecision: -1 }).pathomit).toBe(1);
  });

  it("rejects empty input instead of silently returning an empty SVG", () => {
    expect(() => traceImageDataToSvg({ width: 0, height: 0, data: [] })).toThrow("Empty image data");
  });
});
