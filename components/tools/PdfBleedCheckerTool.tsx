"use client";

/** PDF Bleed Checker — does the artwork run past the trim line? */

import { useEffect, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { analyzeBleed, type BleedReport } from "@/lib/tools-kit/pdf-pages";
import { MAX_BYTES } from "@/lib/tools-kit/types";
import { usePdfBytes } from "@/components/tools/pdf/usePdfBytes";

export default function PdfBleedCheckerTool() {
  return (
    <FileDropShell
      accept=".pdf,application/pdf"
      maxBytes={MAX_BYTES.pdf}
      maxFiles={1}
      instructions="A print file needs artwork past the trim line, usually 3 mm. Drop the PDF to see the trim, bleed and media boxes each page really declares."
      renderResult={(files, { clear }) => <Checker file={files[0]} clear={clear} />}
    />
  );
}

function Checker({ file, clear }: { file: File; clear: () => void }) {
  const { bytes, error: readError } = usePdfBytes(file);
  const [required, setRequired] = useState(3);
  const [report, setReport] = useState<BleedReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!bytes) return;
    let cancelled = false;
    (async () => {
      try {
        const result = await analyzeBleed(bytes, required);
        if (!cancelled) {
          setReport(result);
          setError(null);
        }
      } catch (cause) {
        if (!cancelled) setError((cause as Error).message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bytes, required]);

  const summary = report
    ? report.failing === 0
      ? `全部 ${report.pages.length} 页出血达标（≥ ${report.requiredMm} mm）。`
      : `${report.failing} / ${report.pages.length} 页出血不足。`
    : "正在检查…";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1 text-sm">
          要求出血 (mm)
          <input
            type="number"
            min={0}
            max={10}
            value={required}
            onChange={(event) => setRequired(Math.max(0, Math.min(10, Number(event.target.value) || 0)))}
            className="w-24 rounded-md border border-input bg-background px-2 py-1 text-sm"
          />
        </label>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>

      {(readError || error) && <p role="alert" className="text-sm text-destructive">{readError ?? error}</p>}

      {report && (
        <div className="space-y-3">
          <p className={report.failing === 0 ? "text-sm text-emerald-600" : "text-sm text-amber-600"}>{summary}</p>
          {report.noBleedAtAll && (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800">
              整份文件都没有 TrimBox：说明它是办公文档或屏幕稿，不是印刷文件。印厂通常要求「成品尺寸 + 3 mm 出血」并显式写入 TrimBox。
            </p>
          )}
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40">
                <tr>
                  <th className="px-2 py-2 text-left font-medium">页</th>
                  <th className="px-2 py-2 text-left font-medium">成品</th>
                  <th className="px-2 py-2 text-left font-medium">上</th>
                  <th className="px-2 py-2 text-left font-medium">右</th>
                  <th className="px-2 py-2 text-left font-medium">下</th>
                  <th className="px-2 py-2 text-left font-medium">左</th>
                  <th className="px-2 py-2 text-left font-medium">判定</th>
                </tr>
              </thead>
              <tbody>
                {report.pages.map((page) => (
                  <tr key={page.index} className="border-t">
                    <td className="px-2 py-1.5">{page.index}</td>
                    <td className="px-2 py-1.5 tabular-nums">{page.trimMm.width} × {page.trimMm.height}</td>
                    {(["top", "right", "bottom", "left"] as const).map((side) => {
                      const value = Math.max(page.bleedMm[side], page.roomMm[side]);
                      return (
                        <td key={side} className={`px-2 py-1.5 tabular-nums ${value < report.requiredMm ? "text-destructive" : ""}`}>
                          {value.toFixed(1)}
                        </td>
                      );
                    })}
                    <td className="px-2 py-1.5">{page.ok ? "OK" : page.trimDeclared ? "不足" : "无 TrimBox"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            数值取「出血框」与「纸张框」中更大的一侧，单位 mm，正值表示超出裁切线。没有出血框时按页面外延计算——若页面本身已是成品尺寸，即为 0。
          </p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => downloadBlob(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }), "bleed-report.json")}
          >
            下载 JSON 报告
          </Button>
        </div>
      )}
    </div>
  );
}
