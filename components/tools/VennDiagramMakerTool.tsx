"use client";

/** Venn diagram maker — two or three sets, counts derived from membership. */

import { useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { placeholderSvg } from "@/lib/tools-kit/svg-chart";
import { VENN_SAMPLE, computeRegions, formatReport, parseSets, renderVennSvg } from "@/lib/tools-kit/venn";

export default function VennDiagramMakerTool() {
  const [input, setInput] = useState(VENN_SAMPLE);
  const [showItems, setShowItems] = useState(false);

  const parsed = parseSets(input);
  const svg = parsed.ok ? renderVennSvg(computeRegions(parsed.value), { showItems }) : placeholderSvg("Fix the set list to draw the diagram");
  const message = parsed.ok ? formatReport(computeRegions(parsed.value)).split("\n")[0] : parsed.issues[0].message;

  return (
    <SvgSheetShell
      svg={svg}
      alt="Venn diagram of the sets you defined"
      exportName="venn-diagram"
      message={message}
      controls={
        <div className="space-y-3">
          <label htmlFor="venn-input" className="text-sm font-medium">
            Sets — one per line as “Name = item, item”
          </label>
          <textarea
            id="venn-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            rows={7}
            spellCheck={false}
            className="w-full resize-y rounded-md border border-input bg-background p-3 font-mono text-sm shadow-sm"
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={showItems} onChange={(event) => setShowItems(event.target.checked)} />
            Print the first two items of each region
          </label>
        </div>
      }
      footnote={
        parsed.ok ? (
          <pre className="whitespace-pre-wrap rounded-md border bg-muted/40 p-3 text-xs">{formatReport(computeRegions(parsed.value))}</pre>
        ) : null
      }
    />
  );
}
