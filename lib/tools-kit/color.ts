/**
 * Colour conversion between HEX, RGB(A), HSL(A), HSV and CMYK, plus a WCAG
 * contrast helper.
 *
 * Notes on accuracy:
 *  - Rounding happens only when a value is formatted for display; all
 *    intermediate maths stays in floating point so HEX → HSL → HEX survives a
 *    round trip.
 *  - The CMYK conversion is the simple device-independent formula, NOT an ICC
 *    colour-managed transform. Print shops use profiles; we say so in the UI.
 */

import { fail, ok, type ResultRow, type ToolOutcome } from "./types";
import { fmt } from "./format";

export interface Rgba {
  r: number; // 0-255
  g: number;
  b: number;
  a: number; // 0-1
}

export interface Hsla {
  h: number; // 0-360
  s: number; // 0-100
  l: number; // 0-100
  a: number;
}

export interface Hsva {
  h: number;
  s: number; // 0-100
  v: number; // 0-100
  a: number;
}

export interface Cmyk {
  c: number; // 0-100
  m: number;
  y: number;
  k: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** `#abc`, `#abcd`, `#aabbcc`, `#aabbccdd` → RGBA. */
export function hexToRgb(input: string): Rgba | null {
  const hex = input.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]+$/.test(hex)) return null;
  if (hex.length === 3 || hex.length === 4) {
    const r = parseInt(hex[0] + hex[0], 16);
    const g = parseInt(hex[1] + hex[1], 16);
    const b = parseInt(hex[2] + hex[2], 16);
    const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1;
    return { r, g, b, a };
  }
  if (hex.length === 6 || hex.length === 8) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
    return { r, g, b, a };
  }
  return null;
}

/** RGBA → `#rrggbb` (drops alpha). */
export function rgbToHex(color: Rgba): string {
  const toHex = (value: number) => clamp(Math.round(value), 0, 255).toString(16).padStart(2, "0");
  return `#${toHex(color.r)}${toHex(color.g)}${toHex(color.b)}`;
}

/** RGBA → `#rrggbbaa`. */
export function rgbToHexAlpha(color: Rgba): string {
  const toHex = (value: number) => clamp(Math.round(value), 0, 255).toString(16).padStart(2, "0");
  return `${rgbToHex(color)}${toHex(color.a * 255)}`;
}

/** RGBA → HSL (h 0-360, s/l 0-100). */
export function rgbToHsl(color: Rgba): Hsla {
  const r = color.r / 255;
  const g = color.g / 255;
  const b = color.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  const delta = max - min;
  if (delta !== 0) {
    s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    if (max === r) h = ((g - b) / delta + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / delta + 2) * 60;
    else h = ((r - g) / delta + 4) * 60;
  }
  return { h, s: s * 100, l: l * 100, a: color.a };
}

/** HSL → RGBA. */
export function hslToRgb(hsl: Hsla): Rgba {
  const h = ((hsl.h % 360) + 360) % 360;
  const s = clamp(hsl.s, 0, 100) / 100;
  const l = clamp(hsl.l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
    a: hsl.a,
  };
}

/** RGBA → HSV (h 0-360, s/v 0-100). */
export function rgbToHsv(color: Rgba): Hsva {
  const r = color.r / 255;
  const g = color.g / 255;
  const b = color.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  if (delta !== 0) {
    if (max === r) h = ((g - b) / delta + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / delta + 2) * 60;
    else h = ((r - g) / delta + 4) * 60;
  }
  return { h, s: max === 0 ? 0 : (delta / max) * 100, v: max * 100, a: color.a };
}

/** HSV → RGBA. */
export function hsvToRgb(hsv: Hsva): Rgba {
  const h = ((hsv.h % 360) + 360) % 360;
  const s = clamp(hsv.s, 0, 100) / 100;
  const v = clamp(hsv.v, 0, 100) / 100;
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
    a: hsv.a,
  };
}

/** RGBA → CMYK percentages (simple formula, not ICC-managed). */
export function rgbToCmyk(color: Rgba): Cmyk {
  const r = color.r / 255;
  const g = color.g / 255;
  const b = color.b / 255;
  const k = 1 - Math.max(r, g, b);
  if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 };
  const c = (1 - r - k) / (1 - k);
  const m = (1 - g - k) / (1 - k);
  const y = (1 - b - k) / (1 - k);
  return { c: c * 100, m: m * 100, y: y * 100, k: k * 100 };
}

/** CMYK percentages → RGBA. */
export function cmykToRgb(cmyk: Cmyk): Rgba {
  const c = clamp(cmyk.c, 0, 100) / 100;
  const m = clamp(cmyk.m, 0, 100) / 100;
  const y = clamp(cmyk.y, 0, 100) / 100;
  const k = clamp(cmyk.k, 0, 100) / 100;
  return {
    r: Math.round(255 * (1 - c) * (1 - k)),
    g: Math.round(255 * (1 - m) * (1 - k)),
    b: Math.round(255 * (1 - y) * (1 - k)),
    a: 1,
  };
}

