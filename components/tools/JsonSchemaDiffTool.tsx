"use client";

/** JSON Schema diff — old schema on the left, new schema in the options block. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { parseJsonInput } from "@/lib/tools-kit/json-schema";
import { SCHEMA_DIFF_NOTES, diffSchemas, formatSchemaDiff } from "@/lib/tools-kit/schema-diff";
import type { Json } from "@/lib/tools-kit/json-pointer";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const OLD_SCHEMA = `{
  "type": "object",
  "required": ["id", "email"],
  "properties": {
    "id": { "type": "integer", "minimum": 1 },
    "email": { "type": "string", "format": "email" },
    "role": { "type": "string", "enum": ["admin", "user"] },
    "legacy": { "type": "string" }
  },
  "additionalProperties": true
}`;

const NEW_SCHEMA = `{
  "type": "object",
  "required": ["id", "email", "role"],
  "properties": {
    "id": { "type": "number", "minimum": 5 },
    "email": { "type": "string", "format": "email" },
    "role": { "type": "string", "enum": ["admin", "user", "viewer"] },
    "nick": { "type": "string" }
  },
  "additionalProperties": false
}`;

export default function JsonSchemaDiffTool() {
  const [nextSchema, setNextSchema] = useState(NEW_SCHEMA);

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const left = parseJsonInput(input, "old schema");
    if (!left.ok) return fail(left.message);
    const right = parseJsonInput(nextSchema, "new schema");
    if (!right.ok) return fail(right.message);
    const result = diffSchemas(left.value as Json, right.value as Json);
    if (!result.ok) return fail(result.issues[0].message);
    return ok(formatSchemaDiff(result.value));
  };

  return (
    <DualTextShell
      inputLabel="Old schema"
      outputLabel="Change report"
      initialInput={OLD_SCHEMA}
      onRun={run}
      runLabel="Compare schemas"
      downloadName="schema-diff.txt"
      rows={16}
      hideDownload
      options={
        <div className="space-y-2">
          <label htmlFor="schema-new" className="text-sm font-medium">
            New schema
          </label>
          <textarea
            id="schema-new"
            value={nextSchema}
            onChange={(event) => setNextSchema(event.target.value)}
            spellCheck={false}
            rows={14}
            className="w-full rounded-md border bg-background px-3 py-2 font-mono text-xs"
          />
          <p className="text-xs text-muted-foreground">{SCHEMA_DIFF_NOTES[0]}</p>
        </div>
      }
    />
  );
}
