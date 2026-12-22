"use client";

/** JSON Schema Example Generator — builds a sample value from a schema. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { parseJsonInput } from "@/lib/tools-kit/json-schema";
import { schemaExample, type Schema } from "@/lib/tools-kit/json-schema-infer";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE_SCHEMA = `{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "required": ["id", "email", "roles"],
  "properties": {
    "id": { "type": "integer", "minimum": 1 },
    "email": { "type": "string", "format": "email" },
    "plan": { "type": "string", "enum": ["free", "pro"] },
    "roles": { "type": "array", "items": { "type": "string" } },
    "address": {
      "type": "object",
      "properties": { "city": { "type": "string", "default": "Fuzhou" } }
    },
    "created": { "type": "string", "format": "date-time" }
  }
}`;

export default function JsonSchemaExampleGeneratorTool() {
  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const parsed = parseJsonInput(input, "schema");
    if (!parsed.ok) return fail(parsed.message);
    if (typeof parsed.value !== "object" || parsed.value === null || Array.isArray(parsed.value)) {
      return fail("The schema must be a JSON object.");
    }
    try {
      const example = schemaExample(parsed.value as Schema);
      return ok(JSON.stringify(example, null, 2));
    } catch (error) {
      return fail(error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <DualTextShell
      inputLabel="JSON Schema"
      outputLabel="Example instance"
      inputPlaceholder={SAMPLE_SCHEMA}
      initialInput={SAMPLE_SCHEMA}
      onRun={run}
      runLabel="Generate example"
      downloadName="example.json"
      downloadMime="application/json;charset=utf-8"
      rows={16}
      options={
        <p className="text-xs text-muted-foreground">
          Precedence per node: <code>const</code> → <code>default</code> → <code>examples[0]</code> →{" "}
          <code>enum[0]</code> → the first <code>oneOf</code>/<code>anyOf</code> branch → a typed placeholder.
          <code>$ref</code> resolves inside the same document; local <code>#/definitions</code> and{" "}
          <code>#/$defs</code> both work. Formats get recognizable values (email, uuid, date-time,
          ipv4, uri, hostname).
        </p>
      }
    />
  );
}
