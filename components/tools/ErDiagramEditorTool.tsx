"use client";

/** ER diagram preview — schema DSL in, boxes and relations out. */

import { useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { placeholderSvg } from "@/lib/tools-kit/svg-chart";
import { ER_SAMPLE, formatEr, parseEr, renderErSvg } from "@/lib/tools-kit/er-diagram";

export default function ErDiagramEditorTool() {
  const [input, setInput] = useState(ER_SAMPLE);
  const [columns, setColumns] = useState(2);

  const parsed = parseEr(input);
  const svg = parsed.ok
    ? renderErSvg(parsed.value, { columns })
    : placeholderSvg("Fix the schema to draw the diagram");
  const message = parsed.ok
    ? `${parsed.value.tables.length} tables · ${parsed.value.relations.length} relations`
    : parsed.issues[0].message;

  return (
    <SvgSheetShell
      svg={svg}
      alt="Entity relationship diagram of the pasted schema"
      exportName="er-diagram"
      message={message}
      controls={
        <div className="space-y-3">
          <label htmlFor="er-input" className="text-sm font-medium">
            Schema — table blocks with fields, flags and “-&gt; table.field” references
          </label>
          <textarea
            id="er-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            rows={14}
            spellCheck={false}
            className="w-full resize-y rounded-md border border-input bg-background p-3 font-mono text-sm shadow-sm"
          />
          <label className="flex items-center gap-2 text-sm">
            Columns
            <input
              type="number"
              min={1}
              max={3}
              value={columns}
              onChange={(event) => setColumns(Math.min(3, Math.max(1, Number(event.target.value) || 1)))}
              className="h-8 w-16 rounded-md border border-input bg-background px-2 text-sm"
            />
          </label>
        </div>
      }
      footnote={
        parsed.ok ? (
          <pre className="whitespace-pre-wrap rounded-md border bg-muted/40 p-3 text-xs">{formatEr(parsed.value)}</pre>
        ) : null
      }
    />
  );
}
