"use client";

/**
 * JSONPath Tester — highlights matches and prints their paths.
 */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { parseJsonInput } from "@/lib/tools-kit/json-schema";
import { JSONPATH_NOTES, queryJsonPath, type Json } from "@/lib/tools-kit/jsonpath";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE_DOC = `{
  "store": {
    "book": [
      { "title": "A", "price": 8.95, "tags": ["poetry"] },
      { "title": "B", "price": 12.99, "tags": [] },
      { "title": "C", "price": 8.99, "tags": ["fiction"] }
    ]
  },
  "expensive": 10
}`;

const SAMPLE_PATH = "$.store.book[?(@.price < 9)].title";

export default function JsonpathTesterTool() {
  const [path, setPath] = useState(SAMPLE_PATH);

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const parsed = parseJsonInput(input, "document");
    if (!parsed.ok) return fail(parsed.message);

    const result = queryJsonPath(parsed.value as Json, path);
    if (!result.ok) return fail(result.error);
    if (result.matches.length === 0) return ok("No match. The path is valid, but nothing in this document satisfies it.");

    const lines = result.matches.map((match) => `${match.path} = ${JSON.stringify(match.value)}`);
    return ok(`${result.matches.length} match${result.matches.length === 1 ? "" : "es"}\n\n${lines.join("\n")}`);
  };

  return (
    <DualTextShell
      inputLabel="JSON document"
      outputLabel="Matches"
      inputPlaceholder='{"store":{"book":[{"title":"A","price":8.95}]}}'
      initialInput={SAMPLE_DOC}
      onRun={run}
      runLabel="Run path"
      downloadName="jsonpath-matches.txt"
      rows={14}
      options={
        <div className="space-y-2">
          <label htmlFor="jpt-path" className="block text-sm font-medium">
            JSONPath
          </label>
          <input
            id="jpt-path"
            value={path}
            spellCheck={false}
            onChange={(event) => setPath(event.target.value)}
            placeholder="$.items[*].name"
            className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-sm"
          />
          <div className="flex flex-wrap gap-1.5">
            {["$..book[*].title", "$.store.book[0:2]", "$..price", "$.store.book[?(@.tags && @.price > 9)]"].map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => setPath(example)}
                className="rounded-full border px-2.5 py-1 font-mono text-[11px] text-muted-foreground hover:bg-muted"
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      }
      footer={
        <ul className="space-y-1 text-xs text-muted-foreground">
          {JSONPATH_NOTES.map((note) => (
            <li key={note}>• {note}</li>
          ))}
        </ul>
      }
    />
  );
}
