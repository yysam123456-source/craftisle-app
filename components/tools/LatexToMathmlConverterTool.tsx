"use client";

/**
 * LaTeX to MathML Converter — multi-line input, warnings for anything outside
 * the published subset.
 */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { LATEX_SUBSET, latexToMathml } from "@/lib/tools-kit/latex";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE = "\\frac{a}{b} + \\sqrt{x^{2} + y^{2}}";

/** Collect the unrecognised commands across every line of the current input. */
function collectWarnings(input: string): string[] {
  const warnings = new Set<string>();
  for (const line of input.split(/\r?\n/).map((entry) => entry.trim()).filter(Boolean)) {
    const result = latexToMathml(line);
    if (result.ok) result.value.warnings.forEach((warning) => warnings.add(warning));
  }
  return [...warnings];
}

export default function LatexToMathmlConverterTool() {
  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");

    // One detached <math> element per line, so a multi-line paste stays usable.
    const lines = input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const output: string[] = [];

    for (const line of lines) {
      const result = latexToMathml(line);
      if (!result.ok) return fail(result.issues[0].message);
      output.push(result.value.element);
    }

    return ok(output.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="LaTeX (one expression per line)"
      outputLabel="MathML"
      inputPlaceholder={SAMPLE}
      initialInput=""
      onRun={run}
      runLabel="Convert to MathML"
      downloadName="equations.mathml"
      downloadMime="application/mathml+xml"
      options={
        <div className="space-y-1">
          <p className="text-sm font-medium">Supported subset</p>
          <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
            {LATEX_SUBSET.map((entry) => (
              <li key={entry} className="font-mono">
                {entry}
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            No \usepackage, no macro definitions and no packages. Anything unrecognised is written out as
            visible text and reported below rather than dropped.
          </p>
        </div>
      }
      derive={(input) => {
        const warnings = collectWarnings(input);
        if (warnings.length === 0) return null;
        return (
          <div className="space-y-1">
            <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
              {warnings.length} command{warnings.length === 1 ? "" : "s"} not recognised:
            </p>
            <p className="font-mono text-xs">{warnings.join("  ")}</p>
            <p className="text-xs">
              These were emitted as plain text so the MathML still renders. Rewrite them with commands from
              the subset list above.
            </p>
          </div>
        );
      }}
    />
  );
}
