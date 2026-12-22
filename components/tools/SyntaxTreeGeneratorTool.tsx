"use client";

/** Expression syntax tree — Pratt parser in, tree picture and indented listing out. */

import { useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { placeholderSvg } from "@/lib/tools-kit/svg-chart";
import { AST_SAMPLE, astDepth, astNodeCount, formatAst, operatorCounts, parseExpression, renderAstSvg } from "@/lib/tools-kit/syntax-tree";

export default function SyntaxTreeGeneratorTool() {
  const [input, setInput] = useState(AST_SAMPLE);

  const parsed = parseExpression(input);
  const svg = parsed.ok ? renderAstSvg(parsed.value) : placeholderSvg("Fix the expression to build the tree");
  const counts = parsed.ok ? operatorCounts(parsed.value) : [];

  return (
    <SvgSheetShell
      svg={svg}
      alt="Syntax tree of the expression"
      exportName="syntax-tree"
      message={
        parsed.ok
          ? `${astNodeCount(parsed.value)} nodes · depth ${astDepth(parsed.value)}` +
            (counts.length ? ` · ${counts.map((item) => `${item.op}×${item.count}`).join(" ")}` : "")
          : parsed.issues[0].message
      }
      controls={
        <div className="space-y-2">
          <label htmlFor="expr-input" className="text-sm font-medium">
            Expression
          </label>
          <textarea
            id="expr-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            rows={4}
            spellCheck={false}
            className="w-full resize-y rounded-md border border-input bg-background p-3 font-mono text-sm shadow-sm"
          />
          <p className="text-xs text-muted-foreground">
            Arithmetic, comparison, boolean and calls: <code>+ - * / % ^</code>, <code>== != &lt; &lt;= &gt; &gt;=</code>,{" "}
            <code>&amp;&amp; || !</code>, <code>fn(a, b)</code>. Assignment and ternaries are refused on purpose.
          </p>
        </div>
      }
      footnote={
        parsed.ok ? (
          <pre className="whitespace-pre-wrap rounded-md border bg-muted/40 p-3 text-xs">{formatAst(parsed.value)}</pre>
        ) : null
      }
    />
  );
}
