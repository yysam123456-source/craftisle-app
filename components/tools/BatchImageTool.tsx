"use client";

/**
 * Batch Image Processor — resize / convert / compress / rename multiple images
 * and download them as a ZIP. Covers P1-1 batch processing and P1-3 app-icon size sets.
 * All work is local: Canvas for transforms, createZip from File Toolbox.
 */

import { useCallback, useMemo, useRef, useState } from "react";
import { useIncomingFile } from "@/lib/file-store/use-incoming-file";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Upload, Download, Trash2, Loader2, Image as ImageIcon, Package } from "lucide-react";
import { toast } from "sonner";
import { createZip, downloadBlob } from "@/lib/file-toolbox";

type Mode = "resize" | "format" | "compress" | "iconset" | "filter";
type OutFormat = "image/png" | "image/jpeg" | "image/webp";
type FilterKind = "none" | "grayscale" | "sepia" | "contrast" | "blur" | "invert";

interface Source {
  file: File;
  url: string;
  width: number;
  height: number;
}

const ICON_SIZES = [16, 32, 48, 64, 128, 256, 512, 1024];

const FILTER_CSS: Record<FilterKind, string> = {
  none: "none",
  grayscale: "grayscale(100%)",
  sepia: "sepia(60%)",
  contrast: "contrast(150%) saturate(120%)",
  blur: "blur(2px)",
  invert: "invert(100%)",
};

