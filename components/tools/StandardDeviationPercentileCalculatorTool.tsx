"use client";

/**
 * Standard Deviation & Percentile — full data summary plus the percentile rank
 * of a chosen value.
 */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { parseNumbers, percentileRank, summarize } from "@/lib/tools-kit/math-stats";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE = "12, 15, 14, 10, 18, 21, 13, 16, 15";

export default function StandardDeviationPercentileCalculatorTool() {
  const [population, setPopulation] = useState(false);
  const [valueText, setValueText] = useState("15");

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");

    const parsed = parseNumbers(input);
    if (!parsed.ok) return fail(parsed.issues[0].message);
    const values = parsed.value;
    if (values.length === 0) return fail("Enter at least one number.");
    if (values.length > 100000) return fail("That is more than 100,000 values — split the data set.");

    const summary = summarize(values);
    const sd = population ? summary.sd : summary.sampleSd;
    const variance = sd * sd;
    const mode = population ? "population (÷ n)" : "sample (÷ n − 1)";

    const lines: string[] = [
      `n = ${summary.n}`,
      `Mean = ${fmt(summary.mean, 6)}`,
      `Standard deviation = ${fmt(sd, 6)}   [${mode}]`,
      `Variance = ${fmt(variance, 6)}`,
      "",
      `Minimum = ${fmt(summary.min, 6)}`,
      `Q1 = ${fmt(summary.q1, 6)}`,
      `Median = ${fmt(summary.median, 6)}`,
      `Q3 = ${fmt(summary.q3, 6)}`,
      `Maximum = ${fmt(summary.max, 6)}`,
      `IQR = ${fmt(summary.iqr, 6)}`,
      `Tukey fences = ${fmt(summary.lowerFence, 6)} to ${fmt(summary.upperFence, 6)}`,
      `Outliers = ${summary.outliers.length === 0 ? "none" : summary.outliers.map((v) => fmt(v, 4)).join(", ")}`,
    ];

    const target = num(valueText);
    if (Number.isFinite(target)) {
      lines.push("", `Percentile rank of ${fmt(target, 4)} = ${fmt(percentileRank(values, target), 4)}%`);
      lines.push("  defined as (count below + 0.5 × count equal) / n × 100");
      const z = (target - summary.mean) / (sd || 1);
      lines.push(`  z score = ${fmt(z, 4)}`);
    }

    return ok(lines.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="Data — numbers separated by commas, spaces or new lines"
      outputLabel="Summary"
      inputPlaceholder={SAMPLE}
      initialInput=""
      onRun={run}
      runLabel="Summarise"
      downloadName="statistics-summary.txt"
      options={
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <label htmlFor="sd-value" className="block text-sm font-medium">
              Percentile rank of this value
            </label>
            <input
              id="sd-value"
              type="number"
              step="any"
              value={valueText}
              onChange={(event) => setValueText(event.target.value)}
              className="h-10 w-36 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={population}
              onChange={(event) => setPopulation(event.target.checked)}
            />
            Treat the data as a population (÷ n instead of ÷ n − 1)
          </label>
        </div>
      }
      footer={
        <p className="text-sm text-muted-foreground">
          The percentile rank uses the (count below + 0.5 × count equal) / n × 100 definition, which is the
          one that matches the box plot&apos;s medians and quartiles on this site. Quartiles use linear
          interpolation like Excel QUARTILE.INC. Grouped or frequency-table data is not supported — expand
          it into individual values first.
        </p>
      }
    />
  );
}
