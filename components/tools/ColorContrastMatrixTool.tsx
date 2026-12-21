"use client";

/** N×N WCAG contrast matrix for a pasted HEX list. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { contrastMatrix } from "@/lib/tools-kit/color-metrics";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function ColorContrastMatrixTool() {
  const run = (input: string): ToolOutcome<string> => {
    const hexes = input.split(/[\s,;]+/).map((part) => part.trim()).filter(Boolean);
    if (hexes.length === 0) return ok("");
    const outcome = contrastMatrix(hexes);
    if (!outcome.ok) return outcome;
    const { colors, pairs } = outcome.value;
    const lines = ["Foreground \\ Background\t" + colors.join("\t")];
    for (let row = 0; row < colors.length; row += 1) {
      const cells = pairs[row].map((pair) => {
        const tag = pair.aaNormal ? "AA" : pair.aaLarge ? "AA-large" : "fail";
        return `${pair.ratio.toFixed(2)} ${tag}`;
      });
      lines.push(`${colors[row]}\t${cells.join("\t")}`);
    }
    lines.push("", "AA = 4.5:1 normal text; AA-large = 3:1 for large text; AAA = 7:1 / 4.5:1.");
    return ok(lines.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="HEX colours (comma, space or line separated)"
      outputLabel="Contrast matrix"
      inputPlaceholder="#000000 #ffffff #336699"
      onRun={run}
      runLabel="Build matrix"
      downloadName="contrast-matrix.tsv"
      downloadMime="text/tab-separated-values;charset=utf-8"
      footer={() => (
        <p>
          Ratios use WCAG 2.1 relative luminance in sRGB. APCA is not included, and transparent
          colours are not accepted — composite them onto a background colour first.
        </p>
      )}
    />
  );
}
