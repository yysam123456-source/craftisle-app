"use client";

/** Random coordinate generator — decimal degrees or DMS inside a bounding box. */

import { GeneratorListShell } from "@/components/tools/shells/GeneratorListShell";
import { generateCoordinates } from "@/lib/tools-kit/random-ids";
import { fail, ok, type FieldSpec, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  { kind: "number", key: "count", label: "How many", placeholder: "10", min: 1, max: 500 },
  { kind: "number", key: "latMin", label: "Latitude min", placeholder: "-90", min: -90, max: 90, step: 0.0001 },
  { kind: "number", key: "latMax", label: "Latitude max", placeholder: "90", min: -90, max: 90, step: 0.0001 },
  { kind: "number", key: "lonMin", label: "Longitude min", placeholder: "-180", min: -180, max: 180, step: 0.0001 },
  { kind: "number", key: "lonMax", label: "Longitude max", placeholder: "180", min: -180, max: 180, step: 0.0001 },
  { kind: "number", key: "precision", label: "Decimals", placeholder: "6", min: 1, max: 8 },
  { kind: "select", key: "dms", label: "Notation", options: [
    { value: "decimal", label: "Decimal degrees" },
    { value: "dms", label: "Degrees, minutes, seconds" },
  ] },
  { kind: "number", key: "seed", label: "Seed", min: 1 },
];

export default function CoordinateGeneratorTool() {
  const compute = (values: Record<string, string>): ToolOutcome<string[]> => {
    const result = generateCoordinates(
      Number(values.count || "10"),
      Number(values.seed || "1"),
      { min: Number(values.latMin === "" ? "-90" : values.latMin), max: Number(values.latMax === "" ? "90" : values.latMax) },
      { min: Number(values.lonMin === "" ? "-180" : values.lonMin), max: Number(values.lonMax === "" ? "180" : values.lonMax) },
      Number(values.precision || "6"),
      values.dms === "dms",
    );
    if ("error" in result) return fail(result.error);
    return ok(result.values);
  };

  return (
    <GeneratorListShell
      fields={FIELDS}
      initialValues={{ count: "10", latMin: "-90", latMax: "90", lonMin: "-180", lonMax: "180", precision: "6", dms: "decimal" }}
      compute={compute}
      downloadName="coordinates.csv"
      footer={() => (
        <p className="text-sm text-muted-foreground">
          Points are uniform over the box, not over the surface — a globe-wide box over-samples the poles by
          area. Narrow the bounds when you need even density on the ground.
        </p>
      )}
    />
  );
}
