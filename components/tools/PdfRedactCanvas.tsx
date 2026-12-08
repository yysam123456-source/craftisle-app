"use client";

/** Drag-to-draw redaction boxes on a PDF page preview. Coordinates are normalized 0..1. */

import { useCallback, useEffect, useRef, useState } from "react";

export interface RedactBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function RedactCanvas({
  source,
  bytes,
  pageIndex,
  boxes,
  onChange,
}: {
  source?: string;
  bytes: Uint8Array;
  pageIndex: number;
  boxes: RedactBox[];
  onChange: (boxes: RedactBox[]) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const drawRef = useRef<{ x: number; y: number } | null>(null);
  const [draft, setDraft] = useState<RedactBox | null>(null);

  // Re-render source image when page changes.
  useEffect(() => {
    if (!imgRef.current) return;
    if (source) imgRef.current.src = source;
  }, [source, pageIndex]);

  const point = useCallback((e: React.MouseEvent): { x: number; y: number } | null => {
    const img = imgRef.current;
    if (!img) return null;
    const r = img.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    return {
      x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
      y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
    };
  }, []);

  const onMouseDown = (e: React.MouseEvent) => {
    const p = point(e);
    if (!p) return;
    drawRef.current = p;
    setDraft({ x: p.x, y: p.y, w: 0, h: 0 });
  };

  const onMouseMove = (e: React.MouseEvent) => {
    if (!drawRef.current) return;
    const p = point(e);
    if (!p) return;
    const start = drawRef.current;
    setDraft({
      x: Math.min(start.x, p.x),
      y: Math.min(start.y, p.y),
      w: Math.abs(p.x - start.x),
      h: Math.abs(p.y - start.y),
    });
  };

  const onMouseUp = () => {
    if (draft && draft.w > 0.005 && draft.h > 0.005) onChange([...boxes, draft]);
    drawRef.current = null;
    setDraft(null);
  };

  return (
    <div ref={wrapRef} className="inline-block max-w-full select-none">
      <div
        className="relative inline-block cursor-crosshair overflow-hidden rounded border bg-muted/30"
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={imgRef}
          src={source || "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"}
          alt="Page preview"
          className="block max-h-[420px] max-w-full"
          draggable={false}
        />
        {boxes.map((b, i) => (
          <div
            key={i}
            className="absolute bg-black"
            style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` }}
          />
        ))}
        {draft && (
          <div
            className="absolute border-2 border-red-500 bg-red-500/30"
            style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%`, width: `${draft.w * 100}%`, height: `${draft.h * 100}%` }}
          />
        )}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Drag on the page to mark an area. Black boxes are for preview; redaction is applied when you click the button.
      </p>
    </div>
  );
}
