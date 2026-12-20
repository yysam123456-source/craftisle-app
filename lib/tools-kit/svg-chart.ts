/**
 * SVG chart generators — pure string builders, no DOM, no CSS file, no external
 * font or image reference. That is what makes the output printable, downloadable
 * as a standalone `.svg`, and testable in a node environment.
 *
 * Rules followed everywhere in this file:
 *  - every user-supplied string goes through `escapeXml` before interpolation
 *  - the root element always carries `viewBox` so it scales to 375px wide
 *  - `font-family` is a system stack; we never embed or link a webfont
 *  - colours are inline attributes, so a downloaded file renders on its own
 */

const FONT_STACK = "system-ui, -apple-system, Segoe UI, sans-serif";

/** Escape the five XML metacharacters. */
export function escapeXml(value: string): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export interface SvgDocOptions {
  width: number;
  height: number;
  /** Accessible name; also written into <title>. */
  title: string;
}

/** Wrap body markup in a complete, self-contained `<svg>` document. */
export function svgDoc(body: string, options: SvgDocOptions): string {
  const { width, height, title } = options;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" ` +
    `role="img" aria-label="${escapeXml(title)}" font-family="${FONT_STACK}" shape-rendering="geometricPrecision">` +
    `<title>${escapeXml(title)}</title>` +
    `<rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff"/>` +
    body +
    `</svg>`
  );
}

/**
 * A valid, empty sheet used while the inputs are incomplete. The shells need an
 * `<svg>` string at all times, and an empty container would read as a bug.
 */
export function placeholderSvg(message: string): string {
  const body =
    textNode(360, 96, message, { size: 14, fill: "#6b7280" }) +
    `<rect x="24" y="24" width="672" height="152" fill="none" stroke="#d1d5db" stroke-width="1" stroke-dasharray="6 6"/>`;
  return svgDoc(body, { width: 720, height: 200, title: message });
}

/** Round to two decimals — keeps SVG coordinates short and stable. */
function n2(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return String(Math.round(value * 100) / 100);
}

/** "Nice" tick step (1, 2 or 5 x 10^k) for a given range. */
export function niceStep(range: number, targetTicks: number): number {
  if (!Number.isFinite(range) || range <= 0) return 1;
  const rough = range / Math.max(1, targetTicks);
  const magnitude = Math.pow(10, Math.floor(Math.log10(rough)));
  const normalized = rough / magnitude;
  let step: number;
  if (normalized <= 1) step = 1;
  else if (normalized <= 2) step = 2;
  else if (normalized <= 5) step = 5;
  else step = 10;
  return step * magnitude;
}

/** Compact tick label without floating point noise. */
export function formatTick(value: number): string {
  if (!Number.isFinite(value)) return "";
  if (value === 0) return "0";
  const rounded = Number(value.toPrecision(12));
  return String(rounded);
}

interface TextOptions {
  size?: number;
  anchor?: "start" | "middle" | "end";
  weight?: "normal" | "bold";
  fill?: string;
}

function textNode(x: number, y: number, content: string, options: TextOptions = {}): string {
  const { size = 12, anchor = "middle", weight = "normal", fill = "#111827" } = options;
  return (
    `<text x="${n2(x)}" y="${n2(y)}" font-size="${size}" text-anchor="${anchor}" ` +
    `font-weight="${weight}" fill="${fill}">${escapeXml(content)}</text>`
  );
}

// ---------------------------------------------------------------------------
// Box plot
// ---------------------------------------------------------------------------

export interface BoxSummaryInput {
  n: number;
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  iqr: number;
  whiskerLow: number;
  whiskerHigh: number;
  outliers: number[];
  lowerFence: number;
  upperFence: number;
}

