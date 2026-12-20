"use client";

/**
 * Circle Calculator — enter any one of radius, diameter, circumference or area
 * and read the other three.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  { kind: "number", key: "r", label: "Radius (r)", placeholder: "7", min: 0 },
  { kind: "number", key: "d", label: "Diameter (d)", placeholder: "", min: 0, hint: "Fill in any one field — the rest are calculated." },
  { kind: "number", key: "c", label: "Circumference (C)", placeholder: "", min: 0 },
  { kind: "number", key: "area", label: "Area (A)", placeholder: "", min: 0 },
];

function computeCircle(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const given = (["r", "d", "c", "area"] as const).filter((key) => (values[key] || "").trim() !== "");
  if (given.length === 0) return fail("Fill in one of radius, diameter, circumference or area.");
  if (given.length > 1) {
    return fail(
      `You filled in ${given.length} fields (${given.join(", ")}). Clear the others — one value is enough and the rest are derived from it.`
    );
  }

  const key = given[0];
  const value = num(values[key]);
  if (!Number.isFinite(value) || value <= 0) return fail("The value must be a number above 0.");

  let radius: number;
  if (key === "r") radius = value;
  else if (key === "d") radius = value / 2;
  else if (key === "c") radius = value / (2 * Math.PI);
  else radius = Math.sqrt(value / Math.PI);

  const diameter = radius * 2;
  const circumference = 2 * Math.PI * radius;
  const area = Math.PI * radius ** 2;

  return ok<ResultRow[]>([
    { label: "Based on", value: `${key === "area" ? "area" : key} = ${fmt(value, 4)}` },
    { label: "Radius", value: fmt(radius, 4), hint: "r = d/2 = C/2π = √(A/π)" },
    { label: "Diameter", value: fmt(diameter, 4), hint: "d = 2r" },
    { label: "Circumference", value: fmt(circumference, 4), hint: "C = 2πr" },
    { label: "Area", value: fmt(area, 4), hint: "A = πr²" },
    { label: "π used", value: String(Math.PI) },
  ]);
}

export default function CircleCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ r: "7" }}
      compute={computeCircle}
      resultLabel="Circle measurements"
      footnote="π is Math.PI, the double-precision value your browser uses everywhere else, and results are shown to four decimals. The unit of the area is the square of whatever unit you typed — centimetres in, square centimetres out."
    />
  );
}
