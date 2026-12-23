"use client";

/** Scientific figure panel maker: even panel grid with A/B/C labels, exported as SVG. */

import { useMemo, useState } from "react";
import { downloadBlob } from "@/lib/tools-kit/download";
import { Button } from "@/components/ui/button";
import { figurePanels } from "@/lib/tools-kit/layout";

const PRESETS = [
  { label: "单栏 85 × 60", width: 85, height: 60 },
  { label: "双栏 170 × 60", width: 170, height: 60 },
  { label: "双栏 170 × 120", width: 170, height: 120 },
  { label: "方图 120 × 120", width: 120, height: 120 },
];

export default function ScientificFigurePanelMakerTool() {
  const [panels, setPanels] = useState(4);
  const [columns, setColumns] = useState(2);
  const [width, setWidth] = useState(170);
  const [height, setHeight] = useState(120);
  const [gap, setGap] = useState(4);
  const [margin, setMargin] = useState(2);
  const [labelSize, setLabelSize] = useState(3);

  const figure = useMemo(() => figurePanels({ panels, columns, width, height, gap, margin }), [panels, columns, width, height, gap, margin]);

  function toSvg(): string {
    const parts: string[] = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}mm" height="${height}mm">`,
      `<rect width="${width}" height="${height}" fill="#ffffff"/>`,
    ];
    for (const panel of figure.panels) {
      parts.push(
        `<rect x="${panel.x.toFixed(2)}" y="${panel.y.toFixed(2)}" width="${panel.width.toFixed(2)}" height="${panel.height.toFixed(2)}" fill="none" stroke="#111827" stroke-width="0.3"/>`,
      );
      parts.push(
        `<text x="${(panel.x + 1).toFixed(2)}" y="${(panel.y + labelSize).toFixed(2)}" font-family="Helvetica, Arial, sans-serif" font-size="${labelSize}" font-weight="bold" fill="#111827">${panel.label}</text>`,
      );
    }
    parts.push("</svg>");
    return parts.join("\n");
  }

  function download() {
    downloadBlob(new Blob([toSvg()], { type: "image/svg+xml" }), "figure-panels.svg");
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ["面板数", panels, setPanels, 1, 8, 1],
          ["列数", columns, setColumns, 1, 4, 1],
          ["总宽（mm）", width, setWidth, 40, 300, 5],
          ["总高（mm）", height, setHeight, 30, 300, 5],
          ["间隙（mm）", gap, setGap, 0, 20, 0.5],
          ["标签字号（mm）", labelSize, setLabelSize, 1.5, 8, 0.5],
        ].map(([label, value, setter, min, max, step]) => (
          <label key={String(label)} className="flex flex-col gap-1 text-sm">
            <span className="text-xs text-muted-foreground">{String(label)}</span>
            <input
              type="number"
              className="h-9 rounded-md border bg-background px-2 tabular-nums"
              value={Number(value)}
              min={Number(min)}
              max={Number(max)}
              step={Number(step)}
              onChange={(event) => (setter as (next: number) => void)(Number(event.target.value) || 0)}
            />
          </label>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className="rounded-full border px-2 py-0.5 text-muted-foreground"
            onClick={() => {
              setWidth(preset.width);
              setHeight(preset.height);
            }}
          >
            {preset.label}
          </button>
        ))}
        <Button size="sm" variant="outline" onClick={download} className="ml-auto">
          下载 SVG
        </Button>
      </div>

      <div className="rounded-lg border bg-white p-3">
        <svg viewBox={`0 0 ${width} ${height}`} className="mx-auto block h-auto w-full max-w-2xl" role="img" aria-label="多面板图布局">
          {figure.panels.map((panel) => (
            <g key={panel.label}>
              <rect x={panel.x} y={panel.y} width={panel.width} height={panel.height} fill="#f1f5f9" stroke="#111827" strokeWidth={0.3} />
              <text x={panel.x + 1} y={panel.y + labelSize} fontSize={labelSize} fontWeight="bold" fill="#111827">
                {panel.label}
              </text>
            </g>
          ))}
        </svg>
      </div>

      <p className="text-xs text-muted-foreground tabular-nums">
        {figure.panels.length} 个面板 · 单面板 {figure.panels[0]?.width.toFixed(1)} × {figure.panels[0]?.height.toFixed(1)} mm ·
        导出 SVG 为真实毫米尺寸，插图位为占位灰块，按面板坐标替换即可。
      </p>
    </div>
  );
}
