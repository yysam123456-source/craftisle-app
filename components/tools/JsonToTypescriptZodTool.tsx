"use client";

/**
 * JSON to TypeScript & Zod — turns a JSON sample into TypeScript declarations
 * and a matching Zod schema. Inference is shared with JSON Studio.
 */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { generateFromText } from "@/lib/tools-kit/json-to-zod";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE = `{
  "id": 42,
  "name": "Sample widget",
  "active": true,
  "tags": ["a", "b"],
  "owner": { "email": "owner@example.com", "verified": false }
}`;

export default function JsonToTypescriptZodTool() {
  const [rootName, setRootName] = useState("Root");
  const [style, setStyle] = useState<"interface" | "type">("interface");
  const [optionalFields, setOptionalFields] = useState(true);
  const [strict, setStrict] = useState(false);
  const [integerNumbers, setIntegerNumbers] = useState(true);
  const [inferTypes, setInferTypes] = useState(true);

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const generated = generateFromText(input, {
      rootName,
      style,
      optionalFields,
      strict,
      integerNumbers,
      inferTypes,
    });
    if (!generated.ok) return fail(generated.issues[0].message);
    return ok(generated.value.combined);
  };

  return (
    <DualTextShell
      inputLabel="JSON sample"
      outputLabel="TypeScript + Zod"
      inputPlaceholder={SAMPLE}
      initialInput=""
      onRun={run}
      runLabel="Generate"
      downloadName="types.ts"
      downloadMime="text/plain;charset=utf-8"
      options={
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <label htmlFor="jtz-root" className="block text-sm font-medium">
              Root name
            </label>
            <input
              id="jtz-root"
              type="text"
              value={rootName}
              onChange={(event) => setRootName(event.target.value)}
              className="h-10 w-40 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="jtz-style" className="block text-sm font-medium">
              TypeScript syntax
            </label>
            <select
              id="jtz-style"
              value={style}
              onChange={(event) => setStyle(event.target.value === "type" ? "type" : "interface")}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="interface">interface</option>
              <option value="type">type</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={optionalFields}
              onChange={(event) => setOptionalFields(event.target.checked)}
            />
            Optional fields from array samples
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={strict}
              onChange={(event) => setStrict(event.target.checked)}
            />
            .strict() on the root schema
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={integerNumbers}
              onChange={(event) => setIntegerNumbers(event.target.checked)}
            />
            z.number().int() for whole numbers
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={inferTypes}
              onChange={(event) => setInferTypes(event.target.checked)}
            />
            Emit z.infer type
          </label>
        </div>
      }
      footer={
        <p className="text-sm text-muted-foreground">
          Optional fields are inferred from array samples whose objects do not all share the same
          keys. Nested objects are kept inline so the generated file is always valid TypeScript.
        </p>
      }
    />
  );
}
