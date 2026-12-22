"use client";

/** BPMN → PDF: the same layout as the preview, drawn with pdf-lib. */

import { useState } from "react";
import { Download, FileWarning } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { downloadBlob } from "@/lib/tools-kit/download";
import { BPMN_SAMPLE, parseBpmn } from "@/lib/tools-kit/bpmn";
import { renderBpmnPdf } from "@/lib/tools-kit/bpmn-pdf";

export default function BpmnToPdfConverterTool() {
  const [input, setInput] = useState(BPMN_SAMPLE);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const parsed = parseBpmn(input);
  const process = parsed.ok ? parsed.value.processes[0] : null;

  const exportPdf = async () => {
    if (!process) return;
    setBusy(true);
    setNote(null);
    try {
      const bytes = await renderBpmnPdf(process);
      downloadBlob(new Blob([bytes], { type: "application/pdf" }), "bpmn-process.pdf");
      setNote(`Saved bpmn-process.pdf — ${(bytes.length / 1024).toFixed(0)} kB, one page, vector text.`);
    } catch (error) {
      setNote(`The PDF could not be built: ${error instanceof Error ? error.message : "unknown error"}.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="bpmn-pdf-src" className="text-sm font-medium">
          BPMN 2.0 XML
        </Label>
        <textarea
          id="bpmn-pdf-src"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          rows={16}
          spellCheck={false}
          className="w-full resize-y rounded-md border border-input bg-background p-3 font-mono text-xs shadow-sm"
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={exportPdf} disabled={!process || busy} className="gap-1.5">
          <Download className="h-4 w-4" />
          {busy ? "Building PDF…" : "Download PDF"}
        </Button>
        <span className="text-sm text-muted-foreground">
          {parsed.ok && process
            ? `${process.nodes.length} nodes · ${process.flows.length} flows · one page`
            : !parsed.ok
              ? parsed.issues[0].message
              : ""}
        </span>
      </div>

      {!parsed.ok ? (
        <ul className="space-y-1 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
          {parsed.issues.map((issue, index) => (
            <li key={index}>
              <FileWarning className="mr-1 inline h-4 w-4" />
              {issue.message}
            </li>
          ))}
        </ul>
      ) : null}

      {parsed.ok && parsed.value.warnings.length > 0 ? (
        <ul className="space-y-1 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm">
          {parsed.value.warnings.map((warning, index) => (
            <li key={index}>! {warning}</li>
          ))}
        </ul>
      ) : null}

      {note ? <p className="text-sm" aria-live="polite">{note}</p> : null}

      <p className="text-xs text-muted-foreground">
        The PDF uses the same layered layout as the SVG preview, and text stays selectable. pdf-lib is loaded
        only when you press the button, so the page itself stays light.
      </p>
    </div>
  );
}
