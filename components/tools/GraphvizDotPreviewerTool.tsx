"use client";

/** Graphviz DOT preview — a layered layout for hand-written graphs. */

import { useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { placeholderSvg } from "@/lib/tools-kit/svg-chart";
import { DOT_SAMPLE, describeGraph, parseDot, renderDotSvg } from "@/lib/tools-kit/dot-graph";

export default function GraphvizDotPreviewerTool() {
  const [input, setInput] = useState(DOT_SAMPLE);

  const parsed = parseDot(input);
  const svg = parsed.ok ? renderDotSvg(parsed.value) : placeholderSvg("Fix the DOT source to see the graph");

  return (
    <SvgSheetShell
      svg={svg}
      alt="Layered preview of the DOT graph"
      exportName="graph"
      message={parsed.ok ? describeGraph(parsed.value) : parsed.issues[0].message}
      controls={
        <div className="space-y-2">
          <label htmlFor="dot-input" className="text-sm font-medium">
            DOT source
          </label>
          <textarea
            id="dot-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            rows={12}
            spellCheck={false}
            className="w-full resize-y rounded-md border border-input bg-background p-3 font-mono text-sm shadow-sm"
          />
          <p className="text-xs text-muted-foreground">
            Supported: digraph/graph, node and edge statements, chains, labels, node defaults, rankdir=LR|TB.
            Clusters and subgraphs are drawn flat.
          </p>
        </div>
      }
    />
  );
}
