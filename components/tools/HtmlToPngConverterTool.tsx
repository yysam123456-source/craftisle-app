"use client";

/** Self-contained HTML → PNG via SVG foreignObject, drawn into CanvasShell. */

import { useEffect, useRef, useState } from "react";
import { CanvasShell } from "@/components/tools/shells/CanvasShell";
import { Textarea } from "@/components/ui/textarea";
import { htmlToPng, htmlWarnings } from "@/lib/tools-kit/dom-to-image";

export default function HtmlToPngConverterTool() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [html, setHtml] = useState('<div style="font-family:sans-serif;padding:24px"><h2 style="color:#336699">Hello from HTML</h2><p>Self-contained markup and CSS only.</p></div>');
  const [width, setWidth] = useState(800);
  const [height, setHeight] = useState(600);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setMessage(null);
    void htmlToPng(html, { width, height, scale: 1 })
      .then(async (outcome) => {
        if (cancelled) return;
        if (!outcome.ok) {
          setMessage(outcome.issues[0].message);
          return;
        }
        const canvas = canvasRef.current;
        if (!canvas) return;
        const bitmap = await createImageBitmap(outcome.value.blob);
        const context = canvas.getContext("2d");
        if (!context) return;
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        const warnings = htmlWarnings(html);
        setMessage(warnings.length > 0 ? warnings.join(" ") : null);
      })
      .catch(() => {
        if (!cancelled) setMessage("The snapshot could not be drawn in this browser.");
      });
    return () => {
      cancelled = true;
    };
  }, [html, width, height]);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="h2p-html" className="block text-sm font-medium">Self-contained HTML</label>
          <Textarea
            id="h2p-html"
            value={html}
            rows={12}
            spellCheck={false}
            onChange={(event) => setHtml(event.target.value)}
            className="font-mono text-xs min-h-[260px]"
          />
        </div>
        <div className="space-y-3">
          <div className="flex flex-wrap gap-4">
            <div className="space-y-1.5">
              <label htmlFor="h2p-width" className="block text-sm font-medium">Width (px)</label>
              <input id="h2p-width" type="number" min={1} max={4096} value={width}
                onChange={(event) => setWidth(Number(event.target.value))}
                className="h-10 w-28 rounded-md border border-input bg-background px-3 text-sm" />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="h2p-height" className="block text-sm font-medium">Height (px)</label>
              <input id="h2p-height" type="number" min={1} max={4096} value={height}
                onChange={(event) => setHeight(Number(event.target.value))}
                className="h-10 w-28 rounded-md border border-input bg-background px-3 text-sm" />
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            No JavaScript is executed and no external image, font or CSS is loaded. Safari may render
            foreignObject differently from Chrome; unsupported CSS can degrade. Output is capped at 4096 px.
          </p>
        </div>
      </div>

      <CanvasShell
        width={width}
        height={height}
        canvasRef={canvasRef}
        alt="Preview of the rendered HTML snapshot"
        exportName="html-snapshot"
        message={message}
      />

      <p className="text-sm text-muted-foreground">
        The snapshot is produced in your browser with an SVG foreignObject and canvas. Nothing is uploaded.
      </p>
    </div>
  );
}
