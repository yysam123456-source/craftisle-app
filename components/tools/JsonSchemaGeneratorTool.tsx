"use client";

/** JSON Schema Generator — infers a draft-07 schema from one sample or an array of samples. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { parseJsonInput } from "@/lib/tools-kit/json-schema";
import { JSON_SCHEMA_NOTES, inferSchema } from "@/lib/tools-kit/json-schema-infer";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE = `[
  { "id": 1, "email": "ada@example.com", "plan": "free", "created": "2026-01-04T10:00:00Z", "tags": ["a"] },
  { "id": 2, "email": "lin@example.com", "plan": "pro", "created": "2026-02-11T08:30:00Z", "tags": ["a", "b"], "note": null }
]`;

export default function JsonSchemaGeneratorTool() {
  const [treatArrayAsSamples, setTreatArrayAsSamples] = useState(true);

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const parsed = parseJsonInput(input, "sample");
    if (!parsed.ok) return fail(parsed.message);

    const samples = treatArrayAsSamples && Array.isArray(parsed.value) ? parsed.value : [parsed.value];
    const schema = inferSchema(samples as never);
    return ok(JSON.stringify(schema, null, 2));
  };

  return (
    <DualTextShell
      inputLabel="JSON sample (or an array of samples)"
      outputLabel="JSON Schema (draft-07)"
      inputPlaceholder={SAMPLE}
      initialInput={SAMPLE}
      onRun={run}
      runLabel="Generate schema"
      downloadName="schema.json"
      downloadMime="application/json;charset=utf-8"
      rows={14}
      options={
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={treatArrayAsSamples}
              onChange={(event) => setTreatArrayAsSamples(event.target.checked)}
              className="h-4 w-4"
            />
            Treat a top-level array as several samples
          </label>
          <span className="text-xs text-muted-foreground">
            {treatArrayAsSamples
              ? "required = keys present in every sample; differing types become a type list."
              : "A top-level array is read as one array value, so items describe its elements."}
          </span>
        </div>
      }
      footer={
        <ul className="space-y-1 text-xs text-muted-foreground">
          {JSON_SCHEMA_NOTES.map((note) => (
            <li key={note}>• {note}</li>
          ))}
        </ul>
      }
    />
  );
}
