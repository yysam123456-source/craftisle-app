"use client";

/**
 * Quadratic Equation Solver — discriminant, real or complex roots, vertex,
 * factored form and the working in the footnote.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  { kind: "number", key: "a", label: "a (x² coefficient)", placeholder: "1", step: 0.1 },
  { kind: "number", key: "b", label: "b (x coefficient)", placeholder: "-3", step: 0.1 },
  { kind: "number", key: "c", label: "c (constant)", placeholder: "2", step: 0.1 },
];

function computeQuadratic(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const a = num(values.a);
  const b = num(values.b);
  const c = num(values.c);
  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c)) {
    return fail("Enter all three coefficients — use 0 for any term that is missing.");
  }
  if (a === 0) {
    if (b === 0) return fail("With a = 0 and b = 0 there is no x to solve for.");
    return ok<ResultRow[]>([
      { label: "Not a quadratic", value: "a = 0, so this is a linear equation" },
      { label: "Solution", value: `x = ${fmt(-c / b, 6)}`, hint: `from ${fmt(b, 4)}x + ${fmt(c, 4)} = 0` },
    ]);
  }

  const discriminant = b * b - 4 * a * c;
  const vertexX = -b / (2 * a);
  const vertexY = a * vertexX * vertexX + b * vertexX + c;
  const rows: ResultRow[] = [
    { label: "Discriminant (b² − 4ac)", value: fmt(discriminant, 6) },
    {
      label: "Nature of the roots",
      value:
        discriminant > 0
          ? "Two distinct real roots"
          : discriminant === 0
            ? "One repeated real root"
            : "Two complex conjugate roots",
    },
    { label: "Vertex", value: `(${fmt(vertexX, 6)}, ${fmt(vertexY, 6)})`, hint: "x = −b / 2a" },
    { label: "Axis of symmetry", value: `x = ${fmt(vertexX, 6)}` },
  ];

  if (discriminant >= 0) {
    const root = Math.sqrt(discriminant);
    const r1 = (-b + root) / (2 * a);
    const r2 = (-b - root) / (2 * a);
    rows.push({ label: "x₁", value: fmt(r1, 6) });
    rows.push({ label: "x₂", value: fmt(r2, 6) });
  } else {
    const real = -b / (2 * a);
    const imaginary = Math.sqrt(-discriminant) / (2 * a);
    rows.push({ label: "x₁", value: `${fmt(real, 6)} + ${fmt(Math.abs(imaginary), 6)}i` });
    rows.push({ label: "x₂", value: `${fmt(real, 6)} − ${fmt(Math.abs(imaginary), 6)}i` });
  }

  rows.push({
    label: "Factored form",
    value:
      discriminant >= 0 && Number.isInteger(a) && Number.isInteger(b) && Number.isInteger(c)
        ? `${fmt(a, 0)}(x − ${fmt((-b + Math.sqrt(discriminant)) / (2 * a), 4)})(x − ${fmt(
            (-b - Math.sqrt(discriminant)) / (2 * a),
            4
          )})`
        : "shown only for integer coefficients with real roots",
  });

  return ok(rows);
}

export default function QuadraticEquationSolverTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ a: "1", b: "-3", c: "2" }}
      compute={computeQuadratic}
      resultLabel="Roots and vertex"
      footnote={(values) => {
        const a = num(values.a);
        const b = num(values.b);
        const c = num(values.c);
        if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c) || a === 0) return null;
        const d = b * b - 4 * a * c;
        return (
          <ol className="list-decimal space-y-1 pl-5">
            <li>
              Identify a = {fmt(a, 4)}, b = {fmt(b, 4)}, c = {fmt(c, 4)} from ax² + bx + c = 0.
            </li>
            <li>
              Discriminant: b² − 4ac = ({fmt(b, 4)})² − 4 × {fmt(a, 4)} × {fmt(c, 4)} = {fmt(d, 6)}.
            </li>
            <li>
              {d >= 0
                ? `√${fmt(d, 6)} = ${fmt(Math.sqrt(d), 6)}.`
                : `The discriminant is negative, so √${fmt(d, 6)} is imaginary: √|${fmt(d, 6)}| × i = ${fmt(
                    Math.sqrt(-d),
                    6
                  )}i.`}
            </li>
            <li>
              Quadratic formula: x = (−b ± √Δ) / 2a = ({fmt(-b, 4)} ±{" "}
              {d >= 0 ? fmt(Math.sqrt(d), 6) : `${fmt(Math.sqrt(-d), 6)}i`}) / {fmt(2 * a, 4)}.
            </li>
            <li>
              Vertex at x = −b / 2a = {fmt(-b / (2 * a), 6)}; substituting gives y ={" "}
              {fmt(a * (-b / (2 * a)) ** 2 + b * (-b / (2 * a)) + c, 6)}.
            </li>
          </ol>
        );
      }}
    />
  );
}
