"use client";

/** PDF Info Viewer — page sizes, rotation and the metadata dictionary. */

import { useCallback, useEffect, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { formatPdfInfo, inspectPdf, type PdfInfo } from "@/lib/tools-kit/pdf-ops";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function PdfInfoViewerTool() {
  return (
    <FileDropShell
      accept=".pdf,application/pdf"
      maxBytes={MAX_BYTES.pdf}
      maxFiles={1}
      instructions="Drop a PDF to read its page count, sheet sizes, rotation and metadata. The file is parsed on this device."
      renderResult={(files, { clear }) => <InfoReport file={files[0]} clear={clear} />}
    />
  );
}

function InfoReport({ file, clear }: { file: File; clear: () => void }) {
  const [info, setInfo] = useState<PdfInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setInfo(null);
    setError(null);
    (async () => {
      try {
        const parsed = await inspectPdf(new Uint8Array(await file.arrayBuffer()));
        if (!cancelled) setInfo(parsed);
      } catch (cause) {
        if (!cancelled) setError((cause as Error).message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [file]);

  const copy = useCallback(async () => {
    if (!info) return;
    await navigator.clipboard.writeText(formatPdfInfo(info));
  }, [info]);

  if (error) {
    return (
      <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
        {error} —— 请确认文件未损坏，或先另存为未加密版本。
      </p>
    );
  }
  if (!info) return <p className="text-sm text-muted-foreground">正在解析 {file.name} …</p>;

  const rows: [string, string][] = [
    ["页数", String(info.pageCount)],
    ["文件大小", fmtBytes(file.size)],
    ["标题", info.title || "—"],
    ["作者", info.author || "—"],
    ["主题", info.subject || "—"],
    ["关键词", info.keywords || "—"],
    ["创建工具", info.creator || "—"],
    ["生成工具", info.producer || "—"],
    ["创建时间", info.creationDate ?? "—"],
    ["修改时间", info.modificationDate ?? "—"],
  ];

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-md border">
        <table className="w-full text-sm">
          <tbody>
            {rows.map(([key, value]) => (
              <tr key={key} className="border-b last:border-b-0">
                <th scope="row" className="w-32 bg-muted/40 px-3 py-2 text-left font-medium">{key}</th>
                <td className="break-all px-3 py-2">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-medium">页面尺寸</h3>
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40">
              <tr>
                <th className="px-3 py-2 text-left font-medium">页</th>
                <th className="px-3 py-2 text-left font-medium">尺寸</th>
                <th className="px-3 py-2 text-left font-medium">宽 × 高 (pt)</th>
                <th className="px-3 py-2 text-left font-medium">旋转</th>
              </tr>
            </thead>
            <tbody>
              {info.pages.map((page) => (
                <tr key={page.index} className="border-t">
                  <td className="px-3 py-1.5">{page.index}</td>
                  <td className="px-3 py-1.5">{page.sizeLabel}</td>
                  <td className="px-3 py-1.5 tabular-nums">{page.width} × {page.height}</td>
                  <td className="px-3 py-1.5">{page.rotation ? `${page.rotation}°` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {info.warnings.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-sm text-amber-600">
          {info.warnings.map((warning) => <li key={warning}>{warning}</li>)}
        </ul>
      )}

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={copy}>复制报告</Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => downloadBlob(new Blob([formatPdfInfo(info)], { type: "text/plain;charset=utf-8" }), `${file.name.replace(/\.pdf$/i, "")}-info.txt`)}
        >
          下载 TXT
        </Button>
        <Button size="sm" variant="ghost" onClick={clear}>换一个文件</Button>
      </div>
    </div>
  );
}
