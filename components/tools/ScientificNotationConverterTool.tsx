"use client";

/**
 * Scientific Notation Converter — decimal ⇄ scientific ⇄ E notation, parsed as
 * a string so trailing digits are not lost to floating point.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { parseScientific, toScientific } from "@/lib/tools-kit/math-number";
import { ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  {
    kind: "text",
    key: "value",
    label: "Number",
    placeholder: "602000000000000000000000",
    hint: "Decimal, scientific (6.02 × 10^23) or E notation (6.02e23) — any of them is accepted.",
  },
  {
    kind: "number",
    key: "digits",
    label: "Significant digits to show",
    placeholder: "6",
    min: 1,
    max: 15,
    step: 1,
  },
];

function computeScientific(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const raw = (values.value || "").trim();
  const parsed = parseScientific(raw);
  if (!parsed.ok) return parsed;

  const digits = num(values.digits, 6);
  if (!Number.isFinite(digits) || digits < 1 || digits > 15) {
    return ok<ResultRow[]>([
      { label: "Value", value: parsed.value.value.toString() },
      { label: "Note", value: "Enter between 1 and 15 significant digits." },
    ]);
  }

  const form = toScientific(parsed.value.value, digits);
  const plain = parsed.value.value.toString();

  return ok<ResultRow[]>([
    { label: "Scientific notation", value: form.display },
    { label: "E notation", value: form.eNotation },
    { label: "Plain decimal", value: plain, hint: "as JavaScript prints the double" },
    { label: "Mantissa", value: form.mantissa },
    { label: "Exponent", value: String(form.exponent) },
    { label: "Parsed from your input", value: `${parsed.value.mantissa} × 10^${parsed.value.exponent}` },
    {
      label: "Precision note",
      value:
        raw.replace(/[^0-9]/g, "").length > 15
          ? "more than 15 significant digits — the double cannot hold them all exactly"
          : "within double precision (15–17 significant digits)",
      hint: fmt(digits, 0) + " digits requested",
    },
  ]);
}

export default function ScientificNotationConverterTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ value: "602000000000000000000000", digits: "6" }}
      compute={computeScientific}
      resultLabel="Conversions"
      footnote="The input is parsed as a string — the mantissa and exponent are split by pattern rather than by Number(), so a long decimal keeps all its digits for display. The output goes through toExponential, which is why the precision note exists: JavaScript numbers are doubles and hold roughly 15–17 significant digits, so anything longer than that cannot be represented exactly."
    />
  );
}
