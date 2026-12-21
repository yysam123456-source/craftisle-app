"use client";

/** CSS selector specificity with :is()/:where()/:has() rules. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { compareSpecificities } from "@/lib/tools-kit/css-selectors";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function CssSpecificityCalculatorTool() {
  const run = (input: string): ToolOutcome<string> => {
    const selectors = input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (selectors.length === 0) return ok("");
    const outcome = compareSpecificities(selectors);
    if (!outcome.ok) return outcome;
    const lines = ["selector\t(ID, CLASS, TYPE)", ...outcome.value.map((item) => `${item.selector}\t${item.tuple}`)];
    lines.push("", ":where() scores zero; :is() and :has() take the highest-scoring argument.");
    return ok(lines.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="CSS selectors (one per line)"
      outputLabel="Specificity (highest first)"
      inputPlaceholder={"#id .class div\n:is(.a, #b)\n:where(#x) .a"}
      onRun={run}
      runLabel="Score selectors"
      downloadName="specificity.tsv"
      downloadMime="text/tab-separated-values;charset=utf-8"
      footer={() => (
        <p>
          This is a simplified scorer: attribute selectors count as one class, and nested CSS,
          <code> @scope</code> and <code>:nth-child(… of …)</code> are reported as unsupported rather
          than silently mis-scored.
        </p>
      )}
    />
  );
}