export function boxPlotSvg(input: { summary: BoxSummaryInput; title?: string }): string {
  const { summary } = input;
  const width = 720;
  const height = 260;
  const padLeft = 56;
  const padRight = 32;
  const plotY = 130;
  const boxHeight = 64;

  const values = [
    summary.min,
    summary.max,
    summary.whiskerLow,
    summary.whiskerHigh,
    ...summary.outliers,
  ].filter((value) => Number.isFinite(value));
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = high - low || 1;
  const x = (value: number) => padLeft + ((value - low) / span) * (width - padLeft - padRight);

  const parts: string[] = [];
  const plotWidth = width - padLeft - padRight;

  // Axis + ticks
  parts.push(
    `<line x1="${padLeft}" y1="${plotY + boxHeight / 2 + 42}" x2="${padLeft + plotWidth}" y2="${
      plotY + boxHeight / 2 + 42
    }" stroke="#111827" stroke-width="1.4"/>`
  );
  const step = niceStep(span, 6);
  const first = Math.ceil(low / step) * step;
  for (let value = first; value <= high + 1e-9; value += step) {
    const px = x(value);
    parts.push(
      `<line x1="${n2(px)}" y1="${plotY + boxHeight / 2 + 42}" x2="${n2(px)}" y2="${
        plotY + boxHeight / 2 + 48
      }" stroke="#111827" stroke-width="1.2"/>`
    );
    parts.push(textNode(px, plotY + boxHeight / 2 + 64, formatTick(value), { size: 11, fill: "#4b5563" }));
  }

  // Whiskers
  parts.push(
    `<line x1="${n2(x(summary.whiskerLow))}" y1="${plotY + boxHeight / 2}" x2="${n2(
      x(summary.q1)
    )}" y2="${plotY + boxHeight / 2}" stroke="#111827" stroke-width="1.6"/>`
  );
  parts.push(
    `<line x1="${n2(x(summary.q3))}" y1="${plotY + boxHeight / 2}" x2="${n2(
      x(summary.whiskerHigh)
    )}" y2="${plotY + boxHeight / 2}" stroke="#111827" stroke-width="1.6"/>`
  );
  // Whisker caps
  parts.push(
    `<line x1="${n2(x(summary.whiskerLow))}" y1="${plotY + boxHeight / 2 - 18}" x2="${n2(
      x(summary.whiskerLow)
    )}" y2="${plotY + boxHeight / 2 + 18}" stroke="#111827" stroke-width="1.6"/>`
  );
  parts.push(
    `<line x1="${n2(x(summary.whiskerHigh))}" y1="${plotY + boxHeight / 2 - 18}" x2="${n2(
      x(summary.whiskerHigh)
    )}" y2="${plotY + boxHeight / 2 + 18}" stroke="#111827" stroke-width="1.6"/>`
  );

  // Box + median
  const boxX = x(summary.q1);
  const boxW = Math.max(1, x(summary.q3) - boxX);
  parts.push(
    `<rect x="${n2(boxX)}" y="${plotY}" width="${n2(boxW)}" height="${boxHeight}" fill="#dbeafe" stroke="#111827" stroke-width="1.6"/>`
  );
  parts.push(
    `<line x1="${n2(x(summary.median))}" y1="${plotY}" x2="${n2(x(summary.median))}" y2="${
      plotY + boxHeight
    }" stroke="#111827" stroke-width="2"/>`
  );

  // Outliers
  for (const outlier of summary.outliers) {
    parts.push(
      `<circle cx="${n2(x(outlier))}" cy="${plotY + boxHeight / 2}" r="5" fill="#ffffff" stroke="#111827" stroke-width="1.4"/>`
    );
  }

  // Labels under the box
  parts.push(textNode(x(summary.q1), plotY - 8, `Q1 ${formatTick(summary.q1)}`, { size: 11, fill: "#374151" }));
  parts.push(textNode(x(summary.q3), plotY - 8, `Q3 ${formatTick(summary.q3)}`, { size: 11, fill: "#374151" }));
  parts.push(
    textNode(x(summary.median), plotY + boxHeight + 18, `median ${formatTick(summary.median)}`, {
      size: 11,
      fill: "#374151",
    })
  );

  parts.unshift(
    textNode(
      padLeft,
      padLeft - 16,
      input.title || `Box plot of ${summary.n} value(s), Tukey 1.5 x IQR whiskers`,
      { size: 13, anchor: "start", weight: "bold" }
    )
  );

  return svgDoc(parts.join(""), { width, height, title: input.title || "Box and whisker plot" });
}

