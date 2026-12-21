/**
 * Colour mathematics for the B4 colour tools.
 *
 * Pure TypeScript: no DOM, no canvas, no network. WCAG contrast reuses the
 * already-tested `color.ts` helpers; ΔE2000 implements the CIEDE2000 formula.
 */

import { contrastRatio, hexToRgb, hslToRgb, rgbToHex, rgbToHsl, type Rgba } from "./color";
import { fail, ok, type ToolOutcome } from "./types";

export interface ContrastPair {
  foreground: string;
  background: string;
  ratio: number;
  aaNormal: boolean;
  aaLarge: boolean;
  aaaNormal: boolean;
  aaaLarge: boolean;
}

/** Every ordered foreground/background pair in the supplied HEX list. */
export function contrastMatrix(hexes: string[]): ToolOutcome<{ colors: string[]; pairs: ContrastPair[][] }> {
  const colors: string[] = [];
  for (const hex of hexes) {
    const rgb = hexToRgb(hex.trim());
    if (!rgb) return fail(`"${hex}" is not a 3- or 6-digit HEX colour.`);
    colors.push(rgbToHex(rgb));
  }
  if (colors.length < 2 || colors.length > 12) {
    return fail("Supply between 2 and 12 HEX colours for a contrast matrix.");
  }
  const parsed = colors.map((hex) => hexToRgb(hex) as Rgba);
  const pairs = parsed.map((foreground, row) =>
    parsed.map((background, column) => {
      const ratio = contrastRatio(foreground, background);
      return {
        foreground: colors[row],
        background: colors[column],
        ratio,
        aaNormal: ratio >= 4.5,
        aaLarge: ratio >= 3,
        aaaNormal: ratio >= 7,
        aaaLarge: ratio >= 4.5,
      };
    })
  );
  return ok({ colors, pairs });
}

export interface Palette {
  name: string;
  colors: string[];
}

function shiftHue(hex: string, degrees: number): string {
  const rgb = hexToRgb(hex) as Rgba;
  const hsl = rgbToHsl(rgb);
  const shifted = { ...hsl, h: ((hsl.h + degrees) % 360 + 360) % 360 };
  return rgbToHex(hslToRgb(shifted));
}

/** Six HSL-based schemes from one starting colour. */
export function paletteFromHex(hex: string): ToolOutcome<Palette[]> {
  const rgb = hexToRgb(hex.trim());
  if (!rgb) return fail(`"${hex}" is not a 3- or 6-digit HEX colour.`);
  const base = rgbToHex(rgb);
  const hsl = rgbToHsl(rgb);
  const lighter = rgbToHex(hslToRgb({ ...hsl, l: Math.min(100, hsl.l + 18) }));
  const darker = rgbToHex(hslToRgb({ ...hsl, l: Math.max(0, hsl.l - 18) }));
  return ok([
    { name: "Complementary", colors: [base, shiftHue(base, 180), shiftHue(base, 180 + 20)] },
    { name: "Analogous", colors: [shiftHue(base, -30), base, shiftHue(base, 30)] },
    { name: "Triadic", colors: [base, shiftHue(base, 120), shiftHue(base, 240)] },
    { name: "Tetradic", colors: [base, shiftHue(base, 90), shiftHue(base, 180), shiftHue(base, 270)] },
    { name: "Split complementary", colors: [base, shiftHue(base, 150), shiftHue(base, 210)] },
    { name: "Monochromatic", colors: [darker, base, lighter] },
  ]);
}

export interface Lab {
  L: number;
  a: number;
  b: number;
}

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

function deg2rad(degrees: number): number {
  return degrees * DEG;
}

function rad2deg(radians: number): number {
  return radians * RAD;
}

