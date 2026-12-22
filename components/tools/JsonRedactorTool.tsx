"use client";

/** JSON Redactor — masks, labels or hashes secrets by key name, keeping the shape. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { parseJsonInput } from "@/lib/tools-kit/json-schema";
import {
  DEFAULT_SECRET_KEYS,
  JSON_REDACT_NOTES,
  redactJson,
  type Json,
  type RedactMode,
} from "@/lib/tools-kit/json-redactor";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE_DOC = `{
  "user": {
    "id": 42,
    "email": "ada@example.com",
    "password": "hunter2-but-longer",
    "apiKey": "sk_live_9f8e7d6c5b4a"
  },
  "sessions": [
    { "sessionId": "abc123", "expires": "2026-12-23T00:00:00Z" }
  ]
}`;

const MODE_LABELS: Record<RedactMode, string> = {
  label: "Same label",
  mask: "Keep last characters",
  hash: "SHA-256 prefix",
};

export default function JsonRedactorTool() {
  const [keysText, setKeysText] = useState(DEFAULT_SECRET_KEYS.join(", "));
  const [mode, setMode] = useState<RedactMode>("label");
  const [label, setLabel] = useState("[redacted]");

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const parsed = parseJsonInput(input, "document");
    if (!parsed.ok) return fail(parsed.message);

    const keys = keysText
      .split(/[,\n]/)
      .map((key) => key.trim())
      .filter(Boolean);
    if (keys.length === 0) return fail("Add at least one key name to redact, or paste the default list back.");

    const report = redactJson(parsed.value as Json, { keys, mode, label });
    const summary =
      report.hits.length === 0
        ? "\n\n/* no matching keys in this document */"
        : `\n\n/* ${report.hits.length} value(s) redacted\n${Object.entries(report.byKey)
            .map(([key, count]) => `${key}: ${count}`)
            .join("\n")} */`;
    return ok(`${JSON.stringify(report.value, null, 2)}${summary}`);
  };

  return (
    <DualTextShell
      inputLabel="JSON document with secrets"
      outputLabel="Redacted JSON"
      inputPlaceholder={SAMPLE_DOC}
      initialInput={SAMPLE_DOC}
      onRun={run}
      runLabel="Redact"
      downloadName="redacted.json"
      downloadMime="application/json;charset=utf-8"
      rows={14}
      options={
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr]">
            <div className="space-y-1.5">
              <label htmlFor="jr-mode" className="block text-sm font-medium">
                Replacement
              </label>
              <select
                id="jr-mode"
                value={mode}
                onChange={(event) => setMode(event.target.value as RedactMode)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {(Object.keys(MODE_LABELS) as RedactMode[]).map((value) => (
                  <option key={value} value={value}>
                    {MODE_LABELS[value]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="jr-label" className="block text-sm font-medium">
                Label (used by “Same label”)
              </label>
              <input
                id="jr-label"
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="jr-keys" className="block text-sm font-medium">
              Keys to redact (comma or newline separated, any depth)
            </label>
            <textarea
              id="jr-keys"
              value={keysText}
              rows={4}
              spellCheck={false}
              onChange={(event) => setKeysText(event.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setKeysText(DEFAULT_SECRET_KEYS.join(", "))}
                className="rounded-full border px-2.5 py-1 text-[11px] text-muted-foreground hover:bg-muted"
              >
                Reset to the default secret list
              </button>
              <button
                type="button"
                onClick={() => setKeysText([...DEFAULT_SECRET_KEYS, "email", "phone", "address"].join(", "))}
                className="rounded-full border px-2.5 py-1 text-[11px] text-muted-foreground hover:bg-muted"
              >
                Add personal data (email, phone, address)
              </button>
            </div>
          </div>
        </div>
      }
      footer={
        <ul className="space-y-1 text-xs text-muted-foreground">
          {JSON_REDACT_NOTES.map((note) => (
            <li key={note}>• {note}</li>
          ))}
        </ul>
      }
    />
  );
}
