import { describe, expect, it } from "vitest";

import {
  boxPlotSvg,
  coordinatePlaneSvg,
  escapeXml,
  formatTick,
  geometrySvg,
  histogramSvg,
  multiplicationChartSvg,
  niceStep,
  numberLineSvg,
  placeholderSvg,
  svgDoc,
  unitCircleSvg,
  worksheetSvg,
  type WorksheetProblem,
} from "../svg-chart";
import { histogramBins, summarize } from "../math-stats";
import { createRng, hashSeed } from "../rng";

describe("escapeXml", () => {
  it("escapes the five XML metacharacters", () => {
    expect(escapeXml(`<a href="x" & 'y'>`)).toBe("&lt;a href=&quot;x&quot; &amp; &apos;y&apos;&gt;");
  });

  it("neutralises an injected script tag", () => {
    const escaped = escapeXml("<script>alert(1)</script>");
    expect(escaped).not.toContain("<script>");
    expect(escaped).toContain("&lt;script&gt;");
  });
});

describe("svgDoc", () => {
  it("always writes viewBox, xmlns and a title", () => {
    const doc = svgDoc("<rect/>", { width: 100, height: 50, title: "Demo & test" });
    expect(doc.startsWith("<svg xmlns=\"http://www.w3.org/2000/svg\"")).toBe(true);
    expect(doc).toContain('viewBox="0 0 100 50"');
    expect(doc).toContain("<title>Demo &amp; test</title>");
    expect(doc).toContain('aria-label="Demo &amp; test"');
    expect(doc.endsWith("</svg>")).toBe(true);
  });

  it("never embeds an external font or image reference", () => {
    const doc = svgDoc("", { width: 10, height: 10, title: "x" });
    expect(doc).not.toContain("@import");
    expect(doc).not.toContain("https://fonts");
    expect(doc).toContain("system-ui");
    // The only http URL allowed is the SVG namespace declaration itself.
    expect((doc.match(/http/g) ?? []).length).toBe(1);
  });
});

describe("niceStep / formatTick", () => {
  it("snaps to 1, 2 or 5 times a power of ten", () => {
    expect(niceStep(10, 5)).toBe(2);
    expect(niceStep(100, 4)).toBe(50);
    expect(niceStep(1, 2)).toBe(0.5);
  });

  it("formats ticks without float noise", () => {
    expect(formatTick(0.30000000000000004)).toBe("0.3");
    expect(formatTick(0)).toBe("0");
    expect(formatTick(-2.5)).toBe("-2.5");
  });
});

describe("boxPlotSvg", () => {
  const summary = summarize([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 60]);

  it("draws the box, the median and outliers", () => {
    const svg = boxPlotSvg({ summary, title: "Scores" });
    expect(svg).toContain("<rect");
    expect(svg).toContain("<circle");
    expect(svg).toContain("<line");
    expect(svg).toContain("Scores");
    expect(svg).toContain("median");
    // The 60 is far outside the upper fence, so exactly one outlier ring is drawn.
    expect((svg.match(/<circle/g) ?? []).length).toBe(summary.outliers.length);
    expect(summary.outliers).toEqual([60]);
  });

  it("escapes a hostile title", () => {
    const svg = boxPlotSvg({ summary, title: "</title><script>alert(1)</script>" });
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&lt;script&gt;");
  });
});

