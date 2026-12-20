"use client";

/**
 * Fraction Calculator — exact fraction arithmetic with BigInt, mixed numbers
 * and a decimal expansion.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import {
  fractionFromText,
  fractionOp,
  fractionToDecimal,
  isTerminatingDecimal,
  mixedFromImproper,
  type FractionOp,
} from "@/lib/tools-kit/math-number";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  { kind: "text", key: "first", label: "First fraction", placeholder: "1/3", hint: "Use 1/3, 2 1/2 or a decimal such as 0.75." },
  {
    kind: "select",
    key: "op",
    label: "Operation",
    options: [
      { value: "+", label: "+ add" },
      { value: "-", label: "− subtract" },
      { value: "*", label: "× multiply" },
      { value: "/", label: "÷ divide" },
    ],
  },
  { kind: "text", key: "second", label: "Second fraction", placeholder: "1/6" },
];

function computeFraction(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const first = fractionFromText(values.first || "");
  if (!first.ok) return fail(`First fraction: ${first.issues[0].message}`);
  const second = fractionFromText(values.second || "");
  if (!second.ok) return fail(`Second fraction: ${second.issues[0].message}`);

  const op = (values.op as FractionOp) ?? "+";
  const result = fractionOp(first.value, second.value, op);
  if (result.d === 0n) {
    return fail("Division by zero: the second fraction is 0, so the quotient is undefined.");
  }

  const mixed = mixedFromImproper(result);
  const mixedText =
    mixed.whole === 0n
      ? `${mixed.n}/${mixed.d}`
      : mixed.n === 0n
        ? String(mixed.whole)
        : `${mixed.whole} ${mixed.n}/${mixed.d}`;

  return ok<ResultRow[]>([
    { label: "Exact result", value: `${result.n}/${result.d}` },
    { label: "Mixed number", value: mixedText },
    { label: "Decimal", value: fractionToDecimal(result, 10), hint: "at most ten decimal places" },
    {
      label: "Decimal type",
      value: isTerminatingDecimal(result) ? "terminating" : "repeating — truncated at ten places",
    },
    { label: "Sign", value: result.n < 0n ? "negative" : "positive or zero" },
  ]);
}

export default function FractionCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ first: "1/3", op: "+", second: "1/6" }}
      compute={computeFraction}
      resultLabel="Result"
      footnote={(values) => {
        const first = fractionFromText(values.first || "");
        const second = fractionFromText(values.second || "");
        if (!first.ok || !second.ok) return null;
        const op = (values.op as string) ?? "+";
        const a = first.value;
        const b = second.value;
        const intermediate =
          op === "+"
            ? `${a.n}×${b.d} + ${b.n}×${a.d} over ${a.d}×${b.d}`
            : op === "-"
              ? `${a.n}×${b.d} − ${b.n}×${a.d} over ${a.d}×${b.d}`
              : op === "*"
                ? `${a.n}×${b.n} over ${a.d}×${b.d}`
                : `${a.n}×${b.d} over ${a.d}×${b.n}`;
        return (
          <p>
            Working: {intermediate}, then divided by the greatest common divisor. Every step is integer
            arithmetic on BigInt, so the fraction is exact — only the decimal row is truncated, at ten
            places. A repeating expansion is flagged and its period is not computed.
          </p>
        );
      }}
    />
  );
}
