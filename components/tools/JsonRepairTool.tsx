"use client";

/**
 * JSON Repair — fix the usual breakage (comments, single quotes, trailing
 * commas, unquoted keys, Python literals, truncation) and print the list of
 * changes so nothing happens behind your back.
 */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import {
  formatRepaired,
  repairJson,
  type RepairResult,
} from "@/lib/tools-kit/json-repair";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

function repair(input: string): RepairResult | null {
  if (!input.trim()) return null;
  const result = repairJson(input);
  return result.ok ? result.value : null;
}

export default function JsonRepairTool() {
  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const result = repairJson(input);
    if (!result.ok) return fail(result.issues[0].message);
    const { text, valid, error } = result.value;
    if (!valid) {
      return fail(error ?? "This input could not be repaired into valid JSON.");
    }
    return ok(formatRepaired(result.value));
  };

  return (
    <DualTextShell
      inputLabel="Broken JSON"
      outputLabel="Repaired JSON"
      inputPlaceholder={"{\n  // comment\n  'name': 'Widget',\n  active: True,\n}"}
      initialInput=""
      onRun={run}
      runLabel="Repair"
      downloadName="repaired.json"
      downloadMime="application/json"
      options={
        <p className="text-xs text-muted-foreground">
          Repairs applied: comments removed, single quotes and smart quotes converted, unquoted keys
          quoted, trailing commas dropped, True/False/None mapped to true/false/null, raw newlines
          escaped, a JSONP wrapper stripped, and a truncated tail closed. Key order and values are
          never changed.
        </p>
      }
      derive={(input) => {
        const result = repair(input);
        if (!result) return null;
        if (result.fixes.length === 0) {
          return (
            <p className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
              Nothing needed repairing — this input already parses as JSON.
            </p>
          );
        }
        return (
          <div className="rounded-md border bg-muted/20 px-3 py-2">
            <p className="mb-1 text-sm font-medium">
              {result.fixes.length} repair{result.fixes.length === 1 ? "" : "s"} applied
            </p>
            <ul className="space-y-1 text-xs text-muted-foreground">
              {result.fixes.map((fix, index) => (
                <li key={index}>· {fix}</li>
              ))}
            </ul>
          </div>
        );
      }}
    />
  );
}
