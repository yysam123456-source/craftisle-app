"use client";

/**
 * Volume Calculator — formula table for cubes, boxes, cylinders, cones,
 * spheres, hemispheres, square pyramids and triangular prisms.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt } from "@/lib/tools-kit/format";
import { VOLUME_SHAPES } from "@/lib/tools-kit/math-geometry";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const SHAPE_OPTIONS = VOLUME_SHAPES.map((shape) => ({ value: shape.id, label: shape.label }));

const FIELDS: FieldSpec[] = [
  { kind: "select", key: "shape", label: "Shape", options: SHAPE_OPTIONS },
  { kind: "number", key: "s", label: "Side (cube)", placeholder: "4", min: 0 },
  { kind: "number", key: "l", label: "Length (box, prism)", placeholder: "10", min: 0 },
  { kind: "number", key: "w", label: "Width (box)", placeholder: "6", min: 0 },
  { kind: "number", key: "b", label: "Base (pyramid, triangular prism)", placeholder: "6", min: 0 },
  { kind: "number", key: "h", label: "Height", placeholder: "9", min: 0 },
  { kind: "number", key: "r", label: "Radius (cylinder, cone, sphere)", placeholder: "3", min: 0 },
];

function computeVolume(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const shape = VOLUME_SHAPES.find((entry) => entry.id === values.shape) ?? VOLUME_SHAPES[0];
  const result = shape.compute(values);
  if (!result.ok) {
    return fail(`${shape.label}: ${result.issues[0].message} Only the fields that shape needs are read.`);
  }

  const rows: ResultRow[] = [{ label: "Shape", value: shape.label }, ...result.value];
  const volumeRow = result.value.find((row) => row.label === "Volume");
  const volume = volumeRow ? Number(volumeRow.value) : Number.NaN;
  if (Number.isFinite(volume)) {
    rows.push({ label: "In litres", value: `${fmt(volume * 1000, 2)} L`, hint: "assuming metres were used" });
    rows.push({ label: "In cubic feet", value: fmt(volume * 35.3147, 3), hint: "assuming metres were used" });
  }
  return ok(rows);
}

export default function VolumeCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ shape: "cube", s: "4" }}
      compute={computeVolume}
      resultLabel="Volume"
      footnote="Pure geometry, with no material density: this page tells you the space a solid occupies, not how much it weighs. The unit conversions to litres and cubic feet assume the dimensions were entered in metres, which is why they are labelled that way."
    />
  );
}
