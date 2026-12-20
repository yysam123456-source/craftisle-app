import { describe, expect, it } from "vitest";

import {
  asciiFromBitmap,
  applyMatrix,
  blurRect,
  circleMask,
  colorBlindMatrix,
  dHash,
  downsampleGray,
  fillRect,
  findVerticalOverlap,
  hamming,
  perspectiveWarp,
  pixelateRect,
  replaceColor,
  sharpen,
  type Bitmap,
} from "../image-pixel";
import { optimizeSvg, svgToReactComponent, svgToSprite, tokenizeSvg } from "../svg-codec";
import { checkSticker, LINE_RULES, type StickerInfo } from "../sticker-rules";
import { ANIM_LIMITS, buildAnimArgs, outputExtension } from "../anim-ffmpeg";

const ok = <T,>(result: { ok: true; value: T } | { ok: false; issues: { message: string }[] }): T => {
  if (!result.ok) throw new Error(result.issues[0].message);
  return result.value;
};

function makeBitmap(width: number, height: number, paint: (x: number, y: number) => number[]): Bitmap {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const rgb = paint(x, y);
      const i = (y * width + x) * 4;
      data[i] = rgb[0];
      data[i + 1] = rgb[1];
      data[i + 2] = rgb[2];
      data[i + 3] = rgb[3] ?? 255;
    }
  }
  return { width, height, data };
}

describe("image-pixel: sharpen", () => {
  it("amount 0 returns a byte-identical copy", () => {
    const source = makeBitmap(6, 6, (x, y) => [x * 30, y * 30, 90]);
    const out = sharpen(source, 0);
    expect(Array.from(out.data)).toEqual(Array.from(source.data));
    expect(out.data).not.toBe(source.data);
  });

  it("increases contrast on an edge and leaves a flat image alone", () => {
    const flat = makeBitmap(5, 5, () => [120, 120, 120]);
    expect(Array.from(sharpen(flat, 100).data)).toEqual(Array.from(flat.data));

    // Vertical edge: left half dark, right half bright.
    const edge = makeBitmap(8, 4, (x) => (x < 4 ? [60, 60, 60] : [200, 200, 200]));
    const sharpened = sharpen(edge, 100);
    const at = (bmp: Bitmap, x: number, y: number) => bmp.data[(y * bmp.width + x) * 4];
    // The bright side next to the edge gets brighter, the dark side darker.
    expect(at(sharpened, 4, 1)).toBeGreaterThan(at(edge, 4, 1));
    expect(at(sharpened, 3, 1)).toBeLessThan(at(edge, 3, 1));
  });
});

describe("image-pixel: colour blindness matrix", () => {
  it("severity 0 is the identity", () => {
    for (const type of ["protan", "deutan", "tritan"] as const) {
      expect(colorBlindMatrix(type, 0)).toEqual([
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
      ]);
    }
  });

  it("severity 1 returns the published Machado matrix", () => {
    expect(colorBlindMatrix("deutan", 1)).toEqual([
      [0.367322, 0.860646, -0.227968],
      [0.280085, 0.672501, 0.047413],
      [-0.01182, 0.04294, 0.968881],
    ]);
  });

  it("an identity matrix leaves the pixels unchanged", () => {
    const source = makeBitmap(3, 3, (x, y) => [x * 60, y * 60, 100]);
    const out = applyMatrix(source, colorBlindMatrix("protan", 0));
    expect(Array.from(out.data)).toEqual(Array.from(source.data));
  });
});

