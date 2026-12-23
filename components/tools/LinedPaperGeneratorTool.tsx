"use client";

/** Lined paper — ruled sheets at a chosen baseline spacing. */

import { useMemo, useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { PAPER_SIZES, linedPaperSvg, type PaperSize } from "@/lib/tools-kit/paper";

const PRESETS = [
  { label: "宽行 8 mm", line: 8, margin: 25 },
  { label: "标准 7 mm", line: 7, margin: 25 },
  { label: "方格本 5 mm", line: 5, margin: 12 },
];

export default function LinedPaperGeneratorTool() {
  const [size, setSize] = useState<PaperSize>("a4");
  const [lineMm, setLineMm] = useState(8);
  const [ruleMargin, setRuleMargin] = useState(25);
  const [midline, setMidline] = useState(false);
  const [margin, setMargin] = useState(36);

  const svg = useMemo(() => {
    try {
      return linedPaperSvg({ size, margin, lineMm, ruleMarginMm: ruleMargin, midline });
    } catch {
      return linedPaperSvg({ size, margin: 20, lineMm: Math.max(4, Math.min(12, lineMm)), ruleMarginMm: ruleMargin, midline });
    }
  }, [size, margin, lineMm, ruleMargin, midline]);

  return (
    <SvgSheetShell
      svg={svg}
      alt={`Lined paper ${PAPER_SIZES[size].label}`}
      exportName={`lined-paper-${size}`}
      message={`${PAPER_SIZES[size].label} · 行距 ${lineMm} mm${ruleMargin ? ` · 左侧红线 ${ruleMargin} mm` : ""}${midline ? " · 含中线" : ""}`}
      controls={
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setLineMm(preset.line);
                  setRuleMargin(preset.margin);
                }}
                className="rounded-md border px-3 py-1 text-sm hover:bg-muted"
              >
                {preset.label}
              </button>
            ))}
          </div>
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
              行距 (mm)
              <input type="number" min={4} max={15} value={lineMm} onChange={(e) => setLineMm(Number(e.target.value) || 8)} className="w-24 rounded-md border border-input bg-background px-2 py-1 text-sm" />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              左侧红线 (mm)
              <input type="number" min={0} max={60} value={ruleMargin} onChange={(e) => setRuleMargin(Number(e.target.value) || 0)} className="w-24 rounded-md border border-input bg-background px-2 py-1 text-sm" />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={midline} onChange={(e) => setMidline(e.target.checked)} />
              显示中线（练字）
            </label>
          </div>
        </div>
      }
      footnote={<p className="text-xs text-muted-foreground">行距按毫米设定，打印请用 100% 缩放；导出的 SVG 可直接送印刷或存档。</p>}
    />
  );
}