function fmtBytes(n: number) {
  return n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`;
}

export default function BatchImageTool() {
  const [sources, setSources] = useState<Source[]>([]);
  const [mode, setMode] = useState<Mode>("resize");
  const [format, setFormat] = useState<OutFormat>("image/jpeg");
  const [quality, setQuality] = useState(0.82);
  const [targetW, setTargetW] = useState(0);
  const [targetH, setTargetH] = useState(0);
  const [filter, setFilter] = useState<FilterKind>("none");
  const [prefix, setPrefix] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSize, setLastSize] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  const addFiles = useCallback(async (list: FileList | null) => {
    if (!list?.length) return;
    setBusy(true);
    setError(null);
    try {
      const added: Source[] = [];
      for (const file of Array.from(list)) {
        if (!file.type.startsWith("image/")) continue;
        const url = URL.createObjectURL(file);
        try {
          const img = new Image();
          img.src = url;
          await img.decode();
          added.push({ file, url, width: img.naturalWidth, height: img.naturalHeight });
        } catch {
          URL.revokeObjectURL(url);
        }
      }
      setSources((prev) => [...prev, ...added]);
      if (!added.length) setError("No supported images found (PNG/JPEG/WebP/GIF).");
      else toast.success(`Added ${added.length} image(s)`);
    } finally {
      setBusy(false);
    }
  }, []);

  // 接住拖放/上一工具交出的图片
  const incomingLoader = useCallback((file: File) => {
    const dt = new DataTransfer();
    dt.items.add(file);
    return addFiles(dt.files);
  }, [addFiles]);
  useIncomingFile(incomingLoader);

  const extFor = (f: OutFormat) => f === "image/jpeg" ? "jpg" : f === "image/webp" ? "webp" : "png";

  const renderOne = async (src: Source, width: number, height: number, name: string): Promise<Uint8Array> => {
    const img = new Image();
    img.src = src.url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    if (filter !== "none") ctx.filter = FILTER_CSS[filter];
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => b ? resolve(b) : reject(new Error("Encode failed")), format, quality);
    });
    return new Uint8Array(await blob.arrayBuffer());
  };

  const run = async () => {
    if (!sources.length) return;
    setBusy(true);
    setError(null);
    setLastSize(0);
    try {
      const entries: { path: string; data: Uint8Array }[] = [];
      for (const src of sources) {
        const base = src.file.name.replace(/\.[^.]+$/, "");
        if (mode === "iconset") {
          for (const size of ICON_SIZES) {
            const data = await renderOne(src, size, size, `${base}-${size}`);
            entries.push({ path: `${prefix}${base}-${size}.${extFor(format)}`, data });
          }
        } else {
          let w = src.width;
          let h = src.height;
          if (mode === "resize" && targetW > 0 && targetH > 0) {
            w = targetW;
            h = targetH;
          } else if (mode === "resize" && targetW > 0) {
            w = targetW;
            h = Math.round(src.height * (targetW / src.width));
          }
          const data = await renderOne(src, w, h, base);
          entries.push({ path: `${prefix}${base}.${extFor(format)}`, data });
        }
      }
      const zip = await createZip(entries);
      downloadBlob(new Blob([zip as BlobPart], { type: "application/zip" }), "batch-images.zip");
      setLastSize(zip.length);
      toast.success(`Created ZIP with ${entries.length} image(s)`);
    } catch (e) {
      setError((e as Error)?.message || "Batch processing failed");
    } finally {
      setBusy(false);
    }
  };

  const totalOriginal = useMemo(() => sources.reduce((n, s) => n + s.file.size, 0), [sources]);

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-dashed bg-muted/20 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => void addFiles(e.target.files)} />
          <Button variant="outline" size="sm" disabled={busy} onClick={() => fileRef.current?.click()}>
            <Upload className="mr-1 h-4 w-4" /> Choose images
          </Button>
          <span className="text-sm text-muted-foreground">PNG / JPEG / WebP / GIF · processed locally</span>
          {sources.length > 0 && (
            <>
              <Badge variant="secondary">{sources.length} image(s) · {fmtBytes(totalOriginal)}</Badge>
              <Button variant="ghost" size="sm" onClick={() => setSources([])}>
                <Trash2 className="mr-1 h-4 w-4" /> Clear
              </Button>
            </>
          )}
        </div>
        <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void addFiles(e.dataTransfer.files); }}
          className="mt-2 text-xs text-muted-foreground">Drag images onto this area.</div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200">{error}</div>
      )}

      {sources.length === 0 ? (
        <div className="rounded-xl border p-8 text-center text-sm text-muted-foreground">
          Add images to resize them, change format, compress, generate an app-icon size set or apply a filter.
          Output is downloaded as a ZIP — no upload, no watermark.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-8">
            {sources.map((s, i) => (
              <div key={i} className="rounded-lg border p-1 text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.url} alt={s.file.name} className="h-16 w-full rounded object-contain" />
                <div className="mt-1 truncate text-[10px] text-muted-foreground" title={s.file.name}>{s.width}×{s.height}</div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {(["resize", "format", "compress", "iconset", "filter"] as Mode[]).map((m) => (
              <Button key={m} size="sm" variant={mode === m ? "default" : "outline"} onClick={() => setMode(m)}>{m}</Button>
            ))}
          </div>

          <div className="space-y-3 rounded-xl border p-4">
            {mode === "resize" && (
              <div className="flex flex-wrap items-end gap-3">
                <label className="text-xs text-muted-foreground">Width (px) — 0 keeps aspect
                  <Input type="number" min={0} value={targetW} onChange={(e) => setTargetW(Number(e.target.value))} className="mt-1 w-32" />
                </label>
                <label className="text-xs text-muted-foreground">Height (px) — 0 auto
                  <Input type="number" min={0} value={targetH} onChange={(e) => setTargetH(Number(e.target.value))} className="mt-1 w-32" />
                </label>
              </div>
            )}
            {mode === "format" && (
              <p className="text-sm text-muted-foreground">Every image is re-encoded to the format selected below.</p>
            )}
            {mode === "compress" && (
              <div className="flex flex-wrap items-center gap-3">
                <label className="text-xs text-muted-foreground">Quality
                  <input type="range" min={0.3} max={1} step={0.01} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="ml-2" />
                  <Badge variant="outline" className="ml-2">{Math.round(quality * 100)}%</Badge>
                </label>
                <p className="text-xs text-muted-foreground">Lower quality = smaller files. PNG ignores this setting.</p>
              </div>
            )}
            {mode === "iconset" && (
              <div>
                <p className="text-sm text-muted-foreground">Generates 8 square sizes per image:</p>
                <div className="mt-2 flex flex-wrap gap-2">{ICON_SIZES.map((s) => <Badge key={s} variant="outline">{s}×{s}</Badge>)}</div>
              </div>
            )}
            {mode === "filter" && (
              <div className="flex flex-wrap gap-2">
                {(Object.keys(FILTER_CSS) as FilterKind[]).map((f) => (
                  <Button key={f} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)}>{f}</Button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-end gap-3 border-t pt-3">
              <label className="text-xs text-muted-foreground">Output format
                <select value={format} onChange={(e) => setFormat(e.target.value as OutFormat)} className="mt-1 block rounded border bg-background px-2 py-2 text-sm">
                  <option value="image/jpeg">JPEG</option>
                  <option value="image/png">PNG</option>
                  <option value="image/webp">WebP</option>
                </select>
              </label>
              <label className="text-xs text-muted-foreground">Filename prefix
                <Input value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="optional-" className="mt-1 w-40" />
              </label>
              {format !== "image/png" && (
                <label className="text-xs text-muted-foreground">Quality
                  <input type="range" min={0.3} max={1} step={0.01} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="ml-2" />
                </label>
              )}
              <Button size="sm" disabled={busy} onClick={() => void run()}>
                {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Package className="mr-1 h-4 w-4" />}
                {busy ? "Processing…" : "Process & download ZIP"}
              </Button>
              {lastSize > 0 && <Badge variant="secondary"><Download className="mr-1 h-3 w-3" />{fmtBytes(lastSize)}</Badge>}
            </div>
          </div>

          <div className="flex gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900 dark:bg-blue-950/30 dark:text-blue-200">
            <ImageIcon className="h-4 w-4 shrink-0" />
            <span>Large batches are processed sequentially in this tab and may take a while. Transparent PNG → JPEG fills with black. Nothing is uploaded.</span>
          </div>
        </>
      )}
    </div>
  );
}
