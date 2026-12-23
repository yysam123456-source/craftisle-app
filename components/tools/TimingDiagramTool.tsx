"use client";

/** Draw a digital timing diagram from a one-character-per-clock DSL and export it as PNG. */

import { useEffect, useMemo, useRef, useState } from "react";
import { CanvasShell } from "@/components/tools/shells/CanvasShell";
import { canvasSize, DEFAULT_TIMING, drawTiming, parseWaves } from "@/lib/tools-kit/timing";

const SAMPLE = [
  "# 一个字符 = 一个时钟格，_ 重复上一格的电平",
  "CLK: 01_01_01_",
  "MOSI: 00_11_00_",
  "CS:   1___0___1",
  "MISO: zz_01_zz_",
].join("\n");

export default function TimingDiagramTool() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [text, setText] = useState(SAMPLE);
  const [title, setTitle] = useState("SPI 写时序");
  const [cellWidth, setCellWidth] = useState(DEFAULT_TIMING.cellWidth);

  const doc = useMemo(() => parseWaves(text), [text]);
  const style = useMemo(() => ({ ...DEFAULT_TIMING, cellWidth, title: title.trim() }), [cellWidth, title]);
  const size = canvasSize(doc, style);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size.width, size.height);
    drawTiming(ctx, doc, style);
  }, [doc, style, size.width, size.height]);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="timing-input" className="text-sm font-medium">
          波形（每行一个信号）
        </label>
        <textarea
          id="timing-input"
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={8}
          spellCheck={false}
          className="w-full rounded-md border border-input bg-background p-3 font-mono text-xs"
          placeholder={SAMPLE}
        />
        <p className="text-xs text-muted-foreground">
          只认 0 1 x z，<span className="font-mono">_</span> 或 <span className="font-mono">.</span> 表示重复上一格；各行格数要一致。
        </p>
      </div>

      {doc.issues.length ? (
        <ul className="space-y-1 rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-xs text-amber-700">
          {doc.issues.map((issue) => (
            <li key={issue}>· {issue}</li>
          ))}
        </ul>
      ) : null}

      <CanvasShell
        width={size.width}
        height={size.height}
        canvasRef={canvasRef}
        alt={`时序图：${doc.waves.length} 条信号，${doc.cells} 个时钟`}
        exportName="timing-diagram"
        message={size.width >= 3200 || size.height >= 2400 ? "图很大，已按画布上限裁切；缩短信号或减少格数更清楚。" : null}
        controls={
          <>
            <label className="flex flex-col gap-1 text-xs">
              标题
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="h-9 w-48 rounded-md border border-input bg-background px-2 text-sm"
                placeholder="SPI 写时序"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              格宽
              <select
                value={String(cellWidth)}
                onChange={(event) => setCellWidth(Number(event.target.value))}
                className="h-9 rounded-md border border-input bg-background px-2 text-sm"
              >
                <option value="22">22 px（紧凑）</option>
                <option value="34">34 px</option>
                <option value="46">46 px（宽松）</option>
              </select>
            </label>
          </>
        }
        onReset={() => {
          setText(SAMPLE);
          setTitle("SPI 写时序");
          setCellWidth(DEFAULT_TIMING.cellWidth);
        }}
      />
    </div>
  );
}
