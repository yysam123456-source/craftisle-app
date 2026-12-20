"use client";

/**
 * Right Triangle Calculator — solve a right triangle from two legs, a leg and
 * the hypotenuse, or a leg and an acute angle.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { solveRightTriangle } from "@/lib/tools-kit/math-geometry";
import { ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  {
    kind: "select",
    key: "mode",
    label: "What do you know?",
    options: [
      { value: "legs", label: "Both legs (a and b)" },
      { value: "leg-hyp", label: "A leg and the hypotenuse (a and c)" },
      { value: "leg-angle", label: "A leg and an acute angle (a and A)" },
    ],
  },
  { kind: "number", key: "a", label: "Leg a (opposite angle A)", placeholder: "3", min: 0, step: 0.01 },
  { kind: "number", key: "b", label: "Leg b (legs mode)", placeholder: "4", min: 0, step: 0.01 },
  { kind: "number", key: "c", label: "Hypotenuse c (leg-hyp mode)", placeholder: "5", min: 0, step: 0.01 },
  { kind: "number", key: "A", label: "Angle A in degrees (leg-angle mode)", placeholder: "30", min: 0, max: 90, step: 0.1 },
];

function computeRightTriangle(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const mode = (values.mode as "legs" | "leg-hyp" | "leg-angle") ?? "legs";
  const outcome = solveRightTriangle({
    mode,
    a: num(values.a),
    b: mode === "legs" ? num(values.b) : undefined,
    c: mode === "leg-hyp" ? num(values.c) : undefined,
    A: mode === "leg-angle" ? num(values.A) : undefined,
  });
  if (!outcome.ok) return outcome;

  const t = outcome.value;
  return ok<ResultRow[]>([
    { label: "Leg a", value: fmt(t.a, 4) },
    { label: "Leg b", value: fmt(t.b, 4) },
    { label: "Hypotenuse c", value: fmt(t.c, 4), hint: "c = √(a² + b²)" },
    { label: "Angle A", value: `${fmt(t.A, 4)}°` },
    { label: "Angle B", value: `${fmt(t.B, 4)}°` },
    { label: "Angle C", value: "90° (right angle)" },
    { label: "Area", value: fmt(t.area, 4), hint: "½ × a × b" },
    { label: "Perimeter", value: fmt(t.perimeter, 4) },
  ]);
}

export default function RightTriangleCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ mode: "legs", a: "3", b: "4" }}
      compute={computeRightTriangle}
      resultLabel="Triangle"
      footnote="Angles are in degrees and results are rounded to four decimals. Only the fields the chosen mode needs are read, so leftover values in the other fields are ignored. This assumes a right angle — for any other triangle use the triangle calculator."
    />
  );
}