describe("image-pixel: rectangle tools", () => {
  const grid = () => makeBitmap(6, 6, (x, y) => [x * 40, y * 40, 0, 255]);

  it("fillRect paints only inside the rect", () => {
    const out = fillRect(grid(), { x: 1, y: 1, w: 2, h: 2 }, { r: 255, g: 255, b: 255 });
    const at = (x: number, y: number) => Array.from(out.data.subarray((y * 6 + x) * 4, (y * 6 + x) * 4 + 4));
    expect(at(1, 1)).toEqual([255, 255, 255, 255]);
    expect(at(2, 2)).toEqual([255, 255, 255, 255]);
    expect(at(0, 0)).toEqual([0, 0, 0, 255]);
    expect(at(3, 3)).toEqual([120, 120, 0, 255]);
  });

  it("fillRect with a null colour clears alpha", () => {
    const out = fillRect(grid(), { x: 0, y: 0, w: 1, h: 1 }, null);
    expect(out.data[3]).toBe(0);
  });

  it("pixelateRect flattens a block to one colour", () => {
    const out = pixelateRect(grid(), { x: 0, y: 0, w: 4, h: 4 }, 4);
    const first = out.data[0];
    for (let y = 0; y < 4; y += 1) {
      for (let x = 0; x < 4; x += 1) {
        expect(out.data[(y * 6 + x) * 4]).toBe(first);
      }
    }
  });

  it("blurRect softens without touching pixels outside", () => {
    const out = blurRect(grid(), { x: 0, y: 0, w: 4, h: 4 }, 2);
    expect(Array.from(out.data.subarray((5 * 6 + 5) * 4, (5 * 6 + 5) * 4 + 4))).toEqual([200, 200, 0, 255]);
    // The blurred top-left corner is a mix of its neighbours rather than 0.
    expect(out.data[0]).toBeGreaterThan(0);
  });
});

describe("image-pixel: replaceColor", () => {
  it("replaces only pixels inside the tolerance", () => {
    const source = makeBitmap(3, 1, (x) => (x === 0 ? [200, 0, 0] : x === 1 ? [205, 2, 0] : [10, 200, 10]));
    const out = replaceColor(source, { from: { r: 200, g: 0, b: 0 }, to: { r: 0, g: 0, b: 255 }, tolerance: 10 });
    expect(Array.from(out.data.subarray(0, 3))).toEqual([0, 0, 255]);
    expect(Array.from(out.data.subarray(4, 7))).toEqual([0, 0, 255]);
    expect(Array.from(out.data.subarray(8, 11))).toEqual([10, 200, 10]);
  });

  it("turns matches transparent when to is null", () => {
    const source = makeBitmap(2, 1, () => [5, 5, 5]);
    const out = replaceColor(source, { from: { r: 5, g: 5, b: 5 }, to: null, tolerance: 0 });
    expect(out.data[3]).toBe(0);
  });
});

describe("image-pixel: circleMask", () => {
  it("clears the corners and keeps the centre", () => {
    const source = makeBitmap(10, 10, () => [255, 0, 0, 255]);
    const out = circleMask(source, 5, 5, 4);
    expect(out.data[3]).toBe(0); // (0,0) is outside the radius
    expect(out.data[(5 * 10 + 5) * 4 + 3]).toBe(255); // centre
  });
});

describe("image-pixel: perspectiveWarp", () => {
  it("an unskewed quad reproduces the source", () => {
    const source = makeBitmap(4, 4, (x, y) => [x * 60, y * 60, 0]);
    const out = ok(
      perspectiveWarp(
        source,
        [
          { x: 0, y: 0 },
          { x: 4, y: 0 },
          { x: 4, y: 4 },
          { x: 0, y: 4 },
        ],
        4,
        4
      )
    );
    expect(out.width).toBe(4);
    expect(out.height).toBe(4);
    // bilinear sampling on integer boundaries reproduces the source grid
    for (let i = 0; i < 16; i += 1) {
      expect(Math.abs(out.data[i * 4] - source.data[i * 4])).toBeLessThanOrEqual(1);
    }
  });

  it("a skewed quad fills the output", () => {
    const source = makeBitmap(10, 10, () => [10, 20, 30, 255]);
    const out = ok(
      perspectiveWarp(
        source,
        [
          { x: 1, y: 1 },
          { x: 9, y: 2 },
          { x: 8, y: 9 },
          { x: 2, y: 8 },
        ],
        8,
        8
      )
    );
    // The interior pixel must come from the source, not be left black.
    const centre = (4 * 8 + 4) * 4;
    expect(out.data[centre]).toBe(10);
  });

  it("rejects a bad corner list", () => {
    const source = makeBitmap(4, 4, () => [0, 0, 0, 255]);
    expect(perspectiveWarp(source, [{ x: 0, y: 0 }], 4, 4).ok).toBe(false);
  });
});

