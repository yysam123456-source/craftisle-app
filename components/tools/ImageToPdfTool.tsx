"use client";

/**
 * Image to PDF — the everyday "turn these photos into one PDF" job.
 *
 * Order matters here, so files keep the order they were added in and can be
 * moved up or down. Page size is either the image's own size (the page hugs the
 * picture, no white border) or A4 fitted with margins. Everything is assembled
 * with pdf-lib in the tab, so nothing is uploaded.
 */

import { useCallback, useMemo, useState } from "react";
import { PDFDocument } from "pdf-lib";
import { ArrowDown, ArrowUp, FileDown } from "lucide-react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";

type PageMode = "fit" | "a4";
type Orientation = "auto" | "portrait" | "landscape";

const A4 = { w: 595.28, h: 841.89 };
const MARGIN = 28; // points ≈ 1 cm, only used in the A4 mode
const MAX_BYTES = 25 * 1024 * 1024;

async function readImage(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isPng = /\.png$/i.test(file.name) || /image\/png/i.test(file.type);
  const isJpg = /\.jpe?g$/i.test(file.name) || /image\/jpe?g/i.test(file.type);
  if (!isPng && !isJpg) {
    // WebP/AVIF/HEIC can be decoded by <img>, so normalise them to PNG first.
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is unavailable in this browser");
    ctx.drawImage(bitmap, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Could not re-encode this image as PNG");
    return { kind: "png" as const, bytes: new Uint8Array(await blob.arrayBuffer()), w: bitmap.width, h: bitmap.height };
  }
  const bitmap = await createImageBitmap(file);
  return { kind: isPng ? ("png" as const) : ("jpg" as const), bytes, w: bitmap.width, h: bitmap.height };
}

function Runner({ files, clear }: { files: File[]; clear: () => void }) {
  const [order, setOrder] = useState<number[]>(() => files.map((_, index) => index));
  const [mode, setMode] = useState<PageMode>("fit");
  const [orientation, setOrientation] = useState<Orientation>("auto");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ name: string; size: number; pages: number } | null>(null);

  const ordered = useMemo(() => order.map((index) => files[index]).filter(Boolean), [order, files]);

  const move = useCallback((from: number, delta: number) => {
    setOrder((current) => {
      const next = [...current];
      const to = from + delta;
      if (to < 0 || to >= next.length) return current;
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    });
  }, []);

  const build = useCallback(async () => {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const doc = await PDFDocument.create();
      for (const file of ordered) {
        const image = await readImage(file);
        const embedded =
          image.kind === "png" ? await doc.embedPng(image.bytes) : await doc.embedJpg(image.bytes);

        if (mode === "fit") {
          // Page hugs the image at 72 dpi, capped at A4's long edge so a 6000 px
          // photo does not produce a poster-sized page.
          const scale = Math.min(1, Math.max(A4.w, A4.h) / Math.max(image.w, image.h));
          const w = image.w * scale;
          const h = image.h * scale;
          const page = doc.addPage([w, h]);
          page.drawImage(embedded, { x: 0, y: 0, width: w, height: h });
          continue;
        }

        const landscape =
          orientation === "landscape" || (orientation === "auto" && image.w > image.h);
        const pageW = landscape ? A4.h : A4.w;
        const pageH = landscape ? A4.w : A4.h;
        const page = doc.addPage([pageW, pageH]);
        const boxW = pageW - MARGIN * 2;
        const boxH = pageH - MARGIN * 2;
        const scale = Math.min(boxW / image.w, boxH / image.h);
        const w = image.w * scale;
        const h = image.h * scale;
        page.drawImage(embedded, { x: (pageW - w) / 2, y: (pageH - h) / 2, width: w, height: h });
      }
      doc.setTitle("Images");
      doc.setProducer("Craftisle Image to PDF");
      const saved = await doc.save();
      const bytes = new Uint8Array(saved);
      downloadBlob(new Blob([bytes], { type: "application/pdf" }), "images.pdf");
      setDone({ name: "images.pdf", size: bytes.length, pages: ordered.length });
    } catch (cause) {
      setError((cause as Error).message || "Could not build the PDF");
    } finally {
      setBusy(false);
    }
  }, [ordered, mode, orientation]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5">
          <label htmlFor="itp-page" className="block text-sm font-medium">
            页面尺寸
          </label>
          <select
            id="itp-page"
            value={mode}
            onChange={(event) => setMode(event.target.value as PageMode)}
            className="h-9 rounded-md border px-2 text-sm"
          >
            <option value="fit">贴合图片（无白边）</option>
            <option value="a4">A4 居中留边</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="itp-orient" className="block text-sm font-medium">
            方向
          </label>
          <select
            id="itp-orient"
            value={orientation}
            onChange={(event) => setOrientation(event.target.value as Orientation)}
            disabled={mode === "fit"}
            className="h-9 rounded-md border px-2 text-sm disabled:opacity-50"
          >
            <option value="auto">按图片自动</option>
            <option value="portrait">竖版</option>
            <option value="landscape">横版</option>
          </select>
        </div>
        <Button onClick={build} disabled={busy || ordered.length === 0}>
          <FileDown className="mr-2 h-4 w-4" />
          {busy ? "生成中…" : `生成 PDF（${ordered.length} 页）`}
        </Button>
      </div>

      <ol className="divide-y rounded-md border text-sm">
        {ordered.map((file, index) => (
          <li key={`${file.name}-${index}`} className="flex items-center gap-3 px-3 py-2">
            <span className="w-6 shrink-0 text-right tabular-nums text-muted-foreground">{index + 1}</span>
            <span className="min-w-0 flex-1 truncate">{file.name}</span>
            <span className="shrink-0 text-muted-foreground">{fmtBytes(file.size)}</span>
            <span className="flex shrink-0 gap-1">
              <Button variant="ghost" size="icon" onClick={() => move(index, -1)} disabled={index === 0} aria-label="上移">
                <ArrowUp className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => move(index, 1)}
                disabled={index === ordered.length - 1}
                aria-label="下移"
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
            </span>
          </li>
        ))}
      </ol>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {done ? (
        <p className="text-sm text-muted-foreground">
          已生成 {done.pages} 页，{fmtBytes(done.size)}。
          <Button variant="link" className="px-1" onClick={clear}>
            换一批图片
          </Button>
        </p>
      ) : null}
    </div>
  );
}

export default function ImageToPdfTool() {
  return (
    <FileDropShell
      accept="image/png,image/jpeg,image/webp,image/avif,image/heic,image/heif,.png,.jpg,.jpeg,.webp,.avif,.heic,.heif"
      multiple
      maxBytes={MAX_BYTES}
      maxFiles={60}
      instructions="按添加顺序成页，可在下方调整顺序；支持 PNG / JPG / WebP / AVIF / HEIC。"
      renderResult={(files, actions) => <Runner files={files} clear={actions.clear} />}
    />
  );
}
