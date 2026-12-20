"use client";

/**
 * Permutation & Combination Calculator — exact BigInt counts with the formulas
 * written out.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { bigIntSummary, combinations, factorial, permutations } from "@/lib/tools-kit/math-number";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  { kind: "number", key: "n", label: "n — how many to choose from", placeholder: "10", min: 0, step: 1 },
  { kind: "number", key: "r", label: "r — how many you choose", placeholder: "3", min: 0, step: 1 },
];

/** Show a BigInt in full up to 30 digits, otherwise as a scientific summary. */
function describe(value: bigint | null, label: string, empty: string): ResultRow {
  if (value === null) return { label, value: empty };
  const summary = bigIntSummary(value);
  if (summary.digits <= 30) return { label, value: summary.full };
  return {
    label,
    value: summary.scientific,
    hint: `${summary.digits} digits in total — shown in scientific notation above 30 digits`,
  };
}

function computePermutations(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const n = num(values.n);
  const r = num(values.r);
  if (!Number.isFinite(n) || !Number.isFinite(r) || !Number.isInteger(n) || !Number.isInteger(r)) {
    return fail("n and r must both be whole numbers.");
  }
  if (n < 0 || r < 0) return fail("n and r cannot be negative.");
  if (r > n) {
    return fail(`r (${fmt(r, 0)}) cannot be larger than n (${fmt(n, 0)}) — you cannot choose more items than you have.`);
  }
  if (n > 1000) {
    return fail("n is capped at 1000 here: above that the exact factorial has thousands of digits and the result stops being useful.");
  }

  const perm = permutations(n, r);
  const comb = combinations(n, r);
  const fact = factorial(n);

  const rows: ResultRow[] = [
    describe(perm, `Permutations P(${fmt(n, 0)}, ${fmt(r, 0)})`, "—"),
    { label: "Formula for permutations", value: `n! / (n − r)! = ${fmt(n, 0)}! / ${fmt(n - r, 0)}!` },
    describe(comb, `Combinations C(${fmt(n, 0)}, ${fmt(r, 0)})`, "—"),
    { label: "Formula for combinations", value: `n! / (r!(n − r)!)` },
    describe(fact, `${fmt(n, 0)}!`, "—"),
  ];

  if (r <= n) {
    rows.push({
      label: "Ratio P ÷ C",
      value: `${fmt(r, 0)}! = ${(() => {
        const f = factorial(r);
        if (f === null) return "—";
        const summary = bigIntSummary(f);
        return summary.digits <= 30 ? summary.full : summary.scientific;
      })()}`,
      hint: "orderings multiply the combination count by r!",
    });
  }

  return ok(rows);
}

export default function PermutationCombinationCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ n: "10", r: "3" }}
      compute={computePermutations}
      resultLabel="Counts"
      footnote="Both counts are computed with BigInt, so they are exact — P(52,5) and C(52,5) come out to the last digit rather than a rounded double. Results longer than 30 digits are shown in scientific notation with the digit count, and n is capped at 1000 because beyond that the exact number stops being readable. Order matters for permutations, not for combinations, which is why P is always the larger of the two."
    />
  );
}
