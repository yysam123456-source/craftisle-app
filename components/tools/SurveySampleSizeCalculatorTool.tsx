"use client";

/**
 * Survey Sample Size Calculator — Cochran with the finite-population
 * correction, worst case p = 0.5.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { sampleSize } from "@/lib/tools-kit/math-stats";
import { ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  {
    kind: "select",
    key: "confidence",
    label: "Confidence level",
    options: [
      { value: "0.9", label: "90% (z = 1.645)" },
      { value: "0.95", label: "95% (z = 1.960)" },
      { value: "0.99", label: "99% (z = 2.576)" },
    ],
  },
  {
    kind: "number",
    key: "marginPct",
    label: "Margin of error (± %)",
    placeholder: "5",
    min: 0.1,
    max: 50,
    step: 0.1,
    hint: "Half-width of the confidence interval, in percentage points.",
  },
  {
    kind: "number",
    key: "population",
    label: "Population size (optional)",
    placeholder: "1000",
    min: 1,
    step: 1,
    hint: "Leave empty for an unlimited population. A known population shrinks the required sample.",
  },
];

function computeSampleSize(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const populationRaw = (values.population || "").trim();
  const result = sampleSize({
    confidence: num(values.confidence, 0.95),
    marginPct: num(values.marginPct),
    population: populationRaw === "" ? undefined : num(populationRaw),
  });
  if (!result.ok) return result;

  const r = result.value;
  const rows: ResultRow[] = [
    { label: "Responses needed", value: String(r.n) },
    {
      label: "Uncorrected sample size (n₀)",
      value: String(r.n0),
      hint: "z² · p(1−p) / e²",
    },
    { label: "z for this confidence level", value: fmt(r.z, 6) },
    { label: "Assumed proportion (p)", value: fmt(r.p, 2), hint: "0.5 is the worst case for the formula" },
    { label: "Margin of error", value: `± ${fmt(r.margin, 2)} percentage points` },
  ];

  if (r.corrected && r.population !== null) {
    rows.push({
      label: "Finite population correction",
      value: `${r.n} out of ${fmt(r.population, 0)}`,
      hint: "n = n₀ / (1 + (n₀ − 1)/N)",
    });
    rows.push({
      label: "Share of the population to survey",
      value: `${fmt((r.n / r.population) * 100, 2)}%`,
    });
  }

  return ok(rows);
}

export default function SurveySampleSizeCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ confidence: "0.95", marginPct: "5" }}
      compute={computeSampleSize}
      resultLabel="Required sample size"
      footnote="Cochran's formula with p = 0.5, which is the least favourable case for a proportion and therefore gives the largest sample. It assumes a simple random sample: stratified or cluster sampling need different maths, and any non-response means you must invite more people than the number shown."
    />
  );
}