/** WCAG relative luminance. */
export function relativeLuminance(color: Rgba): number {
  const channel = (value: number) => {
    const s = value / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
}

/** WCAG contrast ratio between two colours (1–21). */
export function contrastRatio(a: Rgba, b: Rgba): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Parse a CSS colour string: hex, rgb()/rgba() or hsl()/hsla(). */
export function parseCssColor(input: string): ToolOutcome<Rgba> {
  const text = (input || "").trim();
  if (!text) return fail("Enter a colour, for example #3b82f6 or rgb(59 130 246).");

  if (text.startsWith("#")) {
    const parsed = hexToRgb(text);
    if (!parsed) {
      return fail(`"${text}" is not a valid hex colour. Use #rgb, #rrggbb, #rgba or #rrggbbaa.`);
    }
    return ok(parsed);
  }

  const rgbMatch = /^rgba?\(([^)]+)\)$/i.exec(text);
  if (rgbMatch) {
    const parts = rgbMatch[1].split(/[,/\s]+/).filter(Boolean).map(Number);
    if (parts.length < 3 || parts.slice(0, 3).some((v) => !Number.isFinite(v))) {
      return fail(`"${text}" is not a valid rgb() colour. Expected rgb(0 0 0) or rgba(0 0 0 / 0.5).`);
    }
    return ok({
      r: clamp(Math.round(parts[0]), 0, 255),
      g: clamp(Math.round(parts[1]), 0, 255),
      b: clamp(Math.round(parts[2]), 0, 255),
      a: parts.length > 3 ? clamp(parts[3], 0, 1) : 1,
    });
  }

  const hslMatch = /^hsla?\(([^)]+)\)$/i.exec(text);
  if (hslMatch) {
    const parts = hslMatch[1].replace(/%/g, "").split(/[,/\s]+/).filter(Boolean).map(Number);
    if (parts.length < 3 || parts.slice(0, 3).some((v) => !Number.isFinite(v))) {
      return fail(`"${text}" is not a valid hsl() colour. Expected hsl(220 90% 56%).`);
    }
    return ok(hslToRgb({ h: parts[0], s: parts[1], l: parts[2], a: parts.length > 3 ? clamp(parts[3], 0, 1) : 1 }));
  }

  return fail(
    `"${text}" is not a colour this tool understands. Use hex (#3b82f6), rgb(), rgba(), hsl() or hsla().`
  );
}

/** Every representation of one colour, ready for the result table. */
export function describeColor(color: Rgba): ResultRow[] {
  const hsl = rgbToHsl(color);
  const hsv = rgbToHsv(color);
  const cmyk = rgbToCmyk(color);
  const alphaText = color.a < 1 ? ` / ${fmt(color.a, 3)}` : "";
  const rows: ResultRow[] = [
    { label: "HEX", value: color.a < 1 ? rgbToHexAlpha(color) : rgbToHex(color) },
    {
      label: "RGB",
      value:
        color.a < 1
          ? `rgba(${Math.round(color.r)}, ${Math.round(color.g)}, ${Math.round(color.b)}, ${fmt(color.a, 3)})`
          : `rgb(${Math.round(color.r)}, ${Math.round(color.g)}, ${Math.round(color.b)})`,
    },
    {
      label: "HSL",
      value: `hsl(${fmt(hsl.h, 1)}, ${fmt(hsl.s, 1)}%, ${fmt(hsl.l, 1)}%${alphaText ? `, ${fmt(color.a, 3)}` : ""})`,
    },
    {
      label: "HSV",
      value: `hsv(${fmt(hsv.h, 1)}, ${fmt(hsv.s, 1)}%, ${fmt(hsv.v, 1)}%)`,
    },
    {
      label: "CMYK",
      value: `cmyk(${fmt(cmyk.c, 1)}%, ${fmt(cmyk.m, 1)}%, ${fmt(cmyk.y, 1)}%, ${fmt(cmyk.k, 1)}%)`,
      hint: "approximate formula, not an ICC profile conversion",
    },
  ];

  const white: Rgba = { r: 255, g: 255, b: 255, a: 1 };
  const black: Rgba = { r: 0, g: 0, b: 0, a: 1 };
  const onWhite = contrastRatio(color, white);
  const onBlack = contrastRatio(color, black);
  rows.push({
    label: "Contrast against white",
    value: `${fmt(onWhite, 2)}:1`,
    hint: onWhite >= 4.5 ? "passes WCAG AA for body text" : onWhite >= 3 ? "passes AA for large text only" : "fails WCAG AA",
  });
  rows.push({
    label: "Contrast against black",
    value: `${fmt(onBlack, 2)}:1`,
    hint: onBlack >= 4.5 ? "passes WCAG AA for body text" : onBlack >= 3 ? "passes AA for large text only" : "fails WCAG AA",
  });
  return rows;
}

/** `FieldCalcShell` entry point for the Colour Converter. */
export function convertColor(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const parsed = parseCssColor(values.color || "");
  if (!parsed.ok) return parsed;
  return ok(describeColor(parsed.value));
}

/** Inline CSS background for the live swatch preview. */
export function swatchStyle(values: Record<string, string>): string {
  const parsed = parseCssColor(values.color || "");
  if (!parsed.ok) return "transparent";
  const { r, g, b, a } = parsed.value;
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${fmt(a, 3)})`;
}
