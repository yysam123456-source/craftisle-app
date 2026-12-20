"use client";

/**
 * Scientific Calculator — a hand-written expression evaluator with trig, logs,
 * powers, factorials and implicit multiplication. No maths library is loaded.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { evaluate, formatValue } from "@/lib/tools-kit/expr";
import { fail, ok, type FieldSpec, type ResultRow } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  {
    kind: "text",
    key: "expression",
    label: "Expression",
    placeholder: "e.g. 2 * sin(30) + sqrt(16) - 3!",
    hint: "Supports + - * / ^ % ! ( ), implicit multiplication like 2(3+4), and sin cos tan asin acos atan log ln sqrt abs exp floor ceil round, plus pi and e.",
  },
  {
    kind: "select",
    key: "angleMode",
    label: "Angle unit",
    options: [
      { value: "deg", label: "Degrees" },
      { value: "rad", label: "Radians" },
    ],
    hint: "Applies to sin, cos, tan and their inverses only.",
  },
];

function computeScientific(values: Record<string, string>): ReturnType<typeof ok<ResultRow[]>> {
  const mode = values.angleMode === "rad" ? "rad" : "deg";
  const result = evaluate(values.expression || "", { angleMode: mode });

  if (!result.ok) {
    return fail(
      `${result.error.message}`,
      `column ${result.error.position}`
    );
  }

  return ok<ResultRow[]>([
    { label: "Result", value: formatValue(result.value) },
    { label: "Evaluated expression", value: result.normalized },
    {
      label: "Angle unit",
      value: mode === "deg" ? "Degrees" : "Radians",
    },
  ]);
}

export default function ScientificCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ angleMode: "deg" }}
      compute={computeScientific}
      resultLabel="Result"
      footnote="Missing closing parentheses are added automatically. Errors report the character position that stopped the parser."
    />
  );
}