// ---------------------------------------------------------------------------
// Histogram
// ---------------------------------------------------------------------------

export interface HistogramInput {
  bins: { lo: number; hi: number; count: number }[];
  min: number;
  max: number;
  n: number;
}

export function histogramSvg(input: { bins: HistogramInput; title?: string }): string {
  const { bins } = input;
  const width = 720;
  const height = 380;
  const padLeft = 56;
  const padRight = 24;
  const padTop = 48;
  const padBottom = 64;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;

  const maxCount = Math.max(1, ...bins.bins.map((bin) => bin.count));
  const parts: string[] = [];

  parts.push(
    textNode(padLeft, padTop - 20, input.title || `Histogram, ${bins.n} value(s) in ${bins.bins.length} bins`, {
      size: 13,
      anchor: "start",
      weight: "bold",
    })
  );

  // Axes
  parts.push(
    `<line x1="${padLeft}" y1="${padTop + plotHeight}" x2="${padLeft + plotWidth}" y2="${
      padTop + plotHeight
    }" stroke="#111827" stroke-width="1.4"/>`
  );
  parts.push(
    `<line x1="${padLeft}" y1="${padTop}" x2="${padLeft}" y2="${padTop + plotHeight}" stroke="#111827" stroke-width="1.4"/>`
  );

  // Y ticks (counts)
  const yStep = Math.max(1, niceStep(maxCount, 5));
  for (let value = 0; value <= maxCount; value += yStep) {
    const y = padTop + plotHeight - (value / maxCount) * plotHeight;
    parts.push(
      `<line x1="${padLeft - 6}" y1="${n2(y)}" x2="${padLeft}" y2="${n2(y)}" stroke="#111827" stroke-width="1.2"/>`
    );
    parts.push(textNode(padLeft - 10, y + 4, formatTick(value), { size: 11, anchor: "end", fill: "#4b5563" }));
  }

  // Bars
  const barWidth = plotWidth / Math.max(1, bins.bins.length);
  bins.bins.forEach((bin, index) => {
    const barHeight = (bin.count / maxCount) * plotHeight;
    const x = padLeft + index * barWidth;
    const y = padTop + plotHeight - barHeight;
    parts.push(
      `<rect x="${n2(x + 1)}" y="${n2(y)}" width="${n2(Math.max(1, barWidth - 2))}" height="${n2(
        barHeight
      )}" fill="#bfdbfe" stroke="#111827" stroke-width="1.2"/>`
    );
    if (bin.count > 0) {
      parts.push(textNode(x + barWidth / 2, y - 5, String(bin.count), { size: 11, fill: "#111827" }));
    }
    // Labels on every other boundary to avoid collisions.
    if (index % Math.ceil(bins.bins.length / 8) === 0) {
      parts.push(
        textNode(x, padTop + plotHeight + 18, formatTick(bin.lo), { size: 11, fill: "#4b5563" })
      );
    }
  });
  const last = bins.bins[bins.bins.length - 1];
  if (last) {
    parts.push(
      textNode(padLeft + plotWidth, padTop + plotHeight + 18, formatTick(last.hi), {
        size: 11,
        fill: "#4b5563",
      })
    );
  }

  return svgDoc(parts.join(""), { width, height, title: input.title || "Histogram" });
}

// ---------------------------------------------------------------------------
// Number line
// ---------------------------------------------------------------------------

export interface NumberLineInput {
  min: number;
  max: number;
  step: number;
  points?: number[];
  labels?: string[];
  title?: string;
}

