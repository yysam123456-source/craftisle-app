"use client";

/** Dependency tree editor — box-drawing or indented input, tree picture + JSON out. */

import { useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { placeholderSvg } from "@/lib/tools-kit/svg-chart";
import { TREE_SAMPLE, parseTree, renderTreeSvg, treeStats, treeToJson, treeToText } from "@/lib/tools-kit/dep-tree";

export default function DependencyTreeEditorTool() {
  const [input, setInput] = useState(TREE_SAMPLE);

  const parsed = parseTree(input);
  const stats = parsed.ok ? treeStats(parsed.value) : null;
  const svg = parsed.ok ? renderTreeSvg(parsed.value) : placeholderSvg("Fix the tree text to draw it");

  return (
    <SvgSheetShell
      svg={svg}
      alt="Dependency tree drawing"
      exportName="dependency-tree"
      message={
        parsed.ok && stats
          ? `${stats.nodes} nodes · ${stats.leaves} leaves · depth ${stats.depth}${stats.duplicates.length ? ` · ${stats.duplicates.length} repeated` : ""}`
          : !parsed.ok
            ? parsed.issues[0].message
            : null
      }
      controls={
        <div className="space-y-3">
          <label htmlFor="tree-input" className="text-sm font-medium">
            Tree text — paste output from npm ls, yarn list, tree, or your own indented list
          </label>
          <textarea
            id="tree-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            rows={14}
            spellCheck={false}
            className="w-full resize-y rounded-md border border-input bg-background p-3 font-mono text-xs shadow-sm"
          />
          <p className="text-xs text-muted-foreground">
            Box drawing (├── └──) and plain indentation both work. A label may carry a version after a space,
            and repeated name+version pairs are highlighted.
          </p>
        </div>
      }
      footnote={
        parsed.ok ? (
          <div className="space-y-3">
            <pre className="whitespace-pre-wrap rounded-md border bg-muted/40 p-3 text-xs">{treeToText(parsed.value)}</pre>
            <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md border bg-muted/40 p-3 text-xs">
              {treeToJson(parsed.value)}
            </pre>
          </div>
        ) : null
      }
    />
  );
}
