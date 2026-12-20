"use client";

/**
 * Truth Table Generator — build a table for a Boolean expression and classify
 * it as a tautology, a contradiction or merely satisfiable.
 */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import {
  MAX_VARIABLES,
  buildTable,
  classify,
  parseBoolean,
  renderTable,
} from "@/lib/tools-kit/logic-truth-table";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE = "p and (q or not r)";

export default function TruthTableGeneratorTool() {
  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const parsed = parseBoolean(input);
    if (!parsed.ok) return fail(parsed.issues[0].message);

    const { vars, ast } = parsed.value;
    const rows = buildTable(vars, ast);
    const table = renderTable(vars, rows, "f");
    const kind = classify(rows);

    return ok(
      [
        `Expression: ${input.trim()}`,
        `Variables: ${vars.join(", ") || "none"}`,
        `Rows: ${rows.length}`,
        `Classification: ${kind}`,
        "",
        table,
        "",
        "T = true, F = false. Operators: not/¬, and/∧, or/∨, xor/⊕, implies/→, iff/↔.",
      ].join("\n")
    );
  };

  return (
    <DualTextShell
      inputLabel="Boolean expression"
      outputLabel="Truth table"
      inputPlaceholder={SAMPLE}
      initialInput=""
      onRun={run}
      runLabel="Build table"
      downloadName="truth-table.txt"
      options={
        <p className="text-xs text-muted-foreground">
          Use symbols or words: <span className="font-mono">¬ ! ~ not</span>, <span className="font-mono">∧ &amp;&amp; &amp; and</span>,{" "}
          <span className="font-mono">∨ || | or</span>, <span className="font-mono">⊕ ^ xor</span>,{" "}
          <span className="font-mono">→ -&gt; implies</span>, <span className="font-mono">↔ &lt;-&gt; iff</span>. Precedence is
          not &gt; and &gt; or/xor &gt; implies &gt; iff, so brackets are rarely needed but always allowed. Variables are
          single letters, up to {MAX_VARIABLES}.
        </p>
      }
      footer={
        <p className="text-sm text-muted-foreground">
          A table of at most 256 rows (8 variables). This is propositional logic only — no quantifiers, no
          predicates and no arithmetic comparisons, so <span className="font-mono">x &gt; 2</span> is not an
          expression it understands. Unknown words are reported rather than treated as variables.
        </p>
      }
    />
  );
}