export function numberLineSvg(input: NumberLineInput): string {
  const { min, max, step } = input;
  const width = 720;
  const height = 190;
  const padLeft = 40;
  const padRight = 40;
  const axisY = 110;
  const plotWidth = width - padLeft - padRight;
  const span = max - min || 1;
  const x = (value: number) => padLeft + ((value - min) / span) * plotWidth;

  const parts: string[] = [];
  parts.push(
    textNode(padLeft, 36, input.title || `Number line from ${formatTick(min)} to ${formatTick(max)}`, {
      size: 13,
      anchor: "start",
      weight: "bold",
    })
  );

  // Arrowed axis
  parts.push(
    `<line x1="${padLeft - 16}" y1="${axisY}" x2="${padLeft + plotWidth + 20}" y2="${axisY}" stroke="#111827" stroke-width="1.6"/>`
  );
  parts.push(
    `<path d="M ${padLeft + plotWidth + 20} ${axisY} l -10 -6 l 0 12 z" fill="#111827"/>`
  );

  const ticks = Math.floor((max - min) / step + 1e-9);
  for (let i = 0; i <= ticks; i += 1) {
    const value = min + i * step;
    const px = x(value);
    const major = Math.abs(value) < 1e-9;
    parts.push(
      `<line x1="${n2(px)}" y1="${axisY - (major ? 10 : 6)}" x2="${n2(px)}" y2="${axisY + (
        major ? 10 : 6
      )}" stroke="#111827" stroke-width="${major ? 1.6 : 1.1}"/>`
    );
    parts.push(textNode(px, axisY + 26, formatTick(value), { size: 11, fill: "#374151" }));
  }

  // Points
  (input.points ?? []).forEach((point, index) => {
    if (!Number.isFinite(point) || point < min || point > max) return;
    const px = x(point);
    parts.push(`<circle cx="${n2(px)}" cy="${axisY}" r="6" fill="#111827"/>`);
    const label = input.labels?.[index];
    if (label) {
      parts.push(
        textNode(px, axisY - 18, label, { size: 11, weight: "bold", anchor: "middle" })
      );
    }
  });

  return svgDoc(parts.join(""), { width, height, title: input.title || "Number line" });
}

// ---------------------------------------------------------------------------
// Coordinate plane
// ---------------------------------------------------------------------------

export interface CoordinatePlaneInput {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  step: number;
  grid?: boolean;
  points?: { x: number; y: number; label?: string }[];
  title?: string;
}

export function coordinatePlaneSvg(input: CoordinatePlaneInput): string {
  const { minX, maxX, minY, maxY, step } = input;
  const width = 640;
  const height = 640;
  const pad = 44;
  const plotSize = width - pad * 2;
  const spanX = maxX - minX || 1;

  const px = (value: number) => pad + ((value - minX) / spanX) * plotSize;
  const py = (value: number) => height - pad - ((value - minY) / (maxY - minY || 1)) * plotSize;

  const parts: string[] = [];

  if (input.grid !== false) {
    for (let value = minX; value <= maxX + 1e-9; value += step) {
      parts.push(
        `<line x1="${n2(px(value))}" y1="${py(minY)}" x2="${n2(px(value))}" y2="${py(maxY)}" stroke="#e5e7eb" stroke-width="1"/>`
      );
    }
    for (let value = minY; value <= maxY + 1e-9; value += step) {
      parts.push(
        `<line x1="${px(minX)}" y1="${n2(py(value))}" x2="${px(maxX)}" y2="${n2(py(value))}" stroke="#e5e7eb" stroke-width="1"/>`
      );
    }
  }

  // Axes
  if (minX <= 0 && maxX >= 0) {
    parts.push(
      `<line x1="${n2(px(0))}" y1="${py(minY)}" x2="${n2(px(0))}" y2="${py(maxY)}" stroke="#111827" stroke-width="1.6"/>`
    );
  }
  if (minY <= 0 && maxY >= 0) {
    parts.push(
      `<line x1="${px(minX)}" y1="${n2(py(0))}" x2="${px(maxX)}" y2="${n2(py(0))}" stroke="#111827" stroke-width="1.6"/>`
    );
  }

  // Ticks
  for (let value = minX; value <= maxX + 1e-9; value += step) {
    if (Math.abs(value) < 1e-9) continue;
    parts.push(textNode(px(value), py(0) + 16, formatTick(value), { size: 10, fill: "#4b5563" }));
  }
  for (let value = minY; value <= maxY + 1e-9; value += step) {
    if (Math.abs(value) < 1e-9) continue;
    parts.push(textNode(px(0) - 10, py(value) + 4, formatTick(value), { size: 10, anchor: "end", fill: "#4b5563" }));
  }

  // Points
  for (const point of input.points ?? []) {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
    if (point.x < minX || point.x > maxX || point.y < minY || point.y > maxY) continue;
    parts.push(`<circle cx="${n2(px(point.x))}" cy="${n2(py(point.y))}" r="5" fill="#1d4ed8"/>`);
    if (point.label) {
      parts.push(
        textNode(px(point.x) + 8, py(point.y) - 8, point.label, { size: 11, anchor: "start", fill: "#1d4ed8" })
      );
    }
  }

  parts.unshift(
    textNode(pad, 26, input.title || `Coordinate plane, x ${formatTick(minX)} to ${formatTick(maxX)}`, {
      size: 13,
      anchor: "start",
      weight: "bold",
    })
  );

  return svgDoc(parts.join(""), { width, height, title: input.title || "Coordinate plane" });
}

