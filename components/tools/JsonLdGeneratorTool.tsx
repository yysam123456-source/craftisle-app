"use client";

/**
 * JSON-LD Generator — pick a schema.org type, fill the `key: value` block and
 * get a ready-to-paste structured-data snippet.
 */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import {
  buildJsonLd,
  JSONLD_TEMPLATES,
  templateFor,
  templateText,
  wrapScriptTag,
  type JsonLdKind,
} from "@/lib/tools-kit/jsonld";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function JsonLdGeneratorTool() {
  const [kind, setKind] = useState<JsonLdKind>("Article");
  const [withScriptTag, setWithScriptTag] = useState(true);

  const template = templateFor(kind);

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const result = buildJsonLd(kind, input);
    if (!result.ok) return fail(result.issues[0].message);
    return ok(withScriptTag ? wrapScriptTag(result.value.json) : result.value.json);
  };

  return (
    <DualTextShell
      key={`${kind}-${withScriptTag ? "tag" : "raw"}`}
      inputLabel={`${kind} fields`}
      outputLabel="JSON-LD"
      initialInput={templateText(kind)}
      onRun={run}
      runLabel="Generate JSON-LD"
      downloadName={`${kind.toLowerCase()}-jsonld.json`}
      downloadMime="application/json"
      options={
        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-1.5">
              <label htmlFor="jld-kind" className="block text-sm font-medium">
                Schema type
              </label>
              <select
                id="jld-kind"
                value={kind}
                onChange={(event) => setKind(event.target.value as JsonLdKind)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                {JSONLD_TEMPLATES.map((entry) => (
                  <option key={entry.kind} value={entry.kind}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={withScriptTag}
                onChange={(event) => setWithScriptTag(event.target.checked)}
              />
              Wrap in a script tag
            </label>
          </div>
          <p className="text-xs text-muted-foreground">
            Accepted keys:{" "}
            {template.fields
              .map((field) => `${field.key}${field.required ? "*" : ""}`)
              .join(", ")}
            . Fields marked * are required for a valid rich result. Changing the schema type reloads
            its template; multi-line values may continue on the following lines.
          </p>
        </div>
      }
      footer={(output) => {
        if (!output) return null;
        const required = template.fields.filter((field) => field.required).map((field) => field.label);
        return (
          <p className="text-sm text-muted-foreground">
            Required fields for {template.label}: {required.join(", ")}. Any key you leave empty is
            simply omitted from the output, so an incomplete block still produces valid JSON.
          </p>
        );
      }}
    />
  );
}
