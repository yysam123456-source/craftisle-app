"use client";

/**
 * Compress PDF.
 *
 * There is no "make this PDF smaller" button in the format: a PDF is a container
 * of images, fonts and drawing instructions, and the only honest levers are
 *   (a) rewrite the container (object streams, drop metadata) — keeps text, saves
 *       a few per cent, never more;
 *   (b) re-encode the page images at a lower resolution and quality — saves the
 *       most on scans, and costs the text layer.
 *
 * The page offers both and says which one it is doing. Auto picks (b) for scans
 * (little text per page) and (a) for born-digital documents, because rasterising
 * a text PDF usually makes it *bigger*.
 */

import { useState } from "react";
import { PDFDocument } from "pdf-lib";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { planRender } from "@/lib/tools-kit/pdf-render";
import {
  COMPRESS_PRESETS,
  findCompressPreset,
  pickCompressRoute,
  savedPercent,
  type CompressMode,
} from "@/lib/tools-kit/pdf-compress";
import { MAX_BYTES } from "@/lib/tools-kit/types";
import { openPdf, renderPageToCanvas } from "@/components/tools/pdf/pdfjs";
import { usePdfBytes } from "@/components/tools/pdf/usePdfBytes";

type Mode = CompressMode;

interface Built {
  bytes: Uint8Array;
  pages: number;
  mode: "raster" | "container";
  capped: boolean;
  /** Text characters seen per page while probing — decides `auto`. */
  charsPerPage: number;
}

export default function CompressPdfTool() {
  return (
    <FileDropShell
      accept=".pdf,application/pdf"
      maxBytes={MAX_BYTES.pdf}
      maxFiles={1}
      instructions="Shrink a PDF on this device. Scans are re-encoded page by page; text PDFs are rewritten more tightly instead, because rasterising real text usually makes the file bigger."
      renderResult={(files, { clear }) => <Compressor file={files[0]} clear={clear} />}
    />
  );
}

