"use client";

/**
 * Weighted Average Calculator — one row per value/weight pair, with the
 * contribution of each row shown.
 */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { mean } from "@/lib/tools-kit/math-stats";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE = "85 30\n92 20\n78 50";

export default function WeightedAverageCalculatorTool() {
  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");

    const rows: { value: number; weight: number }[] = [];
    const lines = input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);

    for (const line of lines) {
      const parts = line.split(/[\s,;]+/).filter(Boolean);
      if (parts.length < 2) {
        return fail(`"${line}" needs a value and a weight, for example 85 30`);
      }
      const value = num(parts[0]);
      const weight = num(parts[1]);
      if (!Number.isFinite(value)) return fail(`"${parts[0]}" is not a number.`);
      if (!Number.isFinite(weight)) return fail(`"${parts[1]}" is not a number.`);
      if (weight < 0) return fail("Weights cannot be negative — that would invert the ranking.");
      rows.push({ value, weight });
    }

    if (rows.length === 0) return fail("Add at least one row as: value weight");
    const totalWeight = rows.reduce((sum, row) => sum + row.weight, 0);
    if (totalWeight === 0) return fail("All weights are zero, so the weighted average is undefined.");

    const weighted = rows.reduce((sum, row) => sum + row.value * row.weight, 0) / totalWeight;
    const simple = mean(rows.map((row) => row.value));

    const table = rows
      .map((row, index) => {
        const share = (row.weight / totalWeight) * 100;
        return `${String(index + 1).padStart(2)} ${fmt(row.value, 4).padStart(10)} ${fmt(row.weight, 4).padStart(10)} ${fmt(share, 2).padStart(7)}% ${fmt((row.value * row.weight) / totalWeight, 4).padStart(10)}`;
      })
      .join("\n");

    return ok(
      [
        `Weighted average: ${fmt(weighted, 4)}`,
        `Plain (unweighted) mean: ${fmt(simple, 4)}`,
        `Total weight: ${fmt(totalWeight, 4)}`,
        "",
        " #      value     weight   share   contribution",
        table,
      ].join("\n")
    );
  };

  return (
    <DualTextShell
      inputLabel="Value and weight — one row per line"
      outputLabel="Weighted average report"
      inputPlaceholder={SAMPLE}
      initialInput=""
      onRun={run}
      runLabel="Calculate"
      downloadName="weighted-average.txt"
      options={
        <p className="text-xs text-muted-foreground">
          Each line holds a value and its weight, separated by a space or comma. Weights do not have to
          add up to 1 or 100 — they are normalised internally, and the share column shows what each one
          became.
        </p>
      }
      footer={
        <p className="text-sm text-muted-foreground">
          A negative weight fails with a message rather than silently flipping the result. The
          contribution column is value × weight ÷ total weight, so the contributions add up to the
          weighted average — useful for checking which rows move the number.
        </p>
      }
    />
  );
}
