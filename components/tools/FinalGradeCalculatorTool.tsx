"use client";

/**
 * Final Grade Calculator — what you need on the final exam, plus the three
 * reference scenarios.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { finalGrade } from "@/lib/tools-kit/math-rate";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  {
    kind: "number",
    key: "current",
    label: "Current grade (%)",
    placeholder: "78",
    min: 0,
    max: 100,
    step: 0.1,
    hint: "Your grade so far, as a percentage of the work already graded.",
  },
  {
    kind: "number",
    key: "weightPct",
    label: "Final exam weight (%)",
    placeholder: "30",
    min: 0,
    max: 100,
    step: 0.1,
  },
  { kind: "number", key: "target", label: "Target final grade (%)", placeholder: "85", min: 0, max: 100, step: 0.1 },
];

function computeFinalGrade(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const current = num(values.current);
  const weightPct = num(values.weightPct);
  const target = num(values.target);

  const result = finalGrade({ current, weightPct, target });
  if (!result.ok) return result;

  const r = result.value;
  if (r.needed > 100 || r.needed <= 0) {
    return ok<ResultRow[]>([
      { label: "Score needed on the final", value: `${fmt(r.needed, 2)}%` },
      { label: "Verdict", value: r.message },
    ]);
  }

  // Three reference points around the target so the answer is a range, not a
  // single number that looks more precise than the inputs.
  const scenario = (label: string, wanted: number) => {
    const outcome = finalGrade({ current, weightPct, target: wanted });
    if (!outcome.ok) return;
    return {
      label: `${label} (${fmt(wanted, 0)}%)`,
      value: outcome.value.needed <= 0
        ? "already secured"
        : outcome.value.needed > 100
          ? `${fmt(outcome.value.needed, 1)}% — not reachable`
          : `${fmt(outcome.value.needed, 2)}% needed on the final`,
    };
  };

  const rows: ResultRow[] = [
    { label: "Score needed on the final", value: `${fmt(r.needed, 2)}%` },
    { label: "Verdict", value: r.message },
  ];
  const passing = scenario("Pass with 60", 60);
  if (passing) rows.push({ ...passing, hint: "minimum pass" });
  const atCurrent = scenario("Hold your current grade", current);
  if (atCurrent) rows.push(atCurrent);
  const atTarget = scenario("Hit your target", target);
  if (atTarget) rows.push(atTarget);

  if (weightPct === 0) return fail("The final exam cannot be worth 0% of the grade.");
  return ok(rows);
}

export default function FinalGradeCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ current: "78", weightPct: "30", target: "85" }}
      compute={computeFinalGrade}
      resultLabel="What you need"
      footnote="The maths is target = current × (1 − weight) + final × weight, solved for the final. It assumes your current grade already covers everything except the exam and that the exam is one single score — extra credit, dropped tests and curved marks are not modelled."
    />
  );
}
