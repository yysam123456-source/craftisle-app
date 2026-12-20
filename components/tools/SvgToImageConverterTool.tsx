"use client";

/**
 * SVG to Image Converter — rasterise an SVG in the browser at a chosen size.
 * External references (images, fonts, CSS) are NOT loaded: an SVG rendered
 * through an <img> is isolated, so anything it links to is missing.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { createCanvas, fitSize } from "@/lib/tools-kit/image-canvas";
import { MAX_BYTES } from "@/lib/tools-kit/types";

const MAX_SVG_BYTES = 5 * 1024 * 1024;
const MAX_SIDE = 4096;

const TARGETS = [
  { mime: "image/png", label: "PNG (transparent background)", ext: "png" },
  { mime: "image/jpeg", label: "JPEG (white background)", ext: "jpg" },
  { mime: "image/webp", label: "WebP", ext: "webp" },
];

function RasterRunner({ files, clear }: { files: File[]; clear: () => void }) {
  const [width, setWidth] = useState(1024);
  const [mime, setMime] = useState("image/png");
  const [status, setStatus] = useState<"working" | "done" | "error">("working");
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; url: string; width: number; height: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const urlRef = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    []
  );

  const render = useCallback(async () => {
    const file = files[0];
    if (!file) return;
    setStatus("working");
    setMessage(null);

    if (file.size > MAX_SVG_BYTES) {
      setStatus("error");
      setMessage("That SVG is larger than 5 MB — split it or simplify it first.");
      return;
    }

    const text = await file.text();
    if (/<image\b[^>]*href\s*=\s*["']https?:/i.test(text) || /@import|url\(\s*["']?https?:/i.test(text)) {
      setNotice(
        "This SVG references an external image, font or stylesheet. A rasterised SVG is isolated, so those references are not loaded — inline them first for an exact result."
      );
    } else {
      setNotice(null);
    }

    const svgUrl = URL.createObjectURL(new Blob([text], { type: "image/svg+xml" }));
    try {
      const image = new Image();
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () =>
          reject(new Error("The SVG could not be parsed. Check it for malformed markup or external links."));
        image.src = svgUrl;
      });

      const naturalWidth = image.naturalWidth || width;
      const naturalHeight = image.naturalHeight || width;
      const target = fitSize(width, Math.round((width * naturalHeight) / Math.max(1, naturalWidth)), MAX_SIDE);
      const canvas = createCanvas(target.width, target.height);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("This browser did not provide a 2D canvas context.");
      if (mime === "image/jpeg") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((value) => resolve(value), mime, 0.92)
      );
      if (!blob) throw new Error(`This browser could not encode ${mime}.`);

      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(blob);
      setResult({ blob, url: urlRef.current, width: canvas.width, height: canvas.height });
      setStatus("done");
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "The SVG could not be rendered.");
    } finally {
      URL.revokeObjectURL(svgUrl);
    }
  }, [files, mime, width]);

  useEffect(() => {
    void render();
  }, [render]);

  const target = TARGETS.find((entry) => entry.mime === mime) ?? TARGETS[0];

  return (
    <div className="space-y-4" aria-live="polite">
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5">
          <label htmlFor="svgimg-width" className="block text-sm font-medium">
            Output width (px)
          </label>
          <input
            id="svgimg-width"
            type="number"
            min={16}
            max={MAX_SIDE}
            value={width}
            onChange={(event) => setWidth(Number(event.target.value) || 512)}
            className="h-10 w-32 rounded-md border border-input bg-background px-3 text-sm"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="svgimg-format" className="block text-sm font-medium">
            Format
          </label>
          <select
            id="svgimg-format"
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
        <Button type="button" variant="ghost" onClick={clear}>
          Start over
        </Button>
      </div>

      {notice && (
        <p className="rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">{notice}</p>
      )}

      {status === "working" && <p className="text-sm text-muted-foreground">Rasterising…</p>}

      {message && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {message}
        </p>
      )}

      {result && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              onClick={() =>
                downloadBlob(
                  result.blob,
                  `${(files[0]?.name ?? "icon").replace(/\.svg$/i, "")}-${result.width}.${target.ext}`
                )
              }
            >
              Download .{target.ext}
            </Button>
            <span className="text-sm text-muted-foreground">
              {result.width} × {result.height} · {fmtBytes(result.blob.size)}
            </span>
          </div>
          <img
            src={result.url}
            alt={`Rasterised preview at ${result.width} by ${result.height} pixels`}
            className="max-w-full rounded-lg border bg-[repeating-conic-gradient(#f3f4f6_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px] p-2"
          />
        </>
      )}
    </div>
  );
}

export default function SvgToImageConverterTool() {
  return (
    <FileDropShell
      accept=".svg,image/svg+xml"
      maxBytes={MAX_SVG_BYTES}
      instructions="Drop one SVG file (up to 5 MB). It is rasterised in your browser — inline any external image, font or CSS first, because those are not loaded."
      renderResult={(files, { clear }) => <RasterRunner files={files} clear={clear} />}
    />
  );
}
