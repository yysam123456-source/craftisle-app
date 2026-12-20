"use client";

/**
 * Aspect Ratio Calculator — the simplest whole-number ratio of two pixel
 * dimensions, plus the missing side for a chosen ratio.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { gcd } from "@/lib/tools-kit/math-number";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const COMMON: { ratio: string; w: number; h: number }[] = [
  { ratio: "16:9", w: 16, h: 9 },
  { ratio: "16:10", w: 16, h: 10 },
  { ratio: "4:3", w: 4, h: 3 },
  { ratio: "3:2", w: 3, h: 2 },
  { ratio: "1:1", w: 1, h: 1 },
  { ratio: "21:9", w: 21, h: 9 },
  { ratio: "9:16", w: 9, h: 16 },
  { ratio: "2:3", w: 2, h: 3 },
];

const FIELDS: FieldSpec[] = [
  {
    kind: "number",
    key: "width",
    label: "Width (px)",
    placeholder: "1920",
    min: 0,
    step: 1,
    hint: "Leave one of width/height empty to solve for it from the ratio below.",
  },
  { kind: "number", key: "height", label: "Height (px)", placeholder: "1080", min: 0, step: 1 },
  {
    kind: "select",
    key: "ratio",
    label: "Ratio to solve with",
    options: COMMON.map((entry) => ({ value: entry.ratio, label: entry.ratio })),
    hint: "Used only when one of width or height is left empty.",
  },
];

function computeAspectRatio(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const width = (values.width || "").trim() === "" ? Number.NaN : num(values.width);
  const height = (values.height || "").trim() === "" ? Number.NaN : num(values.height);
  const ratioText = values.ratio || "16:9";
  const [ratioW, ratioH] = ratioText.split(":").map(Number);

  if (!Number.isFinite(width) && !Number.isFinite(height)) {
    return fail("Enter a width, a height, or both.");
  }

  if (Number.isFinite(width) && Number.isFinite(height)) {
    if (width <= 0 || height <= 0) return fail("Both dimensions must be above 0.");
    if (!Number.isInteger(width) || !Number.isInteger(height)) {
      return fail("Pixel dimensions must be whole numbers.");
    }
    const divisor = gcd(width, height);
    const simplified = `${width / divisor} : ${height / divisor}`;

    const closest = [...COMMON]
      .map((entry) => ({
        entry,
        delta: Math.abs(entry.w / entry.h - width / height),
      }))
      .sort((a, b) => a.delta - b.delta)[0];

    return ok<ResultRow[]>([
      { label: "Simplest ratio", value: simplified, hint: `both divided by ${divisor}` },
      { label: "Decimal ratio", value: fmt(width / height, 4), hint: "width ÷ height" },
      { label: "Nearest common ratio", value: `${closest.entry.ratio} (difference ${fmt(closest.delta, 4)})` },
      {
        label: "Orientation",
        value: width === height ? "square" : width > height ? "landscape" : "portrait",
      },
      { label: "At 2× resolution", value: `${fmt(width * 2, 0)} × ${fmt(height * 2, 0)}` },
      { label: "Megapixels", value: fmt((width * height) / 1_000_000, 2) },
    ]);
  }

  // One side is missing: solve it from the selected ratio.
  if (!Number.isFinite(ratioW) || !Number.isFinite(ratioH)) {
    return fail(`"${ratioText}" is not a usable ratio.`);
  }
  if (Number.isFinite(width)) {
    if (width <= 0) return fail("The width must be above 0.");
    const solved = (width * ratioH) / ratioW;
    return ok<ResultRow[]>([
      { label: "Solved height", value: fmt(solved, 2) },
      { label: "Rounded height", value: String(Math.round(solved)) },
      { label: "Ratio used", value: ratioText },
    ]);
  }
  if (height <= 0) return fail("The height must be above 0.");
  const solved = (height * ratioW) / ratioH;
  return ok<ResultRow[]>([
    { label: "Solved width", value: fmt(solved, 2) },
    { label: "Rounded width", value: String(Math.round(solved)) },
    { label: "Ratio used", value: ratioText },
  ]);
}

export default function AspectRatioCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ width: "1920", height: "1080", ratio: "16:9" }}
      compute={computeAspectRatio}
      resultLabel="Aspect ratio"
      footnote="Pixel aspect ratio only: non-square pixels (PAR) and anamorphic video are not modelled, and no unit conversion happens — the numbers are pixels. Fill both fields to read the ratio, or leave one empty to solve for it from the selected ratio."
    />
  );
}
