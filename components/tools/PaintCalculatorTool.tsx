"use client";

/**
 * Paint Calculator — wall area from dimensions or a direct measurement, then
 * litres and a bucket estimate from coverage.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { paintNeeded } from "@/lib/tools-kit/math-rate";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  {
    kind: "select",
    key: "mode",
    label: "How do you know the area?",
    options: [
      { value: "walls", label: "From wall dimensions (width × height × walls)" },
      { value: "area", label: "I already measured the area in m²" },
    ],
  },
  { kind: "number", key: "widthM", label: "Wall width (m)", placeholder: "4", min: 0, step: 0.01 },
  { kind: "number", key: "heightM", label: "Wall height (m)", placeholder: "2.5", min: 0, step: 0.01 },
  { kind: "number", key: "walls", label: "Number of walls", placeholder: "4", min: 1, step: 1 },
  { kind: "number", key: "openingsM2", label: "Doors and windows to subtract (m²)", placeholder: "3", min: 0, step: 0.1 },
  { kind: "number", key: "areaM2", label: "Measured area (m²)", placeholder: "35", min: 0, step: 0.1, hint: "Used when the mode above is set to a measured area." },
  { kind: "number", key: "coats", label: "Coats", placeholder: "2", min: 1, step: 1 },
  {
    kind: "number",
    key: "coveragePerL",
    label: "Coverage per litre (m²/L)",
    placeholder: "12",
    min: 0.5,
    step: 0.5,
    hint: "Printed on the tin — typically 10–14 m² per litre for emulsion.",
  },
  { kind: "number", key: "bucketL", label: "Bucket size (L)", placeholder: "5", min: 0.5, step: 0.5 },
];

function computePaint(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const mode = values.mode === "area" ? "area" : "walls";
  let areaM2: number;

  if (mode === "area") {
    areaM2 = num(values.areaM2);
    if (!Number.isFinite(areaM2) || areaM2 <= 0) {
      return fail("Enter the measured wall area in m², or switch to the dimensions mode.");
    }
  } else {
    const width = num(values.widthM);
    const height = num(values.heightM);
    const walls = num(values.walls, 1);
    const openings = (values.openingsM2 || "").trim() === "" ? 0 : num(values.openingsM2);
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      return fail("Enter the wall width and height in metres.");
    }
    if (!Number.isFinite(walls) || walls < 1) return fail("Enter at least one wall.");
    if (!Number.isFinite(openings) || openings < 0) return fail("The openings area cannot be negative.");
    areaM2 = width * height * walls - openings;
    if (areaM2 <= 0) {
      return fail("The openings you subtract are larger than the wall area — check those numbers.");
    }
  }

  const coats = num(values.coats, 2);
  const coveragePerL = num(values.coveragePerL, 12);
  const result = paintNeeded({ areaM2, coats, coveragePerL });
  if (!result.ok) return result;
  const r = result.value;

  const bucketL = num(values.bucketL);
  const rows: ResultRow[] = [
    { label: "Wall area", value: `${fmt(r.areaM2, 2)} m²` },
    { label: "Area including coats", value: `${fmt(r.coverageAdjustedM2, 2)} m²`, hint: `${fmt(r.coats, 0)} coat(s)` },
    { label: "Paint needed", value: `${fmt(r.litres, 2)} L` },
  ];
  if (Number.isFinite(bucketL) && bucketL > 0) {
    rows.push({ label: `Buckets of ${fmt(bucketL, 1)} L`, value: String(Math.ceil(r.litres / bucketL)) });
  }
  rows.push({
    label: "Layers",
    value: `${fmt(r.coats, 0)} coat(s) at ${fmt(r.coveragePerL, 1)} m² per litre`,
  });

  return ok(rows);
}

export default function PaintCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ mode: "walls", walls: "4", coats: "2", coveragePerL: "12", bucketL: "5" }}
      compute={computePaint}
      resultLabel="Paint needed"
      footnote="Coverage on a tin is measured on a smooth, sealed surface. Bare plaster, textured walls and strong colour changes soak up more, so most painters add 10% — consider buying one extra bucket rather than running short mid-wall."
    />
  );
}
