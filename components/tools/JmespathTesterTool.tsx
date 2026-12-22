"use client";

/** JMESPath tester — prints the result of an expression against a JSON document. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { parseJsonInput } from "@/lib/tools-kit/json-schema";
import { JMESPATH_NOTES, runJmespath } from "@/lib/tools-kit/jmespath";
import type { Json } from "@/lib/tools-kit/json-pointer";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE_DOC = `{
  "reservations": [
    { "id": 1, "state": "active", "name": "Ada", "price": 8.95, "tags": ["a", "b"] },
    { "id": 2, "state": "cancelled", "name": "Bob", "price": 45, "tags": [] },
    { "id": 3, "state": "active", "name": "Cid", "price": 12, "tags": ["c"] }
  ],
  "meta": { "count": 3, "owner": "ops" }
}`;

const EXAMPLES = [
  "reservations[?state=='active'].name",
  "reservations[*].name",
  "reservations[?price > `10`].id",
  "length(reservations)",
  "meta.[count, owner]",
];

export default function JmespathTesterTool() {
  const [expression, setExpression] = useState("reservations[?state=='active'].name");

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const parsed = parseJsonInput(input, "document");
    if (!parsed.ok) return fail(parsed.message);
    const result = runJmespath(parsed.value as Json, expression);
    if (!result.ok) return fail(result.issues[0].message);
    return ok(JSON.stringify(result.value, null, 2));
  };

  return (
    <DualTextShell
      inputLabel="JSON document"
      outputLabel="Result"
      initialInput={SAMPLE_DOC}
      onRun={run}
      runLabel="Run expression"
      downloadName="result.json"
      downloadMime="application/json;charset=utf-8"
      rows={14}
      options={
        <div className="space-y-3">
          <div className="space-y-1">
            <label htmlFor="jmespath-expression" className="text-sm font-medium">
              JMESPath expression
            </label>
            <input
              id="jmespath-expression"
              value={expression}
              onChange={(event) => setExpression(event.target.value)}
              spellCheck={false}
              className="w-full rounded-md border bg-background px-3 py-2 font-mono text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => setExpression(example)}
                className="rounded-full border px-2.5 py-1 font-mono text-xs text-muted-foreground hover:border-primary hover:text-primary"
              >
                {example}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">{JMESPATH_NOTES[4]}</p>
        </div>
      }
    />
  );
}
