"use client";

/**
 * JSON Schema Validator — validates a JSON document against a JSON Schema
 * subset and prints the failing path for every problem.
 */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import {
  issuesToText,
  parseJsonInput,
  validateJsonSchema,
} from "@/lib/tools-kit/json-schema";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE_SCHEMA = `{
  "type": "object",
  "required": ["name", "price"],
  "properties": {
    "name": { "type": "string", "minLength": 1 },
    "price": { "type": "number", "minimum": 0 },
    "tags": { "type": "array", "items": { "type": "string" }, "uniqueItems": true }
  }
}`;

export default function JsonSchemaValidatorTool() {
  const [schemaText, setSchemaText] = useState(SAMPLE_SCHEMA);

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");

    const instance = parseJsonInput(input, "document");
    if (!instance.ok) return fail(instance.message);

    const schema = parseJsonInput(schemaText, "schema");
    if (!schema.ok) return fail(schema.message);

    if (typeof schema.value !== "object" || schema.value === null || Array.isArray(schema.value)) {
      return fail("The schema must be a JSON object such as {\"type\":\"object\"}.");
    }

    const result = validateJsonSchema(instance.value, schema.value);
    if (result.valid) {
      return ok(`Valid — no problems found across ${result.checked} checked node(s).`);
    }

    const header = `${result.issues.length} problem(s) found across ${result.checked} checked node(s):`;
    return ok(`${header}\n\n${issuesToText(result.issues)}`);
  };

  return (
    <DualTextShell
      inputLabel="JSON document"
      outputLabel="Validation report"
      inputPlaceholder={'{\n  "name": "Widget",\n  "price": 12.5\n}'}
      initialInput=""
      onRun={run}
      runLabel="Validate"
      downloadName="validation-report.txt"
      options={
        <div className="space-y-2">
          <label htmlFor="jsv-schema" className="block text-sm font-medium">
            JSON Schema
          </label>
          <textarea
            id="jsv-schema"
            value={schemaText}
            rows={10}
            spellCheck={false}
            onChange={(event) => setSchemaText(event.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs leading-relaxed"
          />
          <p className="text-xs text-muted-foreground">
            Supported keywords: type, enum, const, required, properties, additionalProperties, items,
            pattern, minLength, maxLength, minimum, maximum, exclusiveMinimum, exclusiveMaximum,
            multipleOf, minItems, maxItems, uniqueItems, allOf, anyOf, oneOf, not, and local $ref
            (only #/definitions and #/$defs). Semantic format checks (email, date, uri) are not
            evaluated.
          </p>
        </div>
      }
    />
  );
}