describe("image-pixel: hashing", () => {
  it("dHash is stable and identical for identical images", () => {
    const a = makeBitmap(32, 32, (x, y) => [(x * 8) % 256, (y * 8) % 256, 40]);
    const b = makeBitmap(32, 32, (x, y) => [(x * 8) % 256, (y * 8) % 256, 40]);
    const hashA = dHash(a);
    expect(hashA).toHaveLength(16);
    expect(dHash(b)).toBe(hashA);
    expect(hamming(hashA, hashA)).toBe(0);
  });

  it("dHash differs between a gradient and its mirror", () => {
    const horizontal = makeBitmap(32, 32, (x) => [x * 8, x * 8, x * 8]);
    const mirrored = makeBitmap(32, 32, (x) => [255 - x * 8, 255 - x * 8, 255 - x * 8]);
    expect(hamming(dHash(horizontal), dHash(mirrored))).toBeGreaterThan(8);
  });

  it("hamming counts differing bits", () => {
    expect(hamming("0000000000000000", "0000000000000000")).toBe(0);
    expect(hamming("0", "f")).toBe(4);
    expect(hamming("0", "ff")).toBe(Number.POSITIVE_INFINITY);
  });

  it("downsampleGray averages an area", () => {
    const source = makeBitmap(4, 4, () => [255, 255, 255]);
    const gray = downsampleGray(source, 2, 2);
    expect(Array.from(gray)).toEqual([255, 255, 255, 255]);
  });
});

describe("image-pixel: vertical overlap", () => {
  it("finds the repeated rows between two screenshots", () => {
    const paintTop = (x: number, y: number) => [(y * 2) % 256, (x * 10) % 256, y % 256];
    const top = makeBitmap(8, 100, paintTop);
    // bottom repeats the LAST 20 rows of top, then adds 30 fresh rows.
    const bottom = makeBitmap(8, 50, (x, y) =>
      y < 20 ? paintTop(x, 80 + y) : [x * 3, y * 4, 7]
    );
    const overlap = ok(findVerticalOverlap(top, bottom, 40));
    expect(overlap).toBe(20);
  });

  it("returns 0 when nothing matches, and refuses mismatched widths", () => {
    const top = makeBitmap(8, 40, (x, y) => [x * 7, y * 5, 3]);
    const bottom = makeBitmap(8, 40, (x, y) => [200 - x, 100 - y, 90]);
    expect(ok(findVerticalOverlap(top, bottom, 20))).toBe(0);

    const narrow = makeBitmap(4, 10, () => [0, 0, 0]);
    expect(findVerticalOverlap(top, narrow, 10).ok).toBe(false);
  });
});

describe("image-pixel: asciiFromBitmap", () => {
  it("produces the requested width and an aspect-corrected height", () => {
    const source = makeBitmap(100, 100, () => [0, 0, 0]);
    const ascii = asciiFromBitmap(source, { width: 40 });
    const lines = ascii.split("\n");
    expect(lines).toHaveLength(20); // 40 * 1 * 0.5
    expect(lines[0].length).toBe(40);
  });

  it("maps black to the start of the ramp and white to the end", () => {
    const black = asciiFromBitmap(makeBitmap(20, 20, () => [0, 0, 0]), { width: 10, ramp: "10" });
    const white = asciiFromBitmap(makeBitmap(20, 20, () => [255, 255, 255]), { width: 10, ramp: "10" });
    // The ramp starts with a space, and the line width is kept exactly, so a
    // fully black image is a block of spaces.
    expect(black.trim()).toBe("");
    expect(black.split("\n")[0].length).toBe(10);
    expect(white.trim().replace(/\s/g, "").charAt(0)).toBe("@");
  });

  it("invert flips the ramp", () => {
    const flat = makeBitmap(20, 20, () => [255, 255, 255]);
    const normal = asciiFromBitmap(flat, { width: 10, ramp: "10" });
    const inverted = asciiFromBitmap(flat, { width: 10, ramp: "10", invert: true });
    expect(inverted.trim()).not.toBe(normal.trim());
  });
});

