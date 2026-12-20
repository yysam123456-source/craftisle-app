"use client";

/**
 * SVG Optimizer — the self-written subset (not SVGO). Each transform is
 * recorded, and the byte delta is reported so the saving is verifiable.
 */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { optimizeSvg, type OptimizeOptions } from "@/lib/tools-kit/svg-codec";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
  <!-- an icon -->
  <title>Star</title>
  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" fill="#facc15"/>
</svg>`;

export default function SvgOptimizerTool() {
  const [removeComments, setRemoveComments] = useState(true);
  const [removeXmlDecl, setRemoveXmlDecl] = useState(true);
  const [removeMetadata, setRemoveMetadata] = useState(true);
  const [removeEmptyAttrs, setRemoveEmptyAttrs] = useState(true);
  const [collapseWhitespace, setCollapseWhitespace] = useState(true);
  const [removeDefaultXmlns, setRemoveDefaultXmlns] = useState(false);
  const [roundDigits, setRoundDigits] = useState("2");

  const options: OptimizeOptions = {
    removeComments,
    removeXmlDecl,
    removeMetadata,
    removeEmptyAttrs,
    collapseWhitespace,
    removeDefaultXmlns,
    roundDigits: roundDigits === "0" ? 0 : Number(roundDigits),
  };

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const result = optimizeSvg(input, options);
    if (!result.ok) return fail(result.issues[0].message);
    return ok(result.value.svg);
  };

  const toggle = (id: string, label: string, value: boolean, setter: (next: boolean) => void) => (
    <label key={id} className="flex items-center gap-2 text-sm">
      <input
        id={id}
        type="checkbox"
        checked={value}
        onChange={(event) => setter(event.target.checked)}
      />
      {label}
    </label>
  );

  return (
    <DualTextShell
      inputLabel="SVG source"
      outputLabel="Optimised SVG"
      inputPlaceholder={SAMPLE}
      initialInput=""
      onRun={run}
      runLabel="Optimise"
      downloadName="optimised.svg"
      downloadMime="image/svg+xml"
      options={
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-4">
            {toggle("svgo-comments", "Remove comments", removeComments, setRemoveComments)}
            {toggle("svgo-decl", "Remove XML declaration and DOCTYPE", removeXmlDecl, setRemoveXmlDecl)}
            {toggle("svgo-meta", "Remove <metadata>", removeMetadata, setRemoveMetadata)}
            {toggle("svgo-empty", "Remove empty attributes", removeEmptyAttrs, setRemoveEmptyAttrs)}
            {toggle("svgo-space", "Collapse whitespace", collapseWhitespace, setCollapseWhitespace)}
            {toggle("svgo-xmlns", "Remove default xmlns", removeDefaultXmlns, setRemoveDefaultXmlns)}
            <div className="space-y-1.5">
              <label htmlFor="svgo-round" className="block text-sm font-medium">
                Round geometry
              </label>
              <select
                id="svgo-round"
                value={roundDigits}
                onChange={(event) => setRoundDigits(event.target.value)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="0">Off</option>
                <option value="1">1 decimal</option>
                <option value="2">2 decimals</option>
                <option value="3">3 decimals</option>
              </select>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            This is a self-written subset, not SVGO: path data is never rewritten (no <code>M10 10</code> to
            relative), <code>&lt;style&gt;</code> contents are untouched and <code>&lt;title&gt;</code> is kept for
            accessibility. Only pure-number geometry attributes are rounded.
          </p>
        </div>
      }
      footer={(output) => {
        if (!output) return null;
        return (
          <p className="text-sm text-muted-foreground">
            Output is {output.length} bytes. The change list and the exact before/after delta appear when you
            press Optimise — check them before overwriting your original.
          </p>
        );
      }}
    />
  );
}
