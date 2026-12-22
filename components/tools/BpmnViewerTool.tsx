"use client";

/** BPMN viewer — paste a .bpmn file and read the process as a diagram. */

import { useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { placeholderSvg } from "@/lib/tools-kit/svg-chart";
import { BPMN_SAMPLE, formatBpmnReport, parseBpmn, renderBpmnSvg } from "@/lib/tools-kit/bpmn";

export default function BpmnViewerTool() {
  const [input, setInput] = useState(BPMN_SAMPLE);

  const parsed = parseBpmn(input);
  const process = parsed.ok ? parsed.value.processes[0] : null;
  const svg = process ? renderBpmnSvg(process) : placeholderSvg("Paste a BPMN file to see the process");

  return (
    <SvgSheetShell
      svg={svg}
      alt="BPMN process diagram"
      exportName="process"
      message={
        parsed.ok
          ? `${parsed.value.processes.length} process${parsed.value.processes.length === 1 ? "" : "es"} · ${parsed.value.warnings.length} warnings · ${parsed.value.skipped.length} features not drawn`
          : parsed.issues[0].message
      }
      controls={
        <div className="space-y-2">
          <label htmlFor="bpmn-input" className="text-sm font-medium">
            BPMN 2.0 XML
          </label>
          <textarea
            id="bpmn-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            rows={14}
            spellCheck={false}
            className="w-full resize-y rounded-md border border-input bg-background p-3 font-mono text-xs shadow-sm"
          />
        </div>
      }
      footnote={
        parsed.ok ? (
          <pre className="whitespace-pre-wrap rounded-md border bg-muted/40 p-3 text-xs">{formatBpmnReport(parsed.value)}</pre>
        ) : null
      }
    />
  );
}
