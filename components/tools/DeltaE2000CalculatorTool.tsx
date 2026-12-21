"use client";

/** CIEDE2000 difference for rows of Lab (D65) pairs. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { deltaE2000 } from "@/lib/tools-kit/color-metrics";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function DeltaE2000CalculatorTool() {
  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const lines = input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const output = ["label,targetL,targetA,targetB,measuredL,measuredA,measuredB,deltaE00,verdict"];
    for (let index = 0; index < lines.length; index += 1) {
      const parts = lines[index].split(",").map((part) => part.trim());
      if (parts.length !== 7) {
        return {
          ok: false,
          issues: [{
            message: `Line ${index + 1} needs seven fields: label,target L,a,b,measured L,a,b.`,
            path: `line ${index + 1}`,
          }],
        };
      }
      const values = parts.slice(1).map(Number);
      if (!values.every((value) => Number.isFinite(value)) || values[0] < 0 || values[0] > 100 || values[3] < 0 || values[3] > 100) {
        return { ok: false, issues: [{ message: `Line ${index + 1} has invalid Lab values (L must be 0–100).` }] };
      }
      const target = { L: values[0], a: values[1], b: values[2] };
      const measured = { L: values[3], a: values[4], b: values[5] };
      const delta = deltaE2000(target, measured);
      const verdict = delta < 1 ? "imperceptible" : delta < 2.3 ? "just noticeable" : delta < 5 ? "noticeable" : "clear difference";
      output.push(`${parts[0]},${values.join(",")},${delta.toFixed(4)},${verdict}`);
    }
    return ok(output.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="Lab pairs (CSV: label,target L,a,b,measured L,a,b)"
      outputLabel="ΔE00 report (CSV)"
      inputPlaceholder={"red,53.24,80.09,67.20,54.00,79.00,66.00"}
      onRun={run}
      runLabel="Compute ΔE00"
      downloadName="delta-e-2000.csv"
      downloadMime="text/csv;charset=utf-8"
      footer={() => (
        <p>
          Input must be Lab (D65) — HEX and RGB are not accepted. The CIEDE2000 formula is computed
          numerically; a tolerance of about 1–2.3 is a rule of thumb, not a product specification.
          There is no colour management or gamut conversion.
        </p>
      )}
    />
  );
}
