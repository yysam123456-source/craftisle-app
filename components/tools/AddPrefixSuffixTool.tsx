"use client";

/** Literal prefix/suffix (and optional numbering) on every non-empty line. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

type Numbering = "none" | "decimal" | "padded" | "alpha";

function alphaIndex(index: number): string {
  let value = index;
  let out = "";
  do {
    out = String.fromCharCode(65 + (value % 26)) + out;
    value = Math.floor(value / 26) - 1;
  } while (value >= 0);
  return out;
}

export default function AddPrefixSuffixTool() {
  const [prefix, setPrefix] = useState("");
  const [suffix, setSuffix] = useState("");
  const [skipEmpty, setSkipEmpty] = useState(false);
  const [numbering, setNumbering] = useState<Numbering>("none");
  const [separator, setSeparator] = useState(" ");

  const run = (input: string): ToolOutcome<string> => {
    if (!input) return ok("");
    const lines = input.split(/\r?\n/);
    let counter = 0;
    const output: string[] = [];
    for (const line of lines) {
      if (skipEmpty && line.trim() === "") continue;
      counter += 1;
      let marker = "";
      if (numbering === "decimal") marker = `${counter}.`;
      if (numbering === "padded") marker = `${String(counter).padStart(2, "0")}.`;
      if (numbering === "alpha") marker = `${alphaIndex(counter - 1)}.`;
      const parts = [prefix, marker, line, suffix].filter((part) => part !== "");
      output.push(parts.join(separator === "none" ? "" : separator));
    }
    return ok(output.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="Lines"
      outputLabel="Updated lines"
      inputPlaceholder={"apple\nbanana\ncherry"}
      onRun={run}
      runLabel="Add prefix and suffix"
      downloadName="with-prefix-suffix.txt"
      options={
        <div className="space-y-3">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="aps-prefix" className="block text-sm font-medium">Prefix</label>
              <input
                id="aps-prefix"
                value={prefix}
                placeholder={'e.g. "- "'}
                onChange={(event) => setPrefix(event.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="aps-suffix" className="block text-sm font-medium">Suffix</label>
              <input
                id="aps-suffix"
                value={suffix}
                placeholder="e.g. ,"
                onChange={(event) => setSuffix(event.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-1.5">
              <label htmlFor="aps-number" className="block text-sm font-medium">Numbering</label>
              <select
                id="aps-number"
                value={numbering}
                onChange={(event) => setNumbering(event.target.value as Numbering)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="none">None</option>
                <option value="decimal">1. 2. 3.</option>
                <option value="padded">01. 02. 03.</option>
                <option value="alpha">A. B. C.</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="aps-gap" className="block text-sm font-medium">Gap after each part</label>
              <select
                id="aps-gap"
                value={separator}
                onChange={(event) => setSeparator(event.target.value)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value=" ">Space</option>
                <option value="none">None</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={skipEmpty}
                onChange={(event) => setSkipEmpty(event.target.checked)}
              />
              Skip empty lines
            </label>
          </div>
        </div>
      }
      footer={() => (
        <p>
          Parts are joined literally — this is not a regular-expression replace and does not parse CSV
          quoting or multiline cells. Empty lines are kept unless you skip them; numbering counts only
          the lines that survive.
        </p>
      )}
    />
  );
}
