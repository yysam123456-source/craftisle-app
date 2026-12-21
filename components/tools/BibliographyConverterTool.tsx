"use client";

/** BibTeX / RIS / CSL JSON → simple APA, MLA and Chicago lines. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { formatBibliography, parseBibtex, parseCslJson, parseRis, type CitationStyle } from "@/lib/tools-kit/text-i18n";
import type { ToolOutcome } from "@/lib/tools-kit/types";

type InputFormat = "bibtex" | "ris" | "csl";

export default function BibliographyConverterTool() {
  const [inputFormat, setInputFormat] = useState<InputFormat>("bibtex");
  const [style, setStyle] = useState<CitationStyle>("apa");

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return { ok: false, issues: [{ message: "Paste a bibliography first." }] };
    const parsed = inputFormat === "bibtex" ? parseBibtex(input) : inputFormat === "ris" ? parseRis(input) : parseCslJson(input);
    if (!parsed.ok) return parsed;
    return formatBibliography(parsed.value, style);
  };

  return (
    <DualTextShell
      inputLabel="Bibliography source"
      outputLabel="Formatted references"
      inputPlaceholder={"@article{key, author = {Doe, Jane}, title = {A Test}, year = {2024}}"}
      onRun={run}
      runLabel="Convert"
      downloadName="bibliography.txt"
      options={
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <label htmlFor="bib-input" className="block text-sm font-medium">Input format</label>
            <select id="bib-input" value={inputFormat} onChange={(event) => setInputFormat(event.target.value as InputFormat)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm">
              <option value="bibtex">BibTeX</option>
              <option value="ris">RIS</option>
              <option value="csl">CSL JSON</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="bib-style" className="block text-sm font-medium">Output style</label>
            <select id="bib-style" value={style} onChange={(event) => setStyle(event.target.value as CitationStyle)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm">
              <option value="apa">APA-like</option>
              <option value="mla">MLA-like</option>
              <option value="chicago">Chicago-like</option>
            </select>
          </div>
        </div>
      }
      footer={() => (
        <p>
          Only common fields (author, title, year, journal, volume, pages, DOI) are handled; this is not
          a complete CSL processor and no DOI or metadata lookup is performed. Possible duplicate
          references are flagged. Always verify formatting against the official style manual.
        </p>
      )}
    />
  );
}
