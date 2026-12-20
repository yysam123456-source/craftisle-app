"use client";

/**
 * SVG to React Converter — emits a component whose attribute names are mapped
 * through a fixed whitelist; scripts and event attributes are stripped.
 */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { svgToReactComponent } from "@/lib/tools-kit/svg-codec";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">
  <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/>
  <path d="M8 12l3 3 5-6" stroke="currentColor" stroke-width="2" fill="none"/>
</svg>`;

export default function SvgToReactConverterTool() {
  const [name, setName] = useState("SvgIcon");
  const [typescript, setTypescript] = useState(true);
  const [memo, setMemo] = useState(false);

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const result = svgToReactComponent(input, { name, typescript, memo });
    if (!result.ok) return fail(result.issues[0].message);
    return ok(result.value.code);
  };

  return (
    <DualTextShell
      inputLabel="SVG markup"
      outputLabel="React component"
      inputPlaceholder={SAMPLE}
      initialInput=""
      onRun={run}
      runLabel="Generate component"
      downloadName="SvgIcon.tsx"
      downloadMime="text/plain;charset=utf-8"
      options={
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <label htmlFor="svgreact-name" className="block text-sm font-medium">
              Component name
            </label>
            <input
              id="svgreact-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="h-10 w-40 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="svgreact-lang" className="block text-sm font-medium">
              Language
            </label>
            <select
              id="svgreact-lang"
              value={typescript ? "ts" : "js"}
              onChange={(event) => setTypescript(event.target.value === "ts")}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="ts">TypeScript (.tsx)</option>
              <option value="js">JavaScript (.jsx)</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={memo} onChange={(event) => setMemo(event.target.checked)} />
            Wrap in React.memo
          </label>
        </div>
      }
      footer={
        <p className="text-sm text-muted-foreground">
          Attribute names come from a fixed whitelist (kebab-case is camelCased as a fallback), a
          <code> style</code> string is converted to an object for the common properties only, and any
          <code> &lt;script&gt;</code> or <code>on*</code> attribute is removed with a warning. There is no props
          type inference: the component takes <code>SVGProps&lt;SVGSVGElement&gt;</code> and spreads it, so you
          can pass className, width and aria-* yourself.
        </p>
      }
    />
  );
}