// ---------------------------------------------------------------------------
// Multiplication chart
// ---------------------------------------------------------------------------

export function multiplicationChartSvg(input: { max: number; blank?: boolean; title?: string }): string {
  const max = Math.max(2, Math.min(20, Math.trunc(input.max)));
  const cell = 34;
  const pad = 44;
  const size = pad * 2 + cell * (max + 1);
  const parts: string[] = [];

  parts.push(
    textNode(pad, 26, input.title || `Multiplication chart 1 to ${max}`, {
      size: 13,
      anchor: "start",
      weight: "bold",
    })
  );

  for (let row = 0; row <= max; row += 1) {
    for (let col = 0; col <= max; col += 1) {
      const x = pad + col * cell;
      const y = pad + row * cell;
      const isHeader = row === 0 || col === 0;
      parts.push(
        `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${
          isHeader ? "#e5e7eb" : "#ffffff"
        }" stroke="#9ca3af" stroke-width="1"/>`
      );
      const value = row === 0 && col === 0 ? "×" : row === 0 ? String(col) : col === 0 ? String(row) : String(row * col);
      if (isHeader) {
        parts.push(textNode(x + cell / 2, y + cell / 2 + 4, value, { size: 12, weight: "bold", fill: "#111827" }));
      } else if (!input.blank) {
        parts.push(textNode(x + cell / 2, y + cell / 2 + 4, value, { size: 11, fill: "#111827" }));
      }
    }
  }

  return svgDoc(parts.join(""), {
    width: size,
    height: size,
    title: input.title || `Multiplication chart 1 to ${max}`,
  });
}

// ---------------------------------------------------------------------------
// Unit circle
// ---------------------------------------------------------------------------

