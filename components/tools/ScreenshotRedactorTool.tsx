"use client";

/** Screenshot redactor: draw black boxes over anything private, then export a clean PNG. */

import { useRef, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { normalizeRect, scaleRect, type RedactionRect } from "@/lib/tools-kit/layout";
import { MAX_BYTES } from "@/lib/tools-kit/types";

const PREVIEW_WIDTH = 720;

export default function ScreenshotRedactorTool() {
  return (
    <FileDropShell
      accept="image/*"
      maxBytes={MAX_BYTES.image}
      maxFiles={1}
      instructions="Drop a screenshot and drag over the parts to hide. Boxes are drawn at full resolution on export, so text underneath cannot be recovered by zooming."
      renderResult={(files) => <Redactor file={files[0]} />}
    />
  );
}

type Loaded = { image: HTMLImageElement; width: number; height: number; scale: number };

function Redactor({ file }: { file: File }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [rects, setRects] = useState<RedactionRect[]>([]);
  const [draft, setDraft] = useState<RedactionRect | null>(null);
  const [error, setError] = useState<string | null>(null);
  const startRef = useRef<{ x: number; y: number } | null>(null);

  async function load() {
    try {
      const url = URL.createObjectURL(file);
      const image = new Image();
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error("浏览器无法解码这张图片。"));
        image.src = url;
      });
      const scale = Math.min(1, PREVIEW_WIDTH / image.naturalWidth);
      setLoaded({ image, width: image.naturalWidth, height: image.naturalHeight, scale });
      setRects([]);
      URL.revokeObjectURL(url);
    } catch (cause) {
      setError((cause as Error).message);
    }
  }

  function point(event: React.PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const scale = loaded ? loaded.scale : 1;
    return { x: (event.clientX - rect.left) / scale, y: (event.clientY - rect.top) / scale };
  }

  function exportPng() {
    if (!loaded) return;
    const canvas = document.createElement("canvas");
    canvas.width = loaded.width;
    canvas.height = loaded.height;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(loaded.image, 0, 0);
    context.fillStyle = "#000000";
    for (const rect of rects) {
      const scaled = scaleRect(rect, 1);
      context.fillRect(scaled.x, scaled.y, scaled.width, scaled.height);
    }
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, `redacted-${file.name.replace(/\.[^.]+$/, "")}.png`);
    }, "image/png");
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={load}>
          载入图片
        </Button>
        <Button size="sm" variant="outline" onClick={() => setRects((current) => current.slice(0, -1))} disabled={!rects.length}>
          撤销上一个
        </Button>
        <Button size="sm" variant="outline" onClick={() => setRects([])} disabled={!rects.length}>
          清空
        </Button>
        <Button size="sm" onClick={exportPng} disabled={!loaded}>
          导出 PNG
        </Button>
        <span className="text-xs text-muted-foreground tabular-nums">
          {loaded ? `${loaded.width} × ${loaded.height} · ${rects.length} 个遮盖块` : file.name}
        </span>
      </div>

      {error ? <p className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">{error}</p> : null}

      {loaded ? (
        <div
          className="relative select-none overflow-hidden rounded-md border"
          style={{ width: loaded.width * loaded.scale, maxWidth: "100%" }}
          onPointerDown={(event) => {
            const start = point(event);
            startRef.current = start;
            setDraft(normalizeRect(start, start));
          }}
          onPointerMove={(event) => {
            if (!startRef.current) return;
            setDraft(normalizeRect(startRef.current, point(event)));
          }}
          onPointerUp={(event) => {
            if (!startRef.current) return;
            const rect = normalizeRect(startRef.current, point(event));
            startRef.current = null;
            setDraft(null);
            if (rect.width > 3 && rect.height > 3) setRects((current) => [...current, rect]);
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={loaded.image.src} alt="待遮盖的截图" style={{ width: loaded.width * loaded.scale, display: "block" }} draggable={false} />
          {[...rects, ...(draft ? [draft] : [])].map((rect, index) => (
            <div
              key={index}
              className="pointer-events-none absolute bg-black"
              style={{
                left: rect.x * loaded.scale,
                top: rect.y * loaded.scale,
                width: rect.width * loaded.scale,
                height: rect.height * loaded.scale,
              }}
            />
          ))}
        </div>
      ) : null}

      <p className="text-xs text-muted-foreground">遮盖是实心黑色，导出时按原图分辨率绘制，不会只覆盖预览层；原图不会被修改。</p>
    </div>
  );
}