function Compressor({ file, clear }: { file: File; clear: () => void }) {
  const { bytes, error: readError } = usePdfBytes(file);
  const [presetId, setPresetId] = useState("balanced");
  const [mode, setMode] = useState<Mode>("auto");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [built, setBuilt] = useState<Built | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (!bytes) return;
    setBusy(true);
    setError(null);
    setBuilt(null);
    setProgress("Reading pages…");

    const preset = findCompressPreset(presetId);
    try {
      const source = await openPdf(bytes);

      // Probe the first three pages for text. A scan reports a handful of items
      // per page; a born-digital page reports hundreds, and that is the signal
      // that rasterising would cost more than it saves.
      let chars = 0;
      const probe = Math.min(3, source.numPages);
      for (let pageNumber = 1; pageNumber <= probe; pageNumber += 1) {
        const page = await source.getPage(pageNumber);
        const content = await page.getTextContent();
        for (const item of content.items) {
          const text = (item as { str?: string }).str ?? "";
          chars += text.trim().length;
        }
      }
      const charsPerPage = chars / Math.max(1, probe);
      const resolved = pickCompressRoute(mode, charsPerPage);

      if (resolved === "container") {
        setProgress("Rewriting the file structure…");
        const document = await PDFDocument.load(bytes, { updateMetadata: false });
        // Object streams pack the cross-reference and most objects into streams,
        // which is the only size win available without touching page content.
        const rewritten = await document.save({ useObjectStreams: true, addDefaultPage: false });
        await source.destroy();
        setBuilt({
          bytes: new Uint8Array(rewritten),
          pages: document.getPageCount(),
          mode: "container",
          capped: false,
          charsPerPage,
        });
        return;
      }

      const output = await PDFDocument.create();
      let capped = false;
      for (let pageNumber = 1; pageNumber <= source.numPages; pageNumber += 1) {
        setProgress(`Re-encoding page ${pageNumber} of ${source.numPages}…`);
        const page = await source.getPage(pageNumber);
        const base = page.getViewport({ scale: 1 });
        const plan = planRender(base.width, base.height, preset.dpi);
        if (plan.capped) capped = true;

        const canvas = document.createElement("canvas");
        await renderPageToCanvas(source, pageNumber, plan.scale, canvas);
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", preset.quality),
        );
        if (!blob) throw new Error("The canvas could not export this page — the device may be out of memory.");

        const embedded = await output.embedJpg(new Uint8Array(await blob.arrayBuffer()));
        const sheet = output.addPage([base.width, base.height]);
        sheet.drawImage(embedded, { x: 0, y: 0, width: base.width, height: base.height });
        page.cleanup();
        canvas.width = 0;
        canvas.height = 0;
      }

      await source.destroy();
      setBuilt({
        bytes: new Uint8Array(await output.save({ useObjectStreams: true })),
        pages: output.getPageCount(),
        mode: "raster",
        capped,
        charsPerPage,
      });
    } catch (cause) {
      setError((cause as Error).message);
      setBuilt(null);
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  const preset = findCompressPreset(presetId);
  const original = file.size;
  const ratio = built ? savedPercent(original, built.bytes.length) : 0;
  const grew = built ? built.bytes.length >= original : false;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Target
          <select
            value={presetId}
            onChange={(event) => setPresetId(event.target.value)}
            className="rounded-md border border-input bg-background px-2 py-1 text-sm"
          >
            {COMPRESS_PRESETS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Method
          <select
            value={mode}
            onChange={(event) => setMode(event.target.value as Mode)}
            className="rounded-md border border-input bg-background px-2 py-1 text-sm"
          >
            <option value="auto">Auto — scans re-encoded, text rewritten</option>
            <option value="raster">Re-encode pages as images</option>
            <option value="container">Rewrite file structure (keeps text)</option>
          </select>
        </label>
        <Button onClick={run} disabled={busy || !bytes}>
          {busy ? progress || "Compressing…" : "Compress"}
        </Button>
        <Button variant="ghost" onClick={clear}>
          Choose another file
        </Button>
      </div>

      <p className="text-xs text-muted-foreground">
        Preset: {preset.dpi} dpi at quality {preset.quality} — {preset.hint.toLowerCase()}.
      </p>

      {(readError || error) && (
        <p role="alert" className="text-sm text-destructive">
          {readError ?? error}
        </p>
      )}

      {built && (
        <div className="space-y-3">
          <p className="text-sm">
            {built.pages} pages · {fmtBytes(original)} → <strong>{fmtBytes(built.bytes.length)}</strong>
            {!grew && ratio > 0 ? ` (${ratio}% smaller)` : ""}
          </p>

          {grew && (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800">
              This route came out at {fmtBytes(built.bytes.length)}, no smaller than the file you
              dropped ({fmtBytes(original)}). The PDF is already efficient — keep the original, or
              try the Screen preset if it is a scan.
            </p>
          )}

          {built.mode === "raster" && (
            <p className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              Pages are now images: the text layer is gone, so nothing is selectable or searchable.
              The document looks the same at 100%.
            </p>
          )}

          {built.mode === "container" && (
            <p className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              Text, fonts and links are untouched — this only rewrote the container. For a document
              with {Math.round(built.charsPerPage)} characters of text per page, that is the honest
              ceiling: to go smaller, choose “Re-encode pages as images” and accept losing the text
              layer.
            </p>
          )}

          {built.capped && (
            <p className="text-xs text-amber-600">
              A page was too large for its requested resolution, so it was rendered smaller to stay
              inside the browser&apos;s memory.
            </p>
          )}

          <Button
            size="sm"
            disabled={grew}
            onClick={() =>
              downloadBlob(
                new Blob([built.bytes as BlobPart], { type: "application/pdf" }),
                `${file.name.replace(/\.pdf$/i, "")}-compressed.pdf`,
              )
            }
          >
            {grew ? "Nothing to download — keep your original" : "Download the smaller PDF"}
          </Button>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Everything runs in this tab: the file is never uploaded. A scanned page is a photo of paper,
        so it compresses like a photo; a page of real text does not.
      </p>
    </div>
  );
}
