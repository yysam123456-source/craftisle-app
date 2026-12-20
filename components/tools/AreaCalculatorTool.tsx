"use client";

/**
 * Area Calculator — one formula table for the common 2D shapes. The shape
 * picker selects which formula runs; the fields are the union of all of them.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { AREA_SHAPES } from "@/lib/tools-kit/math-geometry";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const SHAPE_OPTIONS = AREA_SHAPES.map((shape) => ({ value: shape.id, label: shape.label }));

const FIELDS: FieldSpec[] = [
  { kind: "select", key: "shape", label: "Shape", options: SHAPE_OPTIONS },
  { kind: "number", key: "w", label: "Width (rectangles)", placeholder: "12", min: 0 },
  { kind: "number", key: "h", label: "Height (rectangle, triangle, trapezoid, parallelogram)", placeholder: "8", min: 0 },
  { kind: "number", key: "s", label: "Side (square)", placeholder: "10", min: 0 },
  { kind: "number", key: "b", label: "Base (triangle, trapezoid, parallelogram)", placeholder: "10", min: 0 },
  { kind: "number", key: "a", label: "Top side / semi-major axis", placeholder: "6", min: 0 },
  { kind: "number", key: "r", label: "Radius (circle, sector)", placeholder: "7", min: 0 },
  { kind: "number", key: "angle", label: "Central angle in degrees (sector)", placeholder: "60", min: 0, max: 360 },
];

function computeArea(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const shape = AREA_SHAPES.find((entry) => entry.id === values.shape) ?? AREA_SHAPES[0];
  const result = shape.compute(values);
  if (!result.ok) {
    return fail(`${shape.label}: ${result.issues[0].message} Only the fields that shape needs are read.`);
  }
  return ok([{ label: "Shape", value: shape.label }, ...result.value]);
}

export default function AreaCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ shape: "rectangle", w: "12", h: "8" }}
      compute={computeArea}
      resultLabel="Area"
      footnote="Triangle area here is ½ × base × height. If you have three sides instead, use the triangle calculator — it solves SSS, SAS, ASA, AAS and SSA and gets the area from those."
    />
  );
}