describe("svg-codec: tokenizer", () => {
  it("reads tags, attributes, text and comments", () => {
    const tokens = tokenizeSvg('<!-- hi --><svg width="10" height=\'20\'><title>T</title></svg>');
    expect(tokens[0].type).toBe("comment");
    expect(tokens[1]).toMatchObject({ type: "open", name: "svg" });
    const open = tokens[1] as Extract<(typeof tokens)[number], { type: "open" }>;
    expect(open.attrs).toEqual([
      { name: "width", value: "10", quote: '"' },
      { name: "height", value: "20", quote: "'" },
    ]);
    expect(tokens[2]).toMatchObject({ type: "open", name: "title" });
    expect(tokens[3]).toMatchObject({ type: "text", value: "T" });
  });

  it("throws a position on an unterminated tag", () => {
    expect(() => tokenizeSvg('<svg width="10"')).toThrow(/Unterminated/);
  });
});

describe("svg-codec: optimizeSvg", () => {
  const source = `<?xml version="1.0"?>
<!-- a comment -->
<svg xmlns="http://www.w3.org/2000/svg" width="100.00000" height="50.50000" viewBox="0 0 100 50">
  <metadata>junk</metadata>
  <title>Keep me</title>
  <rect x="1.23456" y="2.00000" width="10" height="10" fill="" />
</svg>`;

  it("removes the declaration, comment, metadata and empty attributes", () => {
    const result = ok(
      optimizeSvg(source, {
        removeComments: true,
        removeXmlDecl: true,
        removeMetadata: true,
        removeEmptyAttrs: true,
        collapseWhitespace: true,
      })
    );
    expect(result.svg).not.toContain("<?xml");
    expect(result.svg).not.toContain("<!--");
    expect(result.svg).not.toContain("<metadata>");
    expect(result.svg).not.toContain('fill=""');
    // <title> is kept for accessibility.
    expect(result.svg).toContain("<title>Keep me</title>");
    expect(result.after).toBeLessThan(result.before);
    expect(result.changes.length).toBeGreaterThan(2);
  });

  it("rounds numeric geometry attributes but never touches path data", () => {
    const result = ok(optimizeSvg(source, { roundDigits: 2 }));
    expect(result.svg).toContain('x="1.23"');
    expect(result.svg).toContain('y="2"');
    expect(result.svg).toContain('height="50.5"');

    const withPath = ok(optimizeSvg('<svg viewBox="0 0 10 10"><path d="M1.23456 2.34567 L3 4"/></svg>', { roundDigits: 1 }));
    expect(withPath.svg).toContain('d="M1.23456 2.34567 L3 4"');
  });

  it("refuses non-SVG input", () => {
    expect(optimizeSvg("just some text").ok).toBe(false);
    expect(optimizeSvg("").ok).toBe(false);
  });

  it("only claims byte-identical output when it really is", () => {
    // The tokenizer normalises " />" to "/>", so a no-option run on this input
    // changes bytes and must not claim otherwise.
    const normalised = ok(optimizeSvg('<svg viewBox="0 0 10 10"><rect /></svg>'));
    expect(normalised.changes.join(" ")).not.toContain("byte-identical");
    expect(normalised.changes.join(" ")).toContain("re-serialised");
    expect(normalised.svg).toBe('<svg viewBox="0 0 10 10"><rect/></svg>');

    // Already canonical input: the run really is byte-for-byte and says so.
    const canonical = ok(optimizeSvg('<svg viewBox="0 0 10 10"><rect/></svg>'));
    expect(canonical.changes.join(" ")).toContain("byte for byte");
    expect(canonical.after).toBe(canonical.before);
  });
});

