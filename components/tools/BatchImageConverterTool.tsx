"use client";

/**
 * Batch Image Converter — convert many images to JPG / PNG / WebP and hand back
 * one ZIP. HEIC goes through the existing dynamic heic2any import; TIFF is not
 * supported here (the universal converter handles it).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { createZip } from "@/lib/file-toolbox";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { bitmapFromFile, encodeBitmap, fitSize } from "@/lib/tools-kit/image-canvas";
import { MAX_BYTES } from "@/lib/tools-kit/types";

const TARGETS = [
  { mime: "image/jpeg", label: "JPEG", ext: "jpg" },
  { mime: "image/png", label: "PNG", ext: "png" },
  { mime: "image/webp", label: "WebP", ext: "webp" },
];

interface Converted {
  name: string;
  bytes: Uint8Array;
  before: number;
  after: number;
}

/** HEIC and HEIF need the optional decoder; everything else goes straight through. */
async function decodeToBitmap(file: File, maxSide: number) {
  const isHeic = /\.hei[cf]$/i.test(file.name) || /image\/hei[cf]/i.test(file.type);
  if (!isHeic) return bitmapFromFile(file, { maxSide });

  try {
    const module_ = (await import("heic2any")) as unknown as { default?: unknown };
    const convert = (
      typeof module_.default === "function" ? module_.default : (module_ as unknown as (options: object) => Promise<unknown>)
    ) as (options: { blob: Blob; toType?: string; quality?: number }) => Promise<Blob | Blob[]>;
    const output = await convert({ blob: file, toType: "image/png", quality: 0.92 });
    const blob = Array.isArray(output) ? output[0] : output;
    return bitmapFromFile(blob, { maxSide });
  } catch {
    return {
      ok: false as const,
      issues: [{ message: "HEIC decoding failed — the browser could not run the HEIC module for this file." }],
    };
  }
}

function BatchRunner({ files, clear }: { files: File[]; clear: () => void }) {
  const [mime, setMime] = useState("image/jpeg");
  const [quality, setQuality] = useState(90);
  const [maxSideText, setMaxSideText] = useState("2048");
  const [status, setStatus] = useState<"idle" | "running" | "done">("idle");
  const [progress, setProgress] = useState(0);
  const [converted, setConverted] = useState<Converted[]>([]);
  const [failures, setFailures] = useState<{ name: string; reason: string }[]>([]);
  const urlRef = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    []
  );

  const target = TARGETS.find((entry) => entry.mime === mime) ?? TARGETS[0];

  const run = useCallback(async () => {
    setStatus("running");
    setProgress(0);
    setConverted([]);
    setFailures([]);

    const maxSide = Math.max(64, Math.min(8192, Number(maxSideText) || 2048));
    const done: Converted[] = [];
    const failed: { name: string; reason: string }[] = [];

    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      if (/\.tiff?$/i.test(file.name) || /image\/tiff/i.test(file.type)) {
        failed.push({
          name: file.name,
          reason: "TIFF is not supported here — use the Universal File Converter for TIFF input.",
        });
        setProgress(Math.round(((index + 1) / files.length) * 100));
        continue;
      }

      const decoded = await decodeToBitmap(file, maxSide);
      if (!decoded.ok) {
        failed.push({ name: file.name, reason: decoded.issues[0].message });
        setProgress(Math.round(((index + 1) / files.length) * 100));
        continue;
      }

      const bmp = decoded.value;
      const blob = await encodeBitmap(bmp, mime, quality / 100);
      if (!blob.ok) {
        failed.push({ name: file.name, reason: blob.issues[0].message });
        setProgress(Math.round(((index + 1) / files.length) * 100));
        continue;
      }

      const bytes = new Uint8Array(await blob.value.arrayBuffer());
      done.push({
        name: `${file.name.replace(/\.[^.]+$/, "")}.${target.ext}`,
        bytes,
        before: file.size,
        after: bytes.length,
      });
      setProgress(Math.round(((index + 1) / files.length) * 100));
    }

    setConverted(done);
    setFailures(failed);
    setStatus("done");
  }, [files, maxSideText, mime, quality, target.ext]);

  const downloadZip = useCallback(async () => {
    if (converted.length === 0) return;
    const zip = await createZip(converted.map((entry) => ({ path: entry.name, data: entry.bytes })));
    downloadBlob(new Blob([zip as BlobPart], { type: "application/zip" }), "converted-images.zip");
  }, [converted]);

  const totalAfter = converted.reduce((sum, entry) => sum + entry.after, 0);

  return (
    <div className="space-y-4" aria-live="polite">
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5">
          <label htmlFor="bic-format" className="block text-sm font-medium">
            Convert to
          </label>
          <select
            id="bic-format"
            value={mime}
            onChange={(event) => setMime(event.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            {TARGETS.map((entry) => (
              <option key={entry.mime} value={entry.mime}>
                {entry.label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="bic-quality" className="block text-sm font-medium">
            Quality · {quality}
          </label>
          <input
            id="bic-quality"
            type="range"
            min={40}
            max={100}
            value={quality}
            onChange={(event) => setQuality(Number(event.target.value))}
            className="w-40"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="bic-max" className="block text-sm font-medium">
            Longest side (px)
          </label>
          <input
            id="bic-max"
            type="number"
            min={64}
            max={8192}
            value={maxSideText}
            onChange={(event) => setMaxSideText(event.target.value)}
            className="h-10 w-32 rounded-md border border-input bg-background px-3 text-sm"
          />
        </div>
        <Button type="button" onClick={() => void run()} disabled={status === "running"}>
          {status === "running" ? `Converting… ${progress}%` : `Convert ${files.length} file(s)`}
        </Button>
        {converted.length > 0 && (
          <Button type="button" variant="outline" onClick={() => void downloadZip()}>
            Download ZIP ({converted.length})
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={clear} disabled={status === "running"}>
          Start over
        </Button>
      </div>

      {status === "running" && (
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${progress}%` }} />
        </div>
      )}

      {failures.length > 0 && (
        <div className="space-y-1 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <p className="font-medium">{failures.length} file(s) could not be converted:</p>
          <ul className="list-disc space-y-0.5 pl-5">
            {failures.map((failure) => (
              <li key={failure.name}>
                {failure.name} — {failure.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {converted.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            {converted.length} of {files.length} converted · {fmtBytes(totalAfter)} total. Failures never block
            the rest of the batch.
          </p>
          <ul className="space-y-1 text-sm">
            {converted.map((entry) => (
              <li key={entry.name} className="flex justify-between gap-4 border-b py-0.5">
                <span className="truncate">{entry.name}</span>
                <span className="shrink-0 font-mono text-muted-foreground">
                  {fmtBytes(entry.before)} → {fmtBytes(entry.after)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {status === "idle" && (
        <p className="text-sm text-muted-foreground">
          {files.length} file(s) ready. HEIC is decoded with a 1.3 MB module that downloads the first time
          it is needed; AVIF depends on your browser; TIFF is not supported here.
        </p>
      )}
    </div>
  );
}

export default function BatchImageConverterTool() {
  return (
    <FileDropShell
      accept="image/*,.heic,.heif"
      multiple
      maxFiles={30}
      maxBytes={MAX_BYTES.image}
      instructions="Drop up to 30 images. Pick a target format, convert, and download one ZIP. HEIC is decoded locally; TIFF is not supported here."
      renderResult={(files, { clear }) => <BatchRunner files={files} clear={clear} />}
    />
  );
}
