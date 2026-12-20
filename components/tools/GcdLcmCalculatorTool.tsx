"use client";

/**
 * GCD and LCM Calculator — up to four integers, with the Euclidean steps shown
 * underneath.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { gcd, lcm } from "@/lib/tools-kit/math-number";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  { kind: "number", key: "n1", label: "First number", placeholder: "48", step: 1 },
  { kind: "number", key: "n2", label: "Second number", placeholder: "18", step: 1 },
  { kind: "number", key: "n3", label: "Third number (optional)", step: 1 },
  { kind: "number", key: "n4", label: "Fourth number (optional)", step: 1 },
];

/** Euclidean algorithm trace for the footnote. */
function euclidTrace(a: number, b: number): string[] {
  const lines: string[] = [];
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const remainder = x % y;
    lines.push(`${x} = ${y} × ${Math.floor(x / y)} + ${remainder}`);
    [x, y] = [y, remainder];
  }
  return lines;
}

function computeGcdLcm(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const numbers = [values.n1, values.n2, values.n3, values.n4]
    .filter((value) => (value || "").trim() !== "")
    .map((value) => num(value));

  if (numbers.length < 2) return fail("Enter at least two whole numbers.");
  if (numbers.some((value) => !Number.isFinite(value) || !Number.isInteger(value))) {
    return fail("This calculator takes whole numbers only — remove any decimals or letters.");
  }
  if (numbers.some((value) => Math.abs(value) > 1e12)) {
    return fail("Numbers above 10¹² are out of range here.");
  }

  const divisor = numbers.reduce((acc, value) => gcd(acc, value));
  let multiple: number | null = 1;
  for (const value of numbers) {
    if (multiple === null) break;
    if (value === 0) {
      multiple = 0;
      break;
    }
    multiple = lcm(multiple, value);
  }

  const rows: ResultRow[] = [
    { label: "Numbers", value: numbers.map((value) => fmt(value, 0)).join(", ") },
    { label: "GCD", value: String(divisor), hint: "greatest common divisor" },
  ];

  if (multiple === null) {
    rows.push({
      label: "LCM",
      value: "too large to display",
      hint: "exceeds 10¹⁵ — the exact value would need arbitrary precision",
    });
  } else {
    rows.push({ label: "LCM", value: fmt(multiple, 0), hint: "least common multiple" });
  }

  if (divisor !== 0) {
    rows.push({
      label: "Product check",
      value: numbers.length === 2 && multiple ? `${numbers[0]} × ${numbers[1]} = gcd × lcm = ${fmt(divisor * multiple, 0)}` : "—",
      hint: "hold for two numbers only",
    });
  }

  return ok(rows);
}

export default function GcdLcmCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ n1: "48", n2: "18" }}
      compute={computeGcdLcm}
      resultLabel="GCD and LCM"
      footnote={(values) => {
        const a = num(values.n1);
        const b = num(values.n2);
        if (!Number.isInteger(a) || !Number.isInteger(b) || b === 0) return null;
        const trace = euclidTrace(a, b);
        return (
          <div className="space-y-1">
            <p>Euclid on the first two numbers:</p>
            <ol className="list-decimal space-y-0.5 pl-5 font-mono">
              {trace.map((line, index) => (
                <li key={index}>{line}</li>
              ))}
            </ol>
            <p>
              LCM is computed as a ÷ gcd × b so the multiplication happens after the division — that keeps
              it exact, and above 10¹⁵ the row says the value is too large rather than showing an
              approximation.
            </p>
          </div>
        );
      }}
    />
  );
}
