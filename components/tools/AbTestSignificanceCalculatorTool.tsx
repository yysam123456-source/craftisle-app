"use client";

/**
 * A/B Test Significance Calculator — two-proportion z-test with a confidence
 * interval on the absolute difference.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt } from "@/lib/tools-kit/format";
import { twoProportionZTest } from "@/lib/tools-kit/math-stats";
import { ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";
import { num } from "@/lib/tools-kit/format";

const FIELDS: FieldSpec[] = [
  { kind: "number", key: "aN", label: "Variant A — visitors", placeholder: "1000", min: 1 },
  { kind: "number", key: "aConv", label: "Variant A — conversions", placeholder: "100", min: 0 },
  { kind: "number", key: "bN", label: "Variant B — visitors", placeholder: "1000", min: 1 },
  { kind: "number", key: "bConv", label: "Variant B — conversions", placeholder: "130", min: 0 },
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
];

function computeAbTest(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const result = twoProportionZTest({
    aN: num(values.aN),
    aConv: num(values.aConv),
    bN: num(values.bN),
    bConv: num(values.bConv),
    confidence: num(values.confidence, 0.95),
  });
  if (!result.ok) return result;

  const r = result.value;
  const rows: ResultRow[] = [
    { label: "Conversion rate A", value: `${fmt(r.pA * 100, 3)}%` },
    { label: "Conversion rate B", value: `${fmt(r.pB * 100, 3)}%` },
    { label: "Absolute difference (B − A)", value: `${fmt(r.diff * 100, 3)} percentage points` },
    {
      label: "Relative lift",
      value: Number.isFinite(r.lift) ? `${fmt(r.lift * 100, 2)}%` : "— (variant A has no conversions)",
    },
    { label: "Pooled proportion", value: fmt(r.pooled, 5) },
    { label: "Pooled standard error", value: fmt(r.se, 5) },
    { label: "z statistic", value: fmt(r.z, 4) },
    { label: "Two-sided p-value", value: fmt(r.pValue, 5) },
    {
      label: `${fmt(r.confidence * 100, 0)}% confidence interval for the difference`,
      value: `${fmt(r.ciLow * 100, 3)} to ${fmt(r.ciHigh * 100, 3)} percentage points`,
      hint: "unpooled standard error, the usual convention",
    },
    {
      label: "Verdict",
      value: r.significant
        ? `Significant at ${fmt((1 - r.confidence) * 100, 0)}% — |z| = ${fmt(Math.abs(r.z), 3)} exceeds ${fmt(r.zCrit, 3)}`
        : `Not significant at ${fmt((1 - r.confidence) * 100, 0)}% — |z| = ${fmt(Math.abs(r.z), 3)} is below ${fmt(r.zCrit, 3)}`,
    },
  ];
  return ok(rows);
}

export default function AbTestSignificanceCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ confidence: "0.95", aN: "1000", bN: "1000" }}
      compute={computeAbTest}
      resultLabel="Significance test"
      footnote="This is a two-proportion z-test with a pooled standard error for the statistic and an unpooled one for the confidence interval. It does not run a power analysis, does not correct for peeking at the results, and is not a Bayesian or sequential test."
    />
  );
}
