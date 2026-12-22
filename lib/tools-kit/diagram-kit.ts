/**
 * Small SVG primitives shared by the diagram tools (Venn, DOT preview, ER
 * diagram, dependency tree). Every string that reaches the output goes through
 * `escapeXml`, so a user-supplied label can never inject markup.
 */

import { escapeXml, svgDoc } from "./svg-chart";

export { escapeXml, svgDoc };

export const DIAGRAM_FONT = "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif";

/** Round to two decimals so the emitted coordinates stay short and stable. */
export function n2(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return String(Math.round(value * 100) / 100);
}

export type TextOptions = {
  size?: number;
  fill?: string;
  anchor?: "start" | "middle" | "end";
  weight?: number;
  family?: string;
};

export function textNode(x: number, y: number, value: string, options: TextOptions = {}): string {
  const { size = 13, fill = "#111827", anchor = "start", weight = 400, family = DIAGRAM_FONT } = options;
  return (
    `<text x="${n2(x)}" y="${n2(y)}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" ` +
    `font-weight="${weight}" font-family="${escapeXml(family)}">${escapeXml(value)}</text>`
  );
}

/** A rectangle with an optional rounded corner and stroke. */
export function rectNode(
  x: number,
  y: number,
  width: number,
  height: number,
  options: { fill?: string; stroke?: string; radius?: number; dash?: string } = {},
): string {
  const { fill = "none", stroke = "#9ca3af", radius = 0, dash } = options;
  const dashAttr = dash ? ` stroke-dasharray="${dash}"` : "";
  const r = radius > 0 ? ` rx="${radius}" ry="${radius}"` : "";
  return (
    `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(width)}" height="${n2(height)}" fill="${fill}" ` +
    `stroke="${stroke}" stroke-width="1.4"${r}${dashAttr}/>`
  );
}

/** A straight connector, optionally with an arrow head of the given colour. */
export function lineNode(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  options: { stroke?: string; arrow?: boolean; dash?: string; width?: number } = {},
): string {
  const { stroke = "#6b7280", arrow = false, dash, width = 1.4 } = options;
  const dashAttr = dash ? ` stroke-dasharray="${dash}"` : "";
  const head = arrow
    ? ` marker-end="url(#arrow-${stroke.replace("#", "")})"`
    : "";
  return (
    `<line x1="${n2(x1)}" y1="${n2(y1)}" x2="${n2(x2)}" y2="${n2(y2)}" stroke="${stroke}" ` +
    `stroke-width="${width}"${dashAttr}${head}/>`
  );
}

/** Arrow-head marker definitions for one stroke colour. */
export function arrowMarker(color: string): string {
  const id = `arrow-${color.replace("#", "")}`;
  return (
    `<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">` +
    `<path d="M 0 0 L 10 5 L 0 10 z" fill="${color}"/></marker>`
  );
}

/** Rough text width for a 13px sans label; used to size boxes. */
export function textWidth(value: string, size = 13): number {
  return Math.round(value.length * size * 0.58);
}

/** Collect every diagram issue in one list so a tool can report them all. */
export function issuesOf(messages: string[]): { message: string }[] {
  return messages.map((message) => ({ message }));
}
