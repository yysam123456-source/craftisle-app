"use client";

/**
 * GPA Calculator — letter grades or percentages with credit hours, on the
 * standard 4.0 scale. Only the two published tables are offered.
 */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { mean } from "@/lib/tools-kit/math-stats";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

/** Standard 4.0 letter-grade table. */
const LETTER_POINTS: Record<string, number> = {
  "A+": 4.0,
  A: 4.0,
  "A-": 3.7,
  "B+": 3.3,
  B: 3.0,
  "B-": 2.7,
  "C+": 2.3,
  C: 2.0,
  "C-": 1.7,
  "D+": 1.3,
  D: 1.0,
  "D-": 0.7,
  F: 0.0,
};

/** Percentage → 4.0 conversion table (the common US college banding). */
function percentToPoints(percent: number): number {
  if (percent >= 93) return 4.0;
  if (percent >= 90) return 3.7;
  if (percent >= 87) return 3.3;
  if (percent >= 83) return 3.0;
  if (percent >= 80) return 2.7;
  if (percent >= 77) return 2.3;
  if (percent >= 73) return 2.0;
  if (percent >= 70) return 1.7;
  if (percent >= 67) return 1.3;
  if (percent >= 60) return 1.0;
  return 0;
}

const SAMPLE = "3 A\n4 B+\n3 A-\n2 C";

export default function GpaCalculatorTool() {
  const [scale, setScale] = useState<"letter" | "percent">("letter");

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");

    const rows: { credits: number; label: string; points: number }[] = [];
    const lines = input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);

    for (const line of lines) {
      const parts = line.split(/[\s,;]+/).filter(Boolean);
      if (parts.length < 2) {
        return fail(`"${line}" needs two columns: credit hours and a grade, for example 3 A-`);
      }
      const credits = num(parts[0]);
      if (!Number.isFinite(credits) || credits <= 0) {
        return fail(`"${parts[0]}" is not a credit value. The first column must be credit hours above 0.`);
      }
      const gradeText = parts.slice(1).join(" ").toUpperCase();

      let points: number;
      if (scale === "percent" || /^\d+(\.\d+)?$/.test(gradeText)) {
        const percent = num(gradeText);
        if (!Number.isFinite(percent)) {
          return fail(`"${gradeText}" is not a percentage. Use a number like 87 or switch the scale to letters.`);
        }
        if (percent < 0 || percent > 100) return fail(`"${gradeText}" is outside the 0–100 range.`);
        points = percentToPoints(percent);
      } else {
        const found = LETTER_POINTS[gradeText];
        if (found === undefined) {
          return fail(`"${gradeText}" is not a letter grade this table knows. Accepted: A+ A A- B+ B B- C+ C C- D+ D D- F.`);
        }
        points = found;
      }
      rows.push({ credits, label: gradeText, points });
    }

    if (rows.length === 0) return fail("Add one course per line, for example: 3 A-");

    const totalCredits = rows.reduce((sum, row) => sum + row.credits, 0);
    const weighted = rows.reduce((sum, row) => sum + row.credits * row.points, 0) / totalCredits;
    const simple = mean(rows.map((row) => row.points));

    const width = Math.max(...rows.map((row) => row.label.length)) + 2;
    const table = rows
      .map((row) => `${row.label.padEnd(width)}${fmt(row.credits, 1).padStart(5)} cr   ${fmt(row.points, 2).padStart(4)} pts   ${fmt(row.credits * row.points, 2).padStart(7)} quality`)
      .join("\n");

    return ok(
      [
        `Weighted GPA: ${fmt(weighted, 3)}`,
        `Unweighted mean of the grade points: ${fmt(simple, 3)}`,
        `Total credit hours: ${fmt(totalCredits, 2)}`,
        `Total quality points: ${fmt(weighted * totalCredits, 2)}`,
        "",
        "grade  credits  points  quality points",
        table,
      ].join("\n")
    );
  };

  return (
    <DualTextShell
      inputLabel="Courses — one per line as: credits grade"
      outputLabel="GPA report"
      inputPlaceholder={SAMPLE}
      initialInput=""
      onRun={run}
      runLabel="Calculate GPA"
      downloadName="gpa-report.txt"
      options={
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <label htmlFor="gpa-scale" className="block text-sm font-medium">
              Grade scale
            </label>
            <select
              id="gpa-scale"
              value={scale}
              onChange={(event) => setScale(event.target.value === "percent" ? "percent" : "letter")}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="letter">Letter grades (A, A−, B+ …)</option>
              <option value="percent">Percentages (0–100)</option>
            </select>
          </div>
          <p className="text-xs text-muted-foreground">
            Letter table: A+/A 4.0, A− 3.7, B+ 3.3, B 3.0, B− 2.7, C+ 2.3, C 2.0, C− 1.7, D+ 1.3, D 1.0,
            D− 0.7, F 0. Percent banding: 93+ = 4.0, 90 = 3.7, 87 = 3.3, 83 = 3.0, 80 = 2.7, 77 = 2.3, 73 = 2.0,
            70 = 1.7, 67 = 1.3, 60 = 1.0, below 60 = 0.
          </p>
        </div>
      }
      footer={
        <p className="text-sm text-muted-foreground">
          Only these two published tables are offered. Universities differ on plus/minus weights, on
          whether a pass counts, and on how retakes are averaged — this tool does not claim to match
          any particular institution.
        </p>
      }
    />
  );
}
