"use client";

/**
 * Long Division Calculator — quotient, remainder, the digit-by-digit table and
 * a decimal expansion.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { longDivisionSteps } from "@/lib/tools-kit/math-number";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  { kind: "number", key: "dividend", label: "Dividend (the number being divided)", placeholder: "1000", min: 0, step: 1 },
  { kind: "number", key: "divisor", label: "Divisor", placeholder: "7", min: 1, step: 1 },
];

function computeLongDivision(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const dividend = num(values.dividend);
  const divisor = num(values.divisor);
  if (!Number.isFinite(dividend) || !Number.isInteger(dividend)) {
    return fail("The dividend must be a whole number. For decimals, use the fraction calculator.");
  }
  if (!Number.isFinite(divisor) || !Number.isInteger(divisor)) {
    return fail("The divisor must be a whole number.");
  }

  const result = longDivisionSteps(BigInt(dividend), BigInt(divisor), 10);
  if (!result.ok) return result;
  const r = result.value;

  return ok<ResultRow[]>([
    { label: "Quotient", value: r.quotient.toString() },
    { label: "Remainder", value: r.remainder.toString() },
    {
      label: "Exact division?",
      value: r.exact ? "yes — the remainder is zero" : "no — there is a remainder and the decimal continues",
    },
    {
      label: "Decimal expansion",
      value: r.exact ? `${r.quotient}` : `${r.quotient}.${r.decimal}`,
      hint: r.exact ? undefined : "at most ten decimal places",
    },
    { label: "Steps", value: String(r.steps.length) },
  ]);
}

export default function LongDivisionCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ dividend: "1000", divisor: "7" }}
      compute={computeLongDivision}
      resultLabel="Division result"
      footnote={(values) => {
        const dividend = num(values.dividend);
        const divisor = num(values.divisor);
        if (!Number.isInteger(dividend) || !Number.isInteger(divisor) || divisor <= 0) return null;
        const result = longDivisionSteps(BigInt(dividend), BigInt(divisor), 10);
        if (!result.ok) return null;
        const { steps } = result.value;
        return (
          <div className="space-y-2">
            <p>
              Each row brings the next digit down, works out how many whole divisors fit, and records what
              is left over. All arithmetic is BigInt, so it stays exact however long the dividend is.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr>
                    <th className="pr-3">digit</th>
                    <th className="pr-3">bring down</th>
                    <th className="pr-3">quotient digit</th>
                    <th className="pr-3">subtract</th>
                    <th>remainder</th>
                  </tr>
                </thead>
                <tbody className="font-mono">
                  {steps.map((step) => (
                    <tr key={step.position}>
                      <td className="pr-3">{step.position}</td>
                      <td className="pr-3">{step.current.toString()}</td>
                      <td className="pr-3">{step.quotientDigit.toString()}</td>
                      <td className="pr-3">{step.product.toString()}</td>
                      <td>{step.remainder.toString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              {fmt(dividend, 0)} ÷ {fmt(divisor, 0)} = {result.value.quotient.toString()} with remainder{" "}
              {result.value.remainder.toString()}.{" "}
              {result.value.exact
                ? "It divides exactly."
                : `The decimal continues past the ten places shown (${result.value.decimal}).`}
            </p>
          </div>
        );
      }}
    />
  );
}