/** CIEDE2000 colour difference for Lab (D65) inputs. */
export function deltaE2000(first: Lab, second: Lab): number {
  const kL = 1;
  const kC = 1;
  const kH = 1;
  const c1 = Math.hypot(first.a, first.b);
  const c2 = Math.hypot(second.a, second.b);
  const cBar = (c1 + c2) / 2;
  const g = 0.5 * (1 - Math.sqrt(Math.pow(cBar, 7) / (Math.pow(cBar, 7) + Math.pow(25, 7))));
  const a1p = (1 + g) * first.a;
  const a2p = (1 + g) * second.a;
  const c1p = Math.hypot(a1p, first.b);
  const c2p = Math.hypot(a2p, second.b);

  const h1p = c1p === 0 ? 0 : (rad2deg(Math.atan2(first.b, a1p)) + 360) % 360;
  const h2p = c2p === 0 ? 0 : (rad2deg(Math.atan2(second.b, a2p)) + 360) % 360;

  const dLp = second.L - first.L;
  const dCp = c2p - c1p;
  let dhp = 0;
  if (c1p * c2p !== 0) {
    const delta = h2p - h1p;
    if (Math.abs(delta) <= 180) dhp = delta;
    else if (delta > 180) dhp = delta - 360;
    else dhp = delta + 360;
  }
  const dHp = 2 * Math.sqrt(c1p * c2p) * Math.sin(deg2rad(dhp / 2));

  const lBar = (first.L + second.L) / 2;
  const cBarP = (c1p + c2p) / 2;
  let hBarP = 0;
  if (c1p * c2p !== 0) {
    const sum = h1p + h2p;
    if (Math.abs(h1p - h2p) <= 180) hBarP = sum / 2;
    else if (sum < 360) hBarP = (sum + 360) / 2;
    else hBarP = (sum - 360) / 2;
  }

  const t =
    1 -
    0.17 * Math.cos(deg2rad(hBarP - 30)) +
    0.24 * Math.cos(deg2rad(2 * hBarP)) +
    0.32 * Math.cos(deg2rad(3 * hBarP + 6)) -
    0.2 * Math.cos(deg2rad(4 * hBarP - 63));
  const deltaTheta = 30 * Math.exp(-Math.pow((hBarP - 275) / 25, 2));
  const rc = 2 * Math.sqrt(Math.pow(cBarP, 7) / (Math.pow(cBarP, 7) + Math.pow(25, 7)));
  const sl = 1 + (0.015 * Math.pow(lBar - 50, 2)) / Math.sqrt(20 + Math.pow(lBar - 50, 2));
  const sc = 1 + 0.045 * cBarP;
  const sh = 1 + 0.015 * cBarP * t;
  const rt = -Math.sin(deg2rad(2 * deltaTheta)) * rc;

  return Math.sqrt(
    Math.pow(dLp / (kL * sl), 2) +
      Math.pow(dCp / (kC * sc), 2) +
      Math.pow(dHp / (kH * sh), 2) +
      rt * (dCp / (kC * sc)) * (dHp / (kH * sh))
  );
}

export interface LabRow {
  label: string;
  lab: Lab;
}

/** CSV: `label,L,a,b` per row, with an optional header. */
export function parseLabCsv(text: string): ToolOutcome<LabRow[]> {
  const rows: LabRow[] = [];
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  for (let index = 0; index < lines.length; index += 1) {
    const parts = lines[index].split(",").map((part) => part.trim());
    if (parts.length !== 4) return fail(`Line ${index + 1} needs four CSV fields: label, L, a, b.`);
    const L = Number(parts[1]);
    const a = Number(parts[2]);
    const b = Number(parts[3]);
    // A non-numeric first row is treated as a CSV header (e.g. "label,L,a,b").
    if (index === 0 && (!Number.isFinite(L) || !Number.isFinite(a) || !Number.isFinite(b))) continue;
    if (!Number.isFinite(L) || L < 0 || L > 100 || !Number.isFinite(a) || !Number.isFinite(b)) {
      return fail(`Line ${index + 1} has invalid Lab values (L must be 0–100).`);
    }
    rows.push({ label: parts[0] || `Row ${index + 1}`, lab: { L, a, b } });
  }
  if (rows.length === 0) return fail("Paste at least one Lab row.");
  return ok(rows);
}
