"use client";

/**
 * Significant Figures Calculator — counts sig figs from the input string and
 * rounds to a requested number of them.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { num } from "@/lib/tools-kit/format";
import { countSigFigs, roundToSigFigs } from "@/lib/tools-kit/math-number";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  {
    kind: "text",
    key: "value",
    label: "Value",
    placeholder: "0.00450",
    hint: "Typed as text on purpose: 1.230 and 1.23 are different numbers of significant figures.",
  },
  { kind: "number", key: "sigFigs", label: "Round to N significant figures", placeholder: "2", min: 1, max: 15, step: 1 },
];

function computeSigFigs(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const raw = (values.value || "").trim();
  if (!raw) return fail("Enter a value, for example 0.00450 or 123.4.");

  const counted = countSigFigs(raw);
  if (counted === null) {
    return fail(`"${raw}" is not a number. Use digits with an optional decimal point and exponent.`);
  }

  const hasPoint = raw.includes(".");
  const rows: ResultRow[] = [
    { label: "Significant figures", value: String(counted) },
    {
      label: "Rule applied",
      value: hasPoint
        ? "decimal point present — every digit from the first non-zero onwards counts, including trailing zeros"
        : "no decimal point — trailing zeros are not significant",
    },
  ];

  const target = (values.sigFigs || "").trim() === "" ? Number.NaN : num(values.sigFigs);
  if (Number.isFinite(target)) {
    if (!Number.isInteger(target) || target < 1 || target > 15) {
      rows.push({ label: "Rounded value", value: "— enter between 1 and 15 significant figures" });
    } else {
      const rounded = roundToSigFigs(raw, target);
      rows.push({
        label: `Rounded to ${target} significant figure${target === 1 ? "" : "s"}`,
        value: rounded ?? "—",
        hint: "trailing zeros are kept so the precision is visible",
      });
      if (rounded !== null) {
        const after = countSigFigs(rounded);
        rows.push({
          label: "Significant figures in the rounded value",
          value: after === null ? "—" : String(after),
        });
      }
    }
  }

  return ok(rows);
}

export default function SignificantFiguresCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ value: "0.00450", sigFigs: "2" }}
      compute={computeSigFigs}
      resultLabel="Significant figures"
      footnote="The count follows the usual teaching rule and the result says which branch was used: with a decimal point, every digit from the first non-zero onwards is significant and trailing zeros count (1.2300 has five); without a decimal point, trailing zeros are not significant (1200 has two). Rounding is done on the digit string, not with toPrecision, so the trailing zeros that carry the precision are kept. Measurement uncertainty is a different question and is not assessed here."
    />
  );
}
