"use client";

/** Quilt layout: block grid with sashing and borders, plus the finished size and strip estimate. */

import { useMemo, useState } from "react";
import { quiltLayout } from "@/lib/tools-kit/layout";

const PATTERNS = ["#dbeafe", "#fde68a", "#fecaca", "#bbf7d0", "#e9d5ff", "#fed7aa"];

export default function QuiltLayoutDesignerTool() {
  const [blockWidth, setBlockWidth] = useState(12);
  const [blockHeight, setBlockHeight] = useState(12);
  const [columns, setColumns] = useState(5);
  const [rows, setRows] = useState(6);
  const [sashing, setSashing] = useState(2);
  const [border, setBorder] = useState(4);

  const quilt = useMemo(() => quiltLayout({ blockWidth, blockHeight, columns, rows, sashing, border }), [blockWidth, blockHeight, columns, rows, sashing, border]);
  const pad = 16;
  const viewWidth = quilt.finishedWidth + pad * 2;
  const viewHeight = quilt.finishedHeight + pad * 2;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ["块宽（in）", blockWidth, setBlockWidth, 2, 24, 0.5],
          ["块高（in）", blockHeight, setBlockHeight, 2, 24, 0.5],
          ["列数", columns, setColumns, 1, 12, 1],
          ["行数", rows, setRows, 1, 12, 1],
          ["分隔条宽（in）", sashing, setSashing, 0, 6, 0.25],
          ["边框宽（in）", border, setBorder, 0, 12, 0.5],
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

      <div className="overflow-auto rounded-lg border bg-muted/20 p-2">
        <svg viewBox={`0 0 ${viewWidth} ${viewHeight}`} className="mx-auto block h-auto w-full max-w-xl" role="img" aria-label="被子布局预览">
          <rect x={pad} y={pad} width={quilt.finishedWidth} height={quilt.finishedHeight} fill="#f8fafc" stroke="currentColor" strokeOpacity="0.3" />
          {quilt.blocks.map((block) => (
            <rect
              key={`${block.row}-${block.column}`}
              x={pad + block.x}
              y={pad + block.y}
              width={block.finishedWidth}
              height={block.finishedHeight}
              fill={PATTERNS[(block.row + block.column) % PATTERNS.length]}
              stroke="currentColor"
              strokeOpacity="0.25"
            />
          ))}
        </svg>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["成品尺寸", `${quilt.finishedWidth} × ${quilt.finishedHeight} in`],
          ["块数", `${quilt.blockCount}`],
          ["分隔条合计", `${quilt.stripInches.toFixed(1)} in² 需要`],
          ["按 42 in 幅宽", `${Math.ceil(quilt.stripInches / 42 / 36)} 码布料`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-md border p-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-0.5 text-sm font-medium tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        尺寸按成品计（已含缝份之外的实际尺寸）；分隔条估算按面积除以 42 英寸幅宽折算，实际裁剪要留出拼接余量，通常再加 10%。
      </p>
    </div>
  );
}