export function unitCircleSvg(input: { angleDeg: number; showValues?: boolean }): string {
  const width = 520;
  const height = 520;
  const centerX = 260;
  const centerY = 280;
  const radius = 180;

  const radians = (input.angleDeg * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);

  const px = centerX + cos * radius;
  const py = centerY - sin * radius;

  const parts: string[] = [];

  // Axes
  parts.push(
    `<line x1="${centerX - radius - 40}" y1="${centerY}" x2="${centerX + radius + 40}" y2="${centerY}" stroke="#111827" stroke-width="1.4"/>`
  );
  parts.push(
    `<line x1="${centerX}" y1="${centerY + radius + 40}" x2="${centerX}" y2="${centerY - radius - 40}" stroke="#111827" stroke-width="1.4"/>`
  );

  // Circle
  parts.push(
    `<circle cx="${centerX}" cy="${centerY}" r="${radius}" fill="none" stroke="#111827" stroke-width="1.6"/>`
  );

  // Quadrant labels
  parts.push(textNode(centerX + radius - 24, centerY - radius + 24, "I", { size: 13, fill: "#9ca3af" }));
  parts.push(textNode(centerX - radius + 24, centerY - radius + 24, "II", { size: 13, fill: "#9ca3af" }));
  parts.push(textNode(centerX - radius + 24, centerY + radius - 16, "III", { size: 13, fill: "#9ca3af" }));
  parts.push(textNode(centerX + radius - 30, centerY + radius - 16, "IV", { size: 13, fill: "#9ca3af" }));

  // Radius to the point plus projections
  parts.push(`<line x1="${centerX}" y1="${centerY}" x2="${n2(px)}" y2="${n2(py)}" stroke="#1d4ed8" stroke-width="1.8"/>`);
  parts.push(
    `<line x1="${n2(px)}" y1="${n2(py)}" x2="${n2(px)}" y2="${centerY}" stroke="#9ca3af" stroke-width="1.2" stroke-dasharray="4 4"/>`
  );
  parts.push(
    `<line x1="${n2(px)}" y1="${n2(py)}" x2="${centerX}" y2="${n2(py)}" stroke="#9ca3af" stroke-width="1.2" stroke-dasharray="4 4"/>`
  );
  parts.push(`<circle cx="${n2(px)}" cy="${n2(py)}" r="6" fill="#1d4ed8"/>`);

  // Angle arc
  const arcRadius = 46;
  const arcEndX = centerX + Math.cos(radians) * arcRadius;
  const arcEndY = centerY - Math.sin(radians) * arcRadius;
  const largeArc = Math.abs(input.angleDeg) > 180 ? 1 : 0;
  const sweep = input.angleDeg >= 0 ? 0 : 1;
  parts.push(
    `<path d="M ${centerX + arcRadius} ${centerY} A ${arcRadius} ${arcRadius} 0 ${largeArc} ${sweep} ${n2(
      arcEndX
    )} ${n2(arcEndY)}" fill="none" stroke="#1d4ed8" stroke-width="1.4"/>`
  );

  parts.push(textNode(centerX, 36, `Unit circle at ${formatTick(input.angleDeg)}°`, { size: 13, weight: "bold" }));

  if (input.showValues !== false) {
    parts.push(
      textNode(px + 12, py - 12, `(${cos.toFixed(4)}, ${sin.toFixed(4)})`, {
        size: 12,
        anchor: "start",
        fill: "#1d4ed8",
      })
    );
    parts.push(textNode(centerX - radius - 30, centerY - 12, `sin ${sin.toFixed(4)}`, { size: 11, anchor: "start", fill: "#374151" }));
    parts.push(textNode(centerX + 10, centerY + radius + 30, `cos ${cos.toFixed(4)}`, { size: 11, anchor: "start", fill: "#374151" }));
  }

  return svgDoc(parts.join(""), { width, height, title: `Unit circle at ${formatTick(input.angleDeg)} degrees` });
}

// ---------------------------------------------------------------------------
// Geometry sketch
// ---------------------------------------------------------------------------

export interface GeometryPoint {
  x: number;
  y: number;
  label: string;
}

