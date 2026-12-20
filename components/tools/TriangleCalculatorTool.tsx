"use client";

/**
 * Triangle Calculator — SSS, SAS, ASA, AAS and the ambiguous SSA case, with
 * every solution shown rather than one silently picked.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt } from "@/lib/tools-kit/format";
import { solveTriangle, type TriangleMode } from "@/lib/tools-kit/math-geometry";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";
import { num } from "@/lib/tools-kit/format";

const FIELDS: FieldSpec[] = [
  {
    kind: "select",
    key: "mode",
    label: "Which values do you know?",
    options: [
      { value: "SSS", label: "SSS — three sides" },
      { value: "SAS", label: "SAS — two sides and the included angle" },
      { value: "ASA", label: "ASA — two angles and the side between them" },
      { value: "AAS", label: "AAS — two angles and a side opposite one" },
      { value: "SSA", label: "SSA — two sides and an angle opposite one (ambiguous)" },
    ],
  },
  { kind: "number", key: "a", label: "Side a (opposite angle A)", placeholder: "3", min: 0, step: 0.01 },
  { kind: "number", key: "b", label: "Side b", placeholder: "4", min: 0, step: 0.01 },
  { kind: "number", key: "c", label: "Side c", placeholder: "5", min: 0, step: 0.01 },
  { kind: "number", key: "A", label: "Angle A in degrees", placeholder: "30", min: 0, max: 180, step: 0.1 },
  { kind: "number", key: "B", label: "Angle B in degrees", placeholder: "60", min: 0, max: 180, step: 0.1 },
];

function computeTriangle(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const mode = (values.mode as TriangleMode) ?? "SSS";
  const result = solveTriangle({
    mode,
    a: num(values.a),
    b: num(values.b),
    c: num(values.c),
    A: num(values.A),
    B: num(values.B),
  });
  if (!result.ok) return result;

  const solutions = result.value.solutions;
  const rows: ResultRow[] = [
    {
      label: "Solutions found",
      value: String(solutions.length),
      hint: solutions.length === 2 ? "SSA is ambiguous for these values — both triangles are valid" : undefined,
    },
  ];

  solutions.forEach((t, index) => {
    const tag = solutions.length > 1 ? ` (solution ${index + 1})` : "";
    rows.push({ label: `a${tag}`, value: fmt(t.a, 4) });
    rows.push({ label: `b${tag}`, value: fmt(t.b, 4) });
    rows.push({ label: `c${tag}`, value: fmt(t.c, 4) });
    rows.push({ label: `A${tag}`, value: `${fmt(t.A, 4)}°` });
    rows.push({ label: `B${tag}`, value: `${fmt(t.B, 4)}°` });
    rows.push({ label: `C${tag}`, value: `${fmt(t.C, 4)}°` });
    rows.push({ label: `Area${tag}`, value: fmt(t.area, 4), hint: "½ab·sin C" });
    rows.push({ label: `Perimeter${tag}`, value: fmt(t.perimeter, 4) });
  });

  if (solutions.length === 0) {
    return fail("No triangle satisfies these values.");
  }
  return ok(rows);
}

export default function TriangleCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ mode: "SSS", a: "3", b: "4", c: "5" }}
      compute={computeTriangle}
      resultLabel="Triangle solution"
      footnote="SSS and SAS use the law of cosines; ASA, AAS and SSA use the law of sines with the angles summing to 180°. SSA is the ambiguous case, so when two triangles exist both are printed instead of one being chosen silently, and a side too short to reach the base is reported as no solution. Angles are in degrees."
    />
  );
}
