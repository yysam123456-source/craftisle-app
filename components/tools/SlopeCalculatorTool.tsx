"use client";

/**
 * Slope Calculator — slope, angle, distance, midpoint and the three equation
 * forms for two points.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { lineFromPoints } from "@/lib/tools-kit/math-geometry";
import { ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  { kind: "number", key: "x1", label: "Point 1 — x₁", placeholder: "0" },
  { kind: "number", key: "y1", label: "Point 1 — y₁", placeholder: "1" },
  { kind: "number", key: "x2", label: "Point 2 — x₂", placeholder: "2" },
  { kind: "number", key: "y2", label: "Point 2 — y₂", placeholder: "5" },
];

function computeSlope(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const outcome = lineFromPoints(
    num(values.x1),
    num(values.y1),
    num(values.x2),
    num(values.y2)
  );
  if (!outcome.ok) return outcome;

  const line = outcome.value;
  if (line.vertical) {
    return ok<ResultRow[]>([
      { label: "Slope", value: "undefined — vertical line" },
      { label: "Angle", value: `${fmt(line.angleDeg, 4)}°` },
      { label: "Distance", value: fmt(line.distance, 4) },
      { label: "Midpoint", value: `(${fmt(line.midpoint.x, 4)}, ${fmt(line.midpoint.y, 4)})` },
      { label: "Equation", value: line.equations.general },
    ]);
  }

  return ok<ResultRow[]>([
    { label: "Slope (m)", value: fmt(line.slope, 6), hint: "(y₂ − y₁) / (x₂ − x₁)" },
    { label: "Angle of inclination", value: `${fmt(line.angleDeg, 4)}°`, hint: "arctan(m)" },
    { label: "Distance between the points", value: fmt(line.distance, 4) },
    { label: "Midpoint", value: `(${fmt(line.midpoint.x, 4)}, ${fmt(line.midpoint.y, 4)})` },
    { label: "y-intercept", value: fmt(line.intercept, 6) },
    { label: "Slope-intercept form", value: line.equations.slopeIntercept },
    { label: "Point-slope form", value: line.equations.pointSlope },
    { label: "General form", value: line.equations.general },
  ]);
}

export default function SlopeCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ x1: "0", y1: "1", x2: "2", y2: "5" }}
      compute={computeSlope}
      resultLabel="Line through the two points"
      footnote="A vertical line has no slope, so the tool says 'undefined' and gives x = const instead of dividing by zero. Two identical points are rejected outright because they do not define a line. For a best-fit line through many points, use the linear regression calculator."
    />
  );
}