export function geometrySvg(input: {
  points: GeometryPoint[];
  segments: [number, number][];
  circles?: { index: number; r: number }[];
  title?: string;
}): string {
  const width = 560;
  const height = 460;
  const pad = 56;

  const xs = input.points.map((point) => point.x);
  const ys = input.points.map((point) => point.y);
  const minX = Math.min(...xs, 0);
  const maxX = Math.max(...xs, 1);
  const minY = Math.min(...ys, 0);
  const maxY = Math.max(...ys, 1);
  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;
  const scale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY);

  const px = (value: number) => pad + (value - minX) * scale;
  const py = (value: number) => height - pad - (value - minY) * scale;

  const parts: string[] = [];

  // Light grid
  for (let x = Math.ceil(minX); x <= maxX; x += 1) {
    parts.push(
      `<line x1="${n2(px(x))}" y1="${pad}" x2="${n2(px(x))}" y2="${height - pad}" stroke="#f3f4f6" stroke-width="1"/>`
    );
  }
  for (let y = Math.ceil(minY); y <= maxY; y += 1) {
    parts.push(
      `<line x1="${pad}" y1="${n2(py(y))}" x2="${width - pad}" y2="${n2(py(y))}" stroke="#f3f4f6" stroke-width="1"/>`
    );
  }

  for (const segment of input.segments) {
    const from = input.points[segment[0]];
    const to = input.points[segment[1]];
    if (!from || !to) continue;
    parts.push(
      `<line x1="${n2(px(from.x))}" y1="${n2(py(from.y))}" x2="${n2(px(to.x))}" y2="${n2(py(to.y))}" stroke="#111827" stroke-width="1.6"/>`
    );
  }

  for (const circle of input.circles ?? []) {
    const center = input.points[circle.index];
    if (!center) continue;
    parts.push(
      `<circle cx="${n2(px(center.x))}" cy="${n2(py(center.y))}" r="${n2(circle.r * scale)}" fill="none" stroke="#1d4ed8" stroke-width="1.4" stroke-dasharray="5 4"/>`
    );
  }

  for (const point of input.points) {
    parts.push(`<circle cx="${n2(px(point.x))}" cy="${n2(py(point.y))}" r="4.5" fill="#111827"/>`);
    parts.push(
      textNode(px(point.x) + 9, py(point.y) - 9, point.label, { size: 12, anchor: "start", weight: "bold" })
    );
  }

  parts.unshift(
    textNode(pad, 30, input.title || `${input.points.length} point(s), ${input.segments.length} segment(s)`, {
      size: 13,
      anchor: "start",
      weight: "bold",
    })
  );

  return svgDoc(parts.join(""), { width, height, title: input.title || "Geometry sketch" });
}

// ---------------------------------------------------------------------------
// Worksheet
// ---------------------------------------------------------------------------

export interface WorksheetProblem {
  prompt: string;
  answer: string;
}

export function worksheetSvg(input: {
  title: string;
  problems: WorksheetProblem[];
  columns: number;
  showAnswers: boolean;
}): string {
  const columns = Math.max(1, Math.min(5, Math.trunc(input.columns)));
  const rows = Math.ceil(input.problems.length / columns);
  const rowHeight = 46;
  const width = 760;
  const headerHeight = 96;
  const answerBlock = input.showAnswers ? rows * rowHeight + 64 : 0;
  const height = headerHeight + rows * rowHeight + answerBlock + 40;
  const columnWidth = (width - 64) / columns;

  const parts: string[] = [];
  parts.push(textNode(36, 46, input.title, { size: 18, anchor: "start", weight: "bold" }));
  parts.push(
    `<line x1="36" y1="62" x2="${width - 36}" y2="62" stroke="#111827" stroke-width="1.3"/>`
  );
  parts.push(textNode(36, 84, "Name: ______________________     Date: ____________", { size: 11, anchor: "start", fill: "#374151" }));

  input.problems.forEach((problem, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    const x = 36 + column * columnWidth;
    const y = headerHeight + row * rowHeight;
    parts.push(
      textNode(x, y, `${index + 1}. ${problem.prompt}`, { size: 13, anchor: "start" })
    );
  });

  if (input.showAnswers) {
    const startY = headerHeight + rows * rowHeight + 40;
    parts.push(
      `<line x1="36" y1="${startY - 24}" x2="${width - 36}" y2="${startY - 24}" stroke="#9ca3af" stroke-width="1" stroke-dasharray="6 5"/>`
    );
    parts.push(textNode(36, startY, "Answer key", { size: 13, anchor: "start", weight: "bold", fill: "#b91c1c" }));
    input.problems.forEach((problem, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);
      const x = 36 + column * columnWidth;
      const y = startY + 22 + row * 22;
      parts.push(
        textNode(x, y, `${index + 1}. ${problem.answer}`, { size: 11, anchor: "start", fill: "#b91c1c" })
      );
    });
  }

  return svgDoc(parts.join(""), { width, height, title: input.title });
}
