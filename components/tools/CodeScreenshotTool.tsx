"use client";

/** Render a snippet as a shareable PNG card: window dots, line numbers, light/dark themes. */

import { useEffect, useRef, useState } from "react";
import { CanvasShell } from "@/components/tools/shells/CanvasShell";
import { DEFAULT_CARD, drawCard, layoutCard, type Language } from "@/lib/tools-kit/code-card";

const SAMPLE = `export function priceOf(items: Item[]): number {
  // sum, rounding once at the end
  const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  return Math.round(total * 100) / 100;
}

const cart: Item[] = [{ sku: "A-1", price: 12.5, qty: 2 }];
console.log(priceOf(cart)); // 25`;

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const MAX_WIDTH = 2400;
const MAX_HEIGHT = 4000;

type Theme = "dark" | "light";

export default function CodeScreenshotTool() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [code, setCode] = useState(SAMPLE);
  const [title, setTitle] = useState("cart.ts");
  const [theme, setTheme] = useState<Theme>("dark");
  const [fontSize, setFontSize] = useState(16);
  const [lineNumbers, setLineNumbers] = useState(true);
  const [size, setSize] = useState({ width: 760, height: 360 });
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const options = { ...DEFAULT_CARD, fontSize, theme, title: title.trim(), lineNumbers };
    const measure = (value: string, size2: number): number => {
      ctx.font = `${size2}px ${MONO}`;
      return ctx.measureText(value).width;
    };

    const body = code.trim() ? code : SAMPLE;
    const layout = layoutCard(body, options, measure);
    const width = Math.max(360, Math.min(MAX_WIDTH, layout.width));
    const height = Math.max(120, Math.min(MAX_HEIGHT, layout.height));

    if (width !== canvas.width || height !== canvas.height) {
      setSize({ width, height });
      setNote(
        layout.width > MAX_WIDTH
          ? `最长一行超过 ${MAX_WIDTH}px，画布按上限裁切；把长行折断再导出更清楚。`
          : layout.height > MAX_HEIGHT
            ? `行数太多，超过 ${MAX_HEIGHT}px，画布按上限裁切。`
            : null
      );
      return;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const drawn = drawCard(ctx, body, options, measure);
    ctx.fillStyle = theme === "dark" ? "#0f172a" : "#eef2f7";
    if (drawn.width < width) ctx.fillRect(drawn.width, 0, width - drawn.width, height);
    if (drawn.height < height) ctx.fillRect(0, drawn.height, width, height - drawn.height);
  }, [code, title, theme, fontSize, lineNumbers, size.width, size.height]);

  const language = languageOfTitle(title);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="code-shot-input" className="text-sm font-medium">
          代码
        </label>
        <textarea
          id="code-shot-input"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          rows={12}
          spellCheck={false}
          className="w-full rounded-md border border-input bg-background p-3 font-mono text-xs"
          placeholder={SAMPLE}
        />
        <p className="text-xs text-muted-foreground">
          语法着色由文件名后缀决定，当前按 <span className="font-mono">{language}</span> 处理。
        </p>
      </div>

      <CanvasShell
        width={size.width}
        height={size.height}
        canvasRef={canvasRef}
        alt={`代码截图：${title || "snippet"}，${theme === "dark" ? "深色" : "浅色"}主题`}
        exportName="code-screenshot"
        message={note}
        controls={
          <>
            <label className="flex flex-col gap-1 text-xs">
              文件名（决定高亮语言）
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="h-9 w-44 rounded-md border border-input bg-background px-2 text-sm"
                placeholder="cart.ts"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              主题
              <select
                value={theme}
                onChange={(event) => setTheme(event.target.value === "light" ? "light" : "dark")}
                className="h-9 rounded-md border border-input bg-background px-2 text-sm"
              >
                <option value="dark">深色</option>
                <option value="light">浅色</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs">
              字号
              <select
                value={String(fontSize)}
                onChange={(event) => setFontSize(Number(event.target.value))}
                className="h-9 rounded-md border border-input bg-background px-2 text-sm"
              >
                <option value="13">13 px</option>
                <option value="16">16 px</option>
                <option value="20">20 px</option>
                <option value="24">24 px</option>
              </select>
            </label>
            <label className="flex items-center gap-2 pb-2 text-sm">
              <input type="checkbox" checked={lineNumbers} onChange={(event) => setLineNumbers(event.target.checked)} />
              行号
            </label>
          </>
        }
        onReset={() => {
          setCode(SAMPLE);
          setTitle("cart.ts");
          setTheme("dark");
          setFontSize(16);
          setLineNumbers(true);
          setNote(null);
        }}
      />
    </div>
  );
}

function languageOfTitle(title: string): Language {
  const match = /\.(ts|tsx|js|jsx|json|py|sh|bash|sql|css|html)$/i.exec(title);
  if (!match) return "text";
  const ext = match[1].toLowerCase();
  if (ext === "ts" || ext === "tsx") return "ts";
  if (ext === "js" || ext === "jsx") return "js";
  if (ext === "json") return "json";
  if (ext === "py") return "python";
  if (ext === "sh" || ext === "bash") return "bash";
  if (ext === "sql") return "sql";
  return "css";
}
