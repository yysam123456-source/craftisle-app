"use client";

/** JSON Patch applier — RFC 6902 operations or an RFC 7386 merge patch. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { parseJsonInput } from "@/lib/tools-kit/json-schema";
import { JSON_PATCH_NOTES, applyMergePatch, applyPatch } from "@/lib/tools-kit/json-patch";
import type { Json } from "@/lib/tools-kit/json-pointer";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE_DOC = `{
  "name": "Widget",
  "price": 12.5,
  "tags": ["new"]
}`;

const SAMPLE_PATCH = `[
  { "op": "test", "path": "/name", "value": "Widget" },
  { "op": "replace", "path": "/price", "value": 9.99 },
  { "op": "add", "path": "/tags/-", "value": "sale" },
  { "op": "remove", "path": "/name" }
]`;

export default function JsonPatchApplierTool() {
  const [patchText, setPatchText] = useState(SAMPLE_PATCH);
  const [mode, setMode] = useState<"rfc6902" | "merge">("rfc6902");

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const document = parseJsonInput(input, "document");
    if (!document.ok) return fail(document.message);
    const patch = parseJsonInput(patchText, "patch");
    if (!patch.ok) return fail(patch.message);

    if (mode === "merge") {
      const merged = applyMergePatch(document.value as Json, patch.value as Json);
      return ok(JSON.stringify(merged, null, 2));
    }

    const result = applyPatch(document.value as Json, patch.value);
    if (!result.ok) {
      return fail(`Operation #${result.index + 1} (${result.op} ${result.path}) failed: ${result.error}`);
    }
    const log = result.steps.map((step) => `#${step.index + 1} ${step.op} ${step.path}`).join("\n");
    return ok(`${JSON.stringify(result.value, null, 2)}\n\n/* applied ${result.steps.length} operation(s)\n${log} */`);
  };

  return (
    <DualTextShell
      inputLabel="JSON document"
      outputLabel="Patched document (with an applied-operations comment)"
      inputPlaceholder={'{\n  "name": "Widget",\n  "price": 12.5\n}'}
      initialInput={SAMPLE_DOC}
      onRun={run}
      runLabel="Apply patch"
      downloadName="patched.json"
      downloadMime="application/json;charset=utf-8"
      rows={14}
      options={
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">Patch format</span>
            {(["rfc6902", "merge"] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setMode(value);
                  setPatchText(
                    value === "merge"
                      ? '{\n  "price": 9.99,\n  "name": null,\n  "stock": 5\n}'
                      : SAMPLE_PATCH
                  );
                }}
                className={`rounded-full border px-3 py-1 text-xs ${
                  mode === value ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:bg-muted"
                }`}
              >
                {value === "rfc6902" ? "RFC 6902 operations" : "RFC 7386 merge patch"}
              </button>
            ))}
          </div>
          <label htmlFor="jpa-patch" className="block text-sm font-medium">
            Patch
          </label>
          <textarea
            id="jpa-patch"
            value={patchText}
            rows={9}
            spellCheck={false}
            onChange={(event) => setPatchText(event.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs leading-relaxed"
          />
          <p className="text-xs text-muted-foreground">
            {mode === "merge"
              ? "A merge patch is a plain object: keys you set replace, `null` deletes, nested objects merge recursively."
              : "Operations run in order against a working copy. A failed `test` stops the patch where it broke."}
          </p>
        </div>
      }
      footer={
        <ul className="space-y-1 text-xs text-muted-foreground">
          {JSON_PATCH_NOTES.map((note) => (
            <li key={note}>• {note}</li>
          ))}
        </ul>
      }
    />
  );
}
