"use client";

/**
 * Quote Image Maker — text on a coloured or gradient canvas, drawn with system
 * fonts only (no webfont is downloaded, so glyphs differ per device).
 */

import { useEffect, useRef, useState } from "react";
import { CanvasShell } from "@/components/tools/shells/CanvasShell";
import { isDarkColor } from "@/lib/tools-kit/image-pixel";

const SIZES = [
  { value: "1080", label: "1080 × 1080 (square)" },
  { value: "1200", label: "1200 × 630 (link card)" },
  { value: "1600", label: "1600 × 900 (wide)" },
];

/** Break text into lines that fit `maxWidth`. */
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let current = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth || !current) {
        current = candidate;
      } else {
        lines.push(current);
        current = word;
      }
    }
    lines.push(current);
  }
  return lines.filter((line) => line.length > 0);
}

export default function QuoteImageMakerTool() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [text, setText] = useState("Simplicity is the soul of efficiency.");
  const [author, setAuthor] = useState("Austin Freeman");
  const [sizeKey, setSizeKey] = useState("1080");
  const [background, setBackground] = useState("#111827");
  const [foreground, setForeground] = useState("#f8fafc");
  const [fontScale, setFontScale] = useState(6);
  const [align, setAlign] = useState<CanvasTextAlign>("center");
  const [padding, setPadding] = useState(80);
  const [message, setMessage] = useState<string | null>(null);

  const dims = SIZES.find((entry) => entry.value === sizeKey) ?? SIZES[0];
  const [targetWidth, targetHeight] = dims.value.split("x").length > 1
    ? (dims.value.split("x").map(Number) as [number, number])
    : [Number(dims.value), Number(dims.value)];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (!text.trim()) {
      ctx.fillStyle = "#94a3b8";
      ctx.font = "18px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Type a quote to see it here", canvas.width / 2, canvas.height / 2);
      return;
    }

    const fontSize = Math.round((canvas.width * fontScale) / 100);
    ctx.fillStyle = foreground;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.font = `600 ${fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;

    const maxWidth = canvas.width - padding * 2;
    const lines = wrapText(ctx, text, maxWidth);
    const lineHeight = fontSize * 1.25;
    const authorSize = Math.round(fontSize * 0.45);
    const totalHeight = lines.length * lineHeight + (author ? authorSize * 2 : 0);
    let y = (canvas.height - totalHeight) / 2 + lineHeight / 2;

    const x = align === "center" ? canvas.width / 2 : align === "right" ? canvas.width - padding : padding;

    for (const line of lines) {
      ctx.fillText(line, x, y);
      y += lineHeight;
    }

    if (author.trim()) {
      y += authorSize * 0.5;
      ctx.font = `400 ${authorSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
      ctx.globalAlpha = 0.8;
      ctx.fillText(`— ${author.trim()}`, x, y + authorSize / 2);
      ctx.globalAlpha = 1;
    }
  }, [align, author, background, fontScale, foreground, padding, text, targetWidth, targetHeight]);

  return (
    <CanvasShell
      width={targetWidth}
      height={targetHeight}
      canvasRef={canvasRef}
      alt={`Quote image: ${text.slice(0, 60)}${text.length > 60 ? "…" : ""}`}
      exportName="quote"
      message={message}
      onReset={() => {
        setText("");
        setAuthor("");
        setMessage(null);
      }}
      controls={
        <>
          <div className="min-w-[18rem] flex-1 space-y-1.5">
            <label htmlFor="qim-text" className="block text-sm font-medium">
              Quote
            </label>
            <textarea
              id="qim-text"
              value={text}
              rows={3}
              onChange={(event) => setText(event.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="qim-author" className="block text-sm font-medium">
              Attribution
            </label>
            <input
              id="qim-author"
              type="text"
              value={author}
              onChange={(event) => setAuthor(event.target.value)}
              className="h-10 w-44 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="qim-size" className="block text-sm font-medium">
              Canvas
            </label>
            <select
              id="qim-size"
              value={sizeKey}
              onChange={(event) => setSizeKey(event.target.value)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              {SIZES.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="qim-bg" className="block text-sm font-medium">
              Background
            </label>
            <input
              id="qim-bg"
              type="color"
              value={background}
              onChange={(event) => {
                setBackground(event.target.value);
                // Keep the text readable: flip the ink when the background flips.
                setForeground(
                  isDarkColor({
                    r: parseInt(event.target.value.slice(1, 3), 16),
                    g: parseInt(event.target.value.slice(3, 5), 16),
                    b: parseInt(event.target.value.slice(5, 7), 16),
                  })
                    ? "#f8fafc"
                    : "#111827"
                );
              }}
              className="h-10 w-16 rounded-md border border-input bg-background"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="qim-fg" className="block text-sm font-medium">
              Text colour
            </label>
            <input
              id="qim-fg"
              type="color"
              value={foreground}
              onChange={(event) => setForeground(event.target.value)}
              className="h-10 w-16 rounded-md border border-input bg-background"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="qim-scale" className="block text-sm font-medium">
              Text size · {fontScale}% of width
            </label>
            <input
              id="qim-scale"
              type="range"
              min={3}
              max={12}
              value={fontScale}
              onChange={(event) => setFontScale(Number(event.target.value))}
              className="w-40"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="qim-align" className="block text-sm font-medium">
              Alignment
            </label>
            <select
              id="qim-align"
              value={align}
              onChange={(event) => setAlign(event.target.value as CanvasTextAlign)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="left">Left</option>
              <option value="center">Centre</option>
              <option value="right">Right</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="qim-pad" className="block text-sm font-medium">
              Margin · {padding}px
            </label>
            <input
              id="qim-pad"
              type="range"
              min={24}
              max={200}
              value={padding}
              onChange={(event) => setPadding(Number(event.target.value))}
              className="w-40"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            System fonts only — no webfont is downloaded, so the exact glyphs depend on the device that renders
            the PNG. There is no rich text, no per-word colour and no image background.
          </p>
        </>
      }
    />
  );
}
