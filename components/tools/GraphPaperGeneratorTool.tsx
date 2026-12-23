"use client";

/** Graph paper — a grid whose pitch is a whole number of millimetres. */

import { useMemo, useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { PAPER_SIZES, graphPaperSvg, type PaperSize } from "@/lib/tools-kit/paper";

export default function GraphPaperGeneratorTool() {
  const [size, setSize] = useState<PaperSize>("a4");
  const [pitch, setPitch] = useState(5);
  const [major, setMajor] = useState(4);
  const [style, setStyle] = useState<"lines" | "dots" | "isometric">("lines");
  const [margin, setMargin] = useState(28);

  const svg = useMemo(() => graphPaperSvg({ size, margin, pitchMm: pitch, majorEvery: major, style }), [size, margin, pitch, major, style]);
  const label = style === "dots" ? "点阵纸" : style === "isometric" ? "等距网格纸" : "方格纸";

  return (
    <SvgSheetShell
      svg={svg}
      alt={`${label} ${PAPER_SIZES[size].label}`}
      exportName={`${style}-paper-${size}`}
      message={`${label} · ${PAPER_SIZES[size].label} · 格距 ${pitch} mm${major > 0 ? ` · 每 ${major} 格加粗` : ""}`}
      controls={
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex flex-col gap-1 text-sm">
            纸张
            <select value={size} onChange={(e) => setSize(e.target.value as PaperSize)} className="rounded-md border border-input bg-background px-2 py-1 text-sm">
              {Object.entries(PAPER_SIZES).map(([key, value]) => (
                <option key={key} value={key}>{value.label}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            样式
            <select value={style} onChange={(e) => setStyle(e.target.value as "lines" | "dots" | "isometric")} className="rounded-md border border-input bg-background px-2 py-1 text-sm">
              <option value="lines">方格</option>
              <option value="dots">点阵</option>
              <option value="isometric">等距</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            格距 (mm)
            <input type="number" min={2} max={20} step={1} value={pitch} onChange={(e) => setPitch(Number(e.target.value) || 5)} className="w-24 rounded-md border border-input bg-background px-2 py-1 text-sm" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            加粗间隔
            <input type="number" min={0} max={10} value={major} onChange={(e) => setMajor(Number(e.target.value) || 0)} className="w-20 rounded-md border border-input bg-background px-2 py-1 text-sm" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            页边距 (pt)
            <input type="number" min={0} max={80} value={margin} onChange={(e) => setMargin(Number(e.target.value) || 0)} className="w-20 rounded-md border border-input bg-background px-2 py-1 text-sm" />
          </label>
        </div>
      }
      footnote={<p className="text-xs text-muted-foreground">打印时选「实际大小 / 100%」，格距才与尺子对得上；「适应页面」会把整张图缩放，毫米就失真了。</p>}
    />
  );
}
