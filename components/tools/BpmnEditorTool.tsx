"use client";

/** BPMN editor — edit the XML, see the diagram and the validation report live. */

import { useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { placeholderSvg } from "@/lib/tools-kit/svg-chart";
import { BPMN_SAMPLE, formatBpmnReport, nodeKindLabel, parseBpmn, renderBpmnSvg } from "@/lib/tools-kit/bpmn";

export default function BpmnEditorTool() {
  const [input, setInput] = useState(BPMN_SAMPLE);

  const parsed = parseBpmn(input);
  const process = parsed.ok ? parsed.value.processes[0] : null;
  const svg = process ? renderBpmnSvg(process) : placeholderSvg("Fix the XML to render the process");
  const problems = parsed.ok ? parsed.value.issues.length : 0;
  const warnings = parsed.ok ? parsed.value.warnings.length : 0;

  return (
    <SvgSheetShell
      svg={svg}
      alt="BPMN process being edited"
      exportName="process"
      message={
        parsed.ok
          ? `${problems === 0 ? "No blocking problems" : `${problems} problem${problems === 1 ? "" : "s"}`} · ${warnings} warning${warnings === 1 ? "" : "s"}`
          : parsed.issues[0].message
      }
      controls={
        <div className="space-y-3">
          <label htmlFor="bpmn-src" className="text-sm font-medium">
            BPMN source — ids, sequence flows and names are checked as you type
          </label>
          <textarea
            id="bpmn-src"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            rows={18}
            spellCheck={false}
            className="w-full resize-y rounded-md border border-input bg-background p-3 font-mono text-xs shadow-sm"
          />
          <p className="text-xs text-muted-foreground">
            The check is structural: every flow must resolve, a process needs a start event, and dead ends are
            reported. It is not a full BPMN validator — see the report for what is skipped.
          </p>
        </div>
      }
      footnote={
        parsed.ok && process ? (
          <div className="space-y-3 text-xs">
            {parsed.value.issues.length > 0 ? (
              <ul className="space-y-1 rounded-md border border-destructive/40 bg-destructive/5 p-3">
                {parsed.value.issues.map((issue, index) => (
                  <li key={index}>✗ {issue}</li>
                ))}
              </ul>
            ) : null}
            {parsed.value.warnings.length > 0 ? (
              <ul className="space-y-1 rounded-md border border-amber-300 bg-amber-50 p-3">
                {parsed.value.warnings.map((warning, index) => (
                  <li key={index}>! {warning}</li>
                ))}
              </ul>
            ) : null}
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b">
                  <th className="py-1 pr-3 font-medium">Element</th>
                  <th className="py-1 pr-3 font-medium">Type</th>
                  <th className="py-1 font-medium">id</th>
                </tr>
              </thead>
              <tbody>
                {process.nodes.map((node) => (
                  <tr key={node.id} className="border-b border-border/50">
                    <td className="py-1 pr-3">{node.name}</td>
                    <td className="py-1 pr-3">{nodeKindLabel(node.kind)}</td>
                    <td className="py-1 font-mono text-[11px]">{node.id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <pre className="whitespace-pre-wrap rounded-md border bg-muted/40 p-3">{formatBpmnReport(parsed.value)}</pre>
          </div>
        ) : null
      }
    />
  );
}
