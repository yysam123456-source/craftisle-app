"use client";

/**
 * Ratio Calculator — simplify a two-part ratio, or solve a proportion
 * A : B = C : x.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { gcd } from "@/lib/tools-kit/math-number";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  {
    kind: "select",
    key: "mode",
    label: "What do you want to do?",
    options: [
      { value: "simplify", label: "Simplify A : B" },
      { value: "solve", label: "Solve A : B = C : x" },
    ],
  },
  { kind: "number", key: "a", label: "A", placeholder: "3" },
  { kind: "number", key: "b", label: "B", placeholder: "4" },
  { kind: "number", key: "c", label: "C (solve mode)", placeholder: "6" },
];

/** Scale a decimal pair up to whole numbers so the GCD is meaningful. */
function toWhole(a: number, b: number): { a: number; b: number } | null {
  const decimals = Math.max(countDecimals(a), countDecimals(b));
  if (decimals > 6) return null;
  const factor = 10 ** decimals;
  const wholeA = Math.round(a * factor);
  const wholeB = Math.round(b * factor);
  if (!Number.isSafeInteger(wholeA) || !Number.isSafeInteger(wholeB)) return null;
  return { a: wholeA, b: wholeB };
}

function countDecimals(value: number): number {
  const text = String(value);
  const index = text.indexOf(".");
  return index < 0 ? 0 : text.length - index - 1;
}

function computeRatio(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const a = num(values.a);
  const b = num(values.b);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return fail("Enter A and B as numbers.");
  if (b === 0) return fail("B cannot be zero — a ratio with a zero denominator is undefined.");
  if (a === 0) return fail("A cannot be zero in a ratio comparison.");

  const whole = toWhole(a, b);
  const rows: ResultRow[] = [];

  rows.push({ label: "Ratio A : B", value: `${fmt(a, 6)} : ${fmt(b, 6)}` });
  rows.push({ label: "As a fraction", value: `${fmt(a / b, 6)}`, hint: "A ÷ B" });
  rows.push({ label: "As a percentage", value: `${fmt((a / b) * 100, 4)}%` });

  if (whole) {
    const divisor = gcd(whole.a, whole.b);
    rows.push({
      label: "Simplified",
      value: `${whole.a / divisor} : ${whole.b / divisor}`,
      hint: `divided both sides by ${divisor}`,
    });
    const wholeSum = whole.a + whole.b;
    rows.push({
      label: "Share of the total",
      value: `${fmt((whole.a / wholeSum) * 100, 2)}% : ${fmt((whole.b / wholeSum) * 100, 2)}%`,
      hint: "what each part is of A + B",
    });
  } else {
    rows.push({
      label: "Simplified",
      value: "— (more than six decimal places)",
      hint: "the ratio cannot be scaled to whole numbers reliably",
    });
  }

  if (values.mode === "solve") {
    const c = num(values.c);
    if (!Number.isFinite(c)) return fail("Enter C to solve A : B = C : x.");
    const x = (b * c) / a;
    rows.push({ label: "x", value: fmt(x, 6), hint: "x = B × C ÷ A" });
    rows.push({ label: "Check", value: `${fmt(a, 4)} × ${fmt(x, 4)} = ${fmt(b, 4)} × ${fmt(c, 4)}` });
  }

  return ok(rows);
}

export default function RatioCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ mode: "simplify", a: "3", b: "4" }}
      compute={computeRatio}
      resultLabel="Ratio"
      footnote="Two-part ratios only: A : B, or A : B = C : x solved for x. Each part must be an integer or a finite decimal with up to six places — a three-part chain such as A : B : C is not supported here."
    />
  );
}
