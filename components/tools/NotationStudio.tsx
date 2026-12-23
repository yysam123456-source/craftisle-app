"use client";

/**
 * Shared studio for the four notation tools.
 *
 * One parser pair (ABC / MusicXML) feeds one engraver (VexFlow), and the four
 * pages differ only in the input kind and the export buttons they offer.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { engrave, svgToBlob } from "@/lib/tools-kit/notation-render";
import { parseAbc, parseMusicXml, scoreBeats, type Score } from "@/lib/tools-kit/notation";

export type NotationKind = "abc" | "musicxml";
export type NotationExport = "png" | "svg" | "pdf";

const ABC_SAMPLE = `X:1
T:Ode to Joy
C:Ludwig van Beethoven
M:4/4
L:1/8
K:G
B B c d | d c B A | G G A B | B3/2A/ A2 |
B B c d | d c B A | G G A B | A3/2G/ G2 |`;

const MUSICXML_SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <movement-title>Scale and skip</movement-title>
  <identification><creator type="composer">Anonymous</creator></identification>
  <part-list><score-part id="P1"><part-name>Melody</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>2</divisions>
        <key><fifths>0</fifths></key>
        <time><beats>4</beats><beat-type>4</beat-type></time>
        <clef><sign>G</sign><line>2</line></clef>
      </attributes>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>F</step><alter>1</alter><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
    </measure>
    <measure number="2">
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>4</duration><type>half</type></note>
      <note><rest/><duration>4</duration><type>half</type></note>
    </measure>
  </part>
</score-partwise>`;

interface Props {
  kind: NotationKind;
  exports: NotationExport[];
}

export function NotationStudio({ kind, exports }: Props) {
  const [source, setSource] = useState(kind === "abc" ? ABC_SAMPLE : MUSICXML_SAMPLE);
  const [score, setScore] = useState<Score | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [perSystem, setPerSystem] = useState(2);
  const [width, setWidth] = useState(900);
  const [fileNote, setFileNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const holder = useRef<HTMLDivElement | null>(null);

  const parse = useCallback(
    (text: string) => {
      try {
        const parsed = kind === "abc" ? parseAbc(text) : parseMusicXml(text);
        setScore(parsed);
        setWarnings(parsed.warnings);
        setError(null);
      } catch (cause) {
        setScore(null);
        setWarnings([]);
        setError((cause as Error).message);
      }
    },
    [kind],
  );

  useEffect(() => {
    parse(kind === "abc" ? ABC_SAMPLE : MUSICXML_SAMPLE);
  }, [kind, parse]);

  // Re-engrave whenever the score or layout changes.
  useEffect(() => {
    const target = holder.current;
    if (!target || !score) return;
    let cancelled = false;
    target.innerHTML = "";
    const host = document.createElement("div");
    target.appendChild(host);
    engrave(score, host, { width, measuresPerSystem: perSystem })
      .catch((cause: Error) => {
        if (!cancelled) setError(cause.message);
      })
      .finally(() => {
        if (cancelled) host.remove();
      });
    return () => {
      cancelled = true;
    };
  }, [score, width, perSystem]);

  async function openFile(file: File) {
    if (file.size > 8 * 1024 * 1024) {
      setError("That file is larger than 8 MB. Notation files are normally a few kilobytes.");
      return;
    }
    const text = await file.text();
    setSource(text);
    setFileNote(`Loaded ${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB).`);
    parse(text);
  }

  async function withCanvas(scale: number): Promise<HTMLCanvasElement | null> {
    if (!score) return null;
    const canvas = document.createElement("canvas");
    await engrave(score, canvas, { width, measuresPerSystem: perSystem, scale });
    const flattened = document.createElement("canvas");
    flattened.width = canvas.width;
    flattened.height = canvas.height;
    const ctx = flattened.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, flattened.width, flattened.height);
    ctx.drawImage(canvas, 0, 0);
    return flattened;
  }

  async function exportPng() {
    setBusy(true);
    try {
      const canvas = await withCanvas(2);
      if (!canvas) return;
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) {
        setError("The engraving could not be rasterised.");
        return;
      }
      downloadBlob(blob, `score-${(score?.title ?? "notation").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function exportSvg() {
    if (!holder.current) return;
    const blob = svgToBlob(holder.current);
    if (!blob) {
      setError("There is no engraving to export yet.");
      return;
    }
    downloadBlob(blob, `score-${(score?.title ?? "notation").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.svg`);
  }

  async function exportPdf() {
    setBusy(true);
    try {
      const canvas = await withCanvas(2);
      if (!canvas) return;
      const { PDFDocument } = await import("pdf-lib");
      const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!png) {
        setError("The engraving could not be rasterised for the PDF.");
        return;
      }
      const bytes = new Uint8Array(await png.arrayBuffer());
      const doc = await PDFDocument.create();
      const image = await doc.embedPng(bytes);
      const ptW = (canvas.width * 72) / 192; // rendered at 2×, so 192 dpi
      const ptH = (canvas.height * 72) / 192;
      const page = doc.addPage([ptW, ptH]);
      page.drawImage(image, { x: 0, y: 0, width: ptW, height: ptH });
      doc.setTitle(score?.title ?? "Score");
      if (score?.composer) doc.setAuthor(score.composer);
      const saved = await doc.save();
      downloadBlob(new Blob([new Uint8Array(saved)], { type: "application/pdf" }), `score-${(score?.title ?? "notation").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const label = kind === "abc" ? "ABC notation" : "MusicXML";
  const placeholder =
    kind === "abc"
      ? "Paste ABC notation, starting with X:, T:, M:, L: and K: header lines."
      : "Paste a MusicXML file (score-partwise). The first part is engraved.";

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-sm font-medium" htmlFor="notation-source">
              {label} source
            </label>
            <div className="flex items-center gap-2">
              <input
                id="notation-file"
                type="file"
                accept={kind === "abc" ? ".abc,.txt,text/plain" : ".musicxml,.xml,application/xml,text/xml"}
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void openFile(file);
                  event.target.value = "";
                }}
              />
              <Button type="button" variant="outline" size="sm" onClick={() => document.getElementById("notation-file")?.click()}>
                Load file
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => { const sample = kind === "abc" ? ABC_SAMPLE : MUSICXML_SAMPLE; setSource(sample); setFileNote(null); parse(sample); }}>
                Reset to sample
              </Button>
            </div>
          </div>
          <textarea
            id="notation-source"
            value={source}
            onChange={(event) => setSource(event.target.value)}
            onBlur={() => parse(source)}
            spellCheck={false}
            placeholder={placeholder}
            className="h-72 w-full resize-y rounded-md border bg-background p-3 font-mono text-xs leading-relaxed"
          />
          {fileNote ? <p className="text-xs text-muted-foreground">{fileNote}</p> : null}
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <Button type="button" onClick={() => parse(source)}>
              Engrave
            </Button>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              Measures per line
              <input
                type="number"
                min={1}
                max={8}
                value={perSystem}
                onChange={(event) => setPerSystem(Math.max(1, Math.min(8, Number(event.target.value) || 1)))}
                className="w-16 rounded-md border bg-background px-2 py-1 text-sm text-foreground"
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              Width (px)
              <input
                type="number"
                min={480}
                max={1600}
                step={20}
                value={width}
                onChange={(event) => setWidth(Math.max(480, Math.min(1600, Number(event.target.value) || 900)))}
                className="w-20 rounded-md border bg-background px-2 py-1 text-sm text-foreground"
              />
            </label>
          </div>
          {error ? <p className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">{error}</p> : null}
          {warnings.length > 0 ? (
            <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium">Engraved score</span>
            {score ? (
              <span className="text-xs text-muted-foreground">
                {score.measures.length} measures · {Math.round(scoreBeats(score) * 10) / 10} beats · {score.meter[0]}/{score.meter[1]} ·{" "}
                {score.keySignature} {score.clef}
              </span>
            ) : null}
          </div>
          <div className="overflow-auto rounded-md border bg-white p-2">
            <div ref={holder} className="min-h-40" />
          </div>
          <div className="flex flex-wrap gap-2">
            {exports.includes("png") ? (
              <Button type="button" variant="outline" size="sm" disabled={busy || !score} onClick={() => void exportPng()}>
                Download PNG (2×)
              </Button>
            ) : null}
            {exports.includes("svg") ? (
              <Button type="button" variant="outline" size="sm" disabled={!score} onClick={() => void exportSvg()}>
                Download SVG
              </Button>
            ) : null}
            {exports.includes("pdf") ? (
              <Button type="button" size="sm" disabled={busy || !score} onClick={() => void exportPdf()}>
                Download PDF
              </Button>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">
            Engraving happens in your browser with VexFlow — nothing is uploaded. Melody lines only: one voice, no tuplets,
            lyrics or slurs.
          </p>
        </div>
      </div>
    </div>
  );
}