describe("svg-codec: svgToSprite", () => {
  const icon = (id: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${id} ${id}"><path d="M0 0"/></svg>`;

  it("builds one symbol per file and a matching <use> snippet", () => {
    const result = ok(svgToSprite([{ name: "arrow-left.svg", src: icon("24") }, { name: "home.svg", src: icon("16") }]));
    expect(result.symbols.map((symbol) => symbol.id)).toEqual(["arrow-left", "home"]);
    expect(result.sprite).toContain('<symbol id="arrow-left" viewBox="0 0 24 24">');
    expect(result.symbols[0].useSnippet).toBe('<svg><use href="#arrow-left"></use></svg>');
    expect(result.warnings).toHaveLength(0);
  });

  it("derives a viewBox from width and height when none is given", () => {
    const result = ok(
      svgToSprite([{ name: "box.svg", src: '<svg width="10" height="20"><rect/></svg>' }])
    );
    expect(result.symbols[0].viewBox).toBe("0 0 10 20");
  });

  it("fails when no file has a viewBox", () => {
    const result = svgToSprite([{ name: "bad.svg", src: "<svg><rect/></svg>" }]);
    expect(result.ok).toBe(false);
  });

  it("renames duplicate ids and flags external references", () => {
    const result = ok(
      svgToSprite([
        { name: "icon.svg", src: icon("24") },
        { name: "icon.svg", src: icon("24") },
        { name: "linked.svg", src: '<svg viewBox="0 0 8 8"><image href="https://x.test/a.png"/></svg>' },
      ])
    );
    expect(result.symbols.map((symbol) => symbol.id)).toEqual(["icon", "icon-2", "linked"]);
    expect(result.warnings.some((warning) => warning.includes("already used"))).toBe(true);
    expect(result.warnings.some((warning) => warning.includes("external image"))).toBe(true);
  });
});

describe("svg-codec: svgToReactComponent", () => {
  const source =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="icon" stroke-width="2"><script>alert(1)</script><rect x="1" style="fill:red;stroke-width:2" onclick="bad()"/></svg>';

  it("maps attribute names, drops scripts and events, and emits a typed component", () => {
    const result = ok(svgToReactComponent(source, { name: "MyIcon", typescript: true }));
    expect(result.code).toContain("export default function MyIcon(props: SVGProps<SVGSVGElement>)");
    expect(result.code).toContain("className=\"icon\"");
    expect(result.code).toContain("strokeWidth=\"2\"");
    expect(result.code).toContain("style={{ fill: \"red\", strokeWidth: \"2\" }}");
    expect(result.code).not.toContain("<script");
    expect(result.code).not.toContain("onclick");
    expect(result.code).toContain("{...props}");
    expect(result.warnings.some((warning) => warning.includes("<script>"))).toBe(true);
    expect(result.warnings.some((warning) => warning.includes("onclick"))).toBe(true);
  });

  it("supports plain JS and memo", () => {
    const plain = ok(svgToReactComponent(source, { name: "Icon", typescript: false }));
    expect(plain.code).toContain("export default function Icon(props)");
    expect(plain.code).not.toContain("SVGProps");

    const memoised = ok(svgToReactComponent(source, { name: "Icon", memo: true }));
    expect(memoised.code).toContain('import { memo } from "react";');
    expect(memoised.code).toContain("export default memo(IconBase)");
  });
});

describe("sticker-rules", () => {
  const base: StickerInfo = {
    isApng: true,
    width: 270,
    height: 270,
    frames: 10,
    loops: 2,
    totalMs: 1500,
    hasAlpha: true,
    sizeBytes: 200 * 1024,
    bitDepth: 8,
    interlaced: false,
    colorType: 6,
  };

  it("a valid animated sticker passes every check", () => {
    const report = checkSticker(base, "sticker");
    expect(report.passed).toBe(true);
    expect(report.checks.every((check) => check.ok)).toBe(true);
    expect(report.asOf).toBe(LINE_RULES.asOf);
  });

  it("320x271 fails the exact-side rule", () => {
    const report = checkSticker({ ...base, width: 320, height: 271 }, "sticker");
    expect(report.passed).toBe(false);
    const exact = report.checks.find((check) => check.id === "exact-side");
    expect(exact?.ok).toBe(false);
    expect(exact?.detail).toContain("270");
  });

  it("flags too many frames, too many loops, too long and too heavy", () => {
    const report = checkSticker(
      { ...base, frames: 30, loops: 9, totalMs: 6000, sizeBytes: 2 * 1024 * 1024 },
      "sticker"
    );
    const failed = report.checks.filter((check) => !check.ok).map((check) => check.id);
    expect(failed).toEqual(expect.arrayContaining(["frames", "loops", "duration", "bytes"]));
  });

  it("requires an APNG and checks the fixed sizes for the other modes", () => {
    expect(checkSticker({ ...base, isApng: false }, "sticker").passed).toBe(false);

    const main = checkSticker({ ...base, width: 240, height: 240, frames: 1, loops: 0 }, "main");
    expect(main.passed).toBe(true);

    const tab = checkSticker({ ...base, isApng: false, width: 96, height: 74, frames: 1 }, "chat-tab");
    expect(tab.passed).toBe(true);
  });

  it("main image is an APNG (the comment and the code agree)", () => {
    // The rule table documents main as APNG, so a still PNG must fail it.
    expect(LINE_RULES.modes.main.format).toBe("APNG");
    const stillPng = checkSticker({ ...base, isApng: false, width: 240, height: 240, frames: 1 }, "main");
    expect(stillPng.passed).toBe(false);
    expect(stillPng.checks.find((check) => check.id === "format")?.ok).toBe(false);

    // ...and the chat tab is the only mode that wants a still PNG.
    expect(LINE_RULES.modes["chat-tab"].format).toBe("PNG");
  });
});

describe("anim-ffmpeg: argument builder", () => {
  it("APNG to WebP uses libwebp_anim with an explicit loop", () => {
    const { args, outName } = buildAnimArgs({ from: "apng", to: "webp", loop: 0 });
    expect(args).toEqual([
      "-i",
      "in0.apng",
      "-c:v",
      "libwebp_anim",
      "-loop",
      "0",
      "-q:v",
      "80",
      "-pix_fmt",
      "yuva420p",
    ]);
    expect(outName).toBe("out.webp");
  });

  it("WebP to APNG uses the apng encoder and -plays", () => {
    const { args, outName } = buildAnimArgs({ from: "webp", to: "apng", loop: 2 });
    expect(args).toEqual(["-i", "in0.webp", "-c:v", "apng", "-plays", "2", "-pix_fmt", "rgba"]);
    expect(outName).toBe("out.apng");
  });

  it("anything to GIF goes through palettegen and paletteuse", () => {
    const { args, outName } = buildAnimArgs({ from: "apng", to: "gif" });
    const filterIndex = args.indexOf("-vf");
    expect(filterIndex).toBeGreaterThan(0);
    expect(args[filterIndex + 1]).toContain("palettegen");
    expect(args[filterIndex + 1]).toContain("paletteuse");
    expect(outName).toBe("out.gif");
  });

  it("a frame sequence is read through the image2 pattern at the chosen fps", () => {
    const { args } = buildAnimArgs({ from: "frames", to: "webp", fps: 12 });
    expect(args.slice(0, 4)).toEqual(["-framerate", "12", "-i", "fr%04d.png"]);
  });

  it("exposes the documented limits and extensions", () => {
    expect(ANIM_LIMITS.maxFrames).toBe(120);
    expect(ANIM_LIMITS.maxBytes).toBe(30 * 1024 * 1024);
    expect(outputExtension("webp")).toBe("webp");
    expect(outputExtension("apng")).toBe("apng");
  });
});
