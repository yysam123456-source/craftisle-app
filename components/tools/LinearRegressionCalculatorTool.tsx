"use client";

/**
 * Linear Regression Calculator — least squares for one independent variable,
 * with r², SSE and the fitted equation.
 */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { fmt } from "@/lib/tools-kit/format";
import { linearRegression } from "@/lib/tools-kit/math-stats";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE = "1 2.1\n2 3.9\n3 6.2\n4 7.8\n5 10.1";

export default function LinearRegressionCalculatorTool() {
  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");

    const pairs: { x: number; y: number }[] = [];
    const lines = input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);

    for (const line of lines) {
      const parts = line.split(/[\s,;\t]+/).filter(Boolean);
      if (parts.length !== 2) {
        return fail(`"${line}" needs exactly two numbers: x then y.`);
      }
      const x = Number(parts[0]);
      const y = Number(parts[1]);
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        return fail(`"${line}" contains something that is not a number.`);
      }
      pairs.push({ x, y });
    }

    const result = linearRegression(pairs);
    if (!result.ok) return fail(result.issues[0].message);
    const r = result.value;

    const interceptSign = r.intercept >= 0 ? "+" : "−";
    return ok(
      [
        `Fitted line: y = ${fmt(r.slope, 6)}x ${interceptSign} ${fmt(Math.abs(r.intercept), 6)}`,
        `Slope: ${fmt(r.slope, 6)}`,
        `Intercept: ${fmt(r.intercept, 6)}`,
        `R squared: ${fmt(r.r2, 6)}`,
        `Correlation r: ${fmt(Math.sign(r.slope) * Math.sqrt(Math.max(0, r.r2)), 6)}`,
        `SSE (residual sum of squares): ${fmt(r.sse, 6)}`,
        `SST (total sum of squares): ${fmt(r.sst, 6)}`,
        `Points: ${r.n}`,
        `Mean x: ${fmt(r.meanX, 6)}   Mean y: ${fmt(r.meanY, 6)}`,
        "",
        "Prediction at a given x: plug it into the fitted line above.",
      ].join("\n")
    );
  };

  return (
    <DualTextShell
      inputLabel="Data — one (x, y) pair per line"
      outputLabel="Regression report"
      inputPlaceholder={SAMPLE}
      initialInput=""
      onRun={run}
      runLabel="Fit the line"
      downloadName="regression-report.txt"
      options={
        <p className="text-xs text-muted-foreground">
          Two numbers per line, separated by a space, comma or tab: x first, then y. You need at least two
          points, and the x values cannot all be identical — a vertical cloud has no slope to fit.
        </p>
      }
      footer={
        <p className="text-sm text-muted-foreground">
          Ordinary least squares for a single independent variable: slope = Σ(x−x̄)(y−ȳ) / Σ(x−x̄)², with r² = 1 −
          SSE/SST. There is no multiple regression, no polynomial fit and no prediction interval, and r² alone
          does not tell you whether the relationship is real — plot the points.
        </p>
      }
    />
  );
}
