"use client";

/** Printer test page — colour bars, step wedge, hairlines and alignment cross. */

import { useMemo, useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { PAPER_SIZES, printerTestPageSvg, type PaperSize } from "@/lib/tools-kit/paper";

export default function PrinterTestPageGeneratorTool() {
  const [size, setSize] = useState<PaperSize>("a4");
  const svg = useMemo(() => printerTestPageSvg(size), [size]);

  return (
    <SvgSheetShell
      svg={svg}
      alt="Printer test page with colour bars, a grey step wedge and alignment marks"
      exportName={`printer-test-${size}`}
      message={`${PAPER_SIZES[size].label} · 色条 + 10 级灰阶 + 4 档细线 + 对齐十字`}
      controls={
        <label className="flex flex-col gap-1 text-sm">
          纸张
          <select value={size} onChange={(e) => setSize(e.target.value as PaperSize)} className="w-56 rounded-md border border-input bg-background px-2 py-1 text-sm">
            {Object.entries(PAPER_SIZES).map(([key, value]) => (
              <option key={key} value={key}>{value.label}</option>
            ))}
          </select>
        </label>
      }
      footnote={
        <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
          <li>色块发白或缺色 → 某个墨盒/鼓组件问题；彩色与黑白分别测一次。</li>
          <li>灰阶最后两格糊成一片 → 墨粉不足或定影温度偏低。</li>
          <li>0.2 pt 细线断开 → 喷头堵塞或分辨率设置过低。</li>
          <li>十字偏心 → 进纸偏移，检查纸盒挡板与双面单元。</li>
        </ul>
      }
    />
  );
}