describe("histogramSvg", () => {
  it("draws one bar per bin and prints the counts", () => {
    const bins = histogramBins([1, 2, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5);
    const svg = histogramSvg({ bins, title: "Spread" });
    // One background rect from svgDoc plus one rect per bar.
    expect((svg.match(/<rect/g) ?? []).length).toBe(bins.bins.length + 1);
    expect(svg).toContain("Spread");
    // Counts are printed above the bars; the fullest bin holds 3 values.
    const counts = [...svg.matchAll(/text-anchor="middle" font-weight="normal" fill="#111827">(\d+)</g)].map(
      (match) => Number(match[1])
    );
    expect(counts.reduce((sum, value) => sum + value, 0)).toBe(11);
  });
});

describe("numberLineSvg", () => {
  it("draws a tick per step and marks labelled points", () => {
    const svg = numberLineSvg({ min: -2, max: 2, step: 1, points: [1.5], labels: ["P"] });
    expect((svg.match(/<text/g) ?? []).length).toBeGreaterThanOrEqual(5);
    expect(svg).toContain(">P<");
    expect(svg).toContain("<circle");
  });

  it("escapes point labels", () => {
    const svg = numberLineSvg({ min: 0, max: 2, step: 1, points: [1], labels: ["<&>"] });
    expect(svg).not.toContain("<&>");
    expect(svg).toContain("&lt;&amp;&gt;");
  });
});

describe("coordinatePlaneSvg", () => {
  it("draws grid lines, axes and plotted points", () => {
    const svg = coordinatePlaneSvg({
      minX: -4,
      maxX: 4,
      minY: -4,
      maxY: 4,
      step: 1,
      points: [{ x: 2, y: 3, label: "A" }],
    });
    expect(svg).toContain("<circle");
    expect(svg).toContain(">A<");
    expect((svg.match(/<line/g) ?? []).length).toBeGreaterThan(8);
    expect(svg).toContain("viewBox=\"0 0 640 640\"");
  });

  it("skips points outside the range", () => {
    const svg = coordinatePlaneSvg({ minX: -1, maxX: 1, minY: -1, maxY: 1, step: 1, points: [{ x: 99, y: 0 }] });
    expect(svg).not.toContain("<circle");
  });
});

describe("multiplicationChartSvg", () => {
  it("writes every product when blank is off", () => {
    const svg = multiplicationChartSvg({ max: 5 });
    expect(svg).toContain(">25<");
    expect(svg).toContain(">12<");
    // 5x5 grid plus header row and column = 36 cells, plus the background rect.
    expect((svg.match(/<rect/g) ?? []).length).toBe(37);
  });

  it("hides the products in blank mode but keeps the headers", () => {
    const svg = multiplicationChartSvg({ max: 5, blank: true });
    expect(svg).not.toContain(">25<");
    expect(svg).toContain(">5<");
  });

  it("clamps the maximum to 20", () => {
    const svg = multiplicationChartSvg({ max: 99 });
    expect(svg).toContain("1 to 20");
  });
});

describe("unitCircleSvg", () => {
  it("places the point at the right corner for 90 degrees", () => {
    const svg = unitCircleSvg({ angleDeg: 90 });
    // cos 90 = 0, sin 90 = 1 -> the label shows (0.0000, 1.0000)
    expect(svg).toContain("(0.0000, 1.0000)");
    expect(svg).toContain("90°");
  });

  it("handles negative angles and hides values when asked", () => {
    const hidden = unitCircleSvg({ angleDeg: -45, showValues: false });
    expect(hidden).not.toContain("sin ");
    const neg = unitCircleSvg({ angleDeg: -45 });
    expect(neg).toContain("-45°");
  });
});

describe("geometrySvg", () => {
  it("draws segments and labels", () => {
    const svg = geometrySvg({
      points: [
        { x: 0, y: 0, label: "A" },
        { x: 3, y: 0, label: "B" },
        { x: 0, y: 4, label: "C" },
      ],
      segments: [
        [0, 1],
        [1, 2],
        [2, 0],
      ],
    });
    expect((svg.match(/<line/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(svg).toContain(">A<");
    expect(svg).toContain(">B<");
  });

  it("draws an optional circle around a point", () => {
    const svg = geometrySvg({
      points: [{ x: 0, y: 0, label: "O" }],
      segments: [],
      circles: [{ index: 0, r: 2 }],
    });
    expect(svg).toContain("stroke-dasharray");
    // One circle for the outline plus one dot for the point itself.
    expect((svg.match(/<circle/g) ?? []).length).toBe(2);
  });
});

describe("worksheetSvg", () => {
  it("is byte-identical when the problems are the same", () => {
    const problems = [
      { prompt: "3 + 4 =", answer: "7" },
      { prompt: "9 - 2 =", answer: "7" },
    ];
    expect(worksheetSvg({ title: "Maths", problems, columns: 2, showAnswers: false })).toBe(
      worksheetSvg({ title: "Maths", problems, columns: 2, showAnswers: false })
    );
  });

  it("adds an answer key only when asked", () => {
    const problems = [{ prompt: "2 x 3 =", answer: "6" }];
    const withoutKey = worksheetSvg({ title: "Maths", problems, columns: 1, showAnswers: false });
    const withKey = worksheetSvg({ title: "Maths", problems, columns: 1, showAnswers: true });
    expect(withoutKey).not.toContain("Answer key");
    expect(withKey).toContain("Answer key");
    expect(withKey.length).toBeGreaterThan(withoutKey.length);
  });

  it("the same seed produces the same questions", () => {
    const build = () => {
      const rng = createRng(hashSeed("sheet-1"));
      const problems: WorksheetProblem[] = [];
      for (let i = 0; i < 6; i += 1) {
        const a = 1 + Math.floor(rng() * 9);
        const b = 1 + Math.floor(rng() * 9);
        problems.push({ prompt: `${a} + ${b} =`, answer: String(a + b) });
      }
      return problems;
    };
    expect(build()).toEqual(build());
    const other = createRng(hashSeed("sheet-2"));
    expect(other()).not.toBe(createRng(hashSeed("sheet-1"))());
  });
});

describe("placeholderSvg", () => {
  it("returns a valid document carrying the message", () => {
    const svg = placeholderSvg("Add numbers to continue");
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain("Add numbers to continue");
    expect(svg).toContain("viewBox");
  });
});
