"use client";

/** Mailing labels — addresses in, a sheet that matches a real label stock out. */

import { useMemo, useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { AVERY_5160, AVERY_5163, paginateLabels, parseAddresses, renderLabelPage } from "@/lib/tools-kit/print-grids";

const SAMPLE = ["张伟\n福州市鼓楼区五四路 1 号 1502", "", "李娜\n厦门市思明区湖滨南路 8 号", "", "王芳\n泉州市丰泽区田安路 12 号"].join("\n");

export default function MailingLabelPrinterTool() {
  const [input, setInput] = useState(SAMPLE);
  const [stock, setStock] = useState<"5160" | "5163">("5160");
  const [skip, setSkip] = useState(0);
  const [page, setPage] = useState(0);

  const spec = useMemo(() => ({ ...(stock === "5160" ? AVERY_5160 : AVERY_5163), skip }), [stock, skip]);
  const pages = useMemo(() => paginateLabels(parseAddresses(input), spec), [input, spec]);
  const current = Math.min(page, pages.length - 1);
  const svg = useMemo(() => renderLabelPage(pages[current], spec), [pages, current, spec]);
  const usedSlots = pages[current]?.slots.length ?? 0;

  return (
    <SvgSheetShell
      svg={svg}
      alt={`Mailing label sheet, page ${current + 1} of ${pages.length}`}
      exportName={`labels-${current + 1}`}
      message={`第 ${current + 1}/${pages.length} 页 · 本页 ${usedSlots} 张 · 共 ${
        pages.reduce((sum, p) => sum + p.slots.length, 0)
      } 张标签`}
      controls={
        <div className="space-y-3">
          <label htmlFor="addresses" className="text-sm font-medium">
            地址（空行分隔，或用 --- 分隔）
          </label>
          <textarea
            id="addresses"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            rows={8}
            className="w-full resize-y rounded-md border border-input bg-background p-3 font-mono text-xs shadow-sm"
          />
          <div className="flex flex-wrap items-end gap-4">
            <label className="flex flex-col gap-1 text-sm">
              标签纸
              <select
                value={stock}
                onChange={(event) => setStock(event.target.value as "5160" | "5163")}
                className="rounded-md border border-input bg-background px-2 py-1 text-sm"
              >
                <option value="5160">Avery 5160 · 3 × 10</option>
                <option value="5163">Avery 5163 · 2 × 5</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              跳过已用标签
              <input
                type="number"
                min={0}
                value={skip}
                onChange={(event) => setSkip(Math.max(0, Number(event.target.value) || 0))}
                className="w-24 rounded-md border border-input bg-background px-2 py-1 text-sm"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPage(Math.max(0, current - 1))}
                disabled={current === 0}
                className="rounded-md border px-2 py-1 text-sm disabled:opacity-40"
              >
                上一页
              </button>
              <button
                type="button"
                onClick={() => setPage(Math.min(pages.length - 1, current + 1))}
                disabled={current >= pages.length - 1}
                className="rounded-md border px-2 py-1 text-sm disabled:opacity-40"
              >
                下一页
              </button>
            </div>
          </div>
        </div>
      }
      footnote={
        <p className="text-xs text-muted-foreground">
          导出的是矢量 SVG，打印时选「实际大小 / 100%」，不要选「适应页面」，否则会与标签纸错位。虚线只用于预览对齐。
        </p>
      }
    />
  );
}
