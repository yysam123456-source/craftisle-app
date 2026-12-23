"use client";

/** Cell-level diff between two .xlsx files. */

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { downloadText } from "@/lib/tools-kit/download";
import { MAX_BYTES } from "@/lib/tools-kit/types";
import { diffWorkbookReport, diffWorkbooks, readXlsx, type Workbook, type WorkbookDiff } from "@/lib/tools-kit/xlsx";

export default function CompareExcelWorkbooksTool() {
  return (
    <FileDropShell
      accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      maxBytes={MAX_BYTES.csv}
      maxFiles={2}
      instructions="Drop two .xlsx workbooks — the older one first. Every sheet that exists in both is compared cell by cell, so a moved decimal or a re-typed date shows up with its address."
      renderResult={(files, { clear }) => <Comparer files={files} clear={clear} />}
    />
  );
}

function Comparer({ files, clear }: { files: File[]; clear: () => void }) {
  const [diff, setDiff] = useState<WorkbookDiff | null>(null);
  const [labels, setLabels] = useState<[string, string]>(["", ""]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    let alive = true;
    setBusy(true);
    setError(null);
    setDiff(null);

    (async () => {
      try {
        if (files.length < 2) {
          setError("需要两个文件：先旧后新。");
          return;
        }
        const read = await Promise.all(files.slice(0, 2).map(async (file) => ({ file, result: await readXlsx(new Uint8Array(await file.arrayBuffer())) })));
        if (!alive) return;
        for (const item of read) {
          if (!item.result.ok) {
            setError(`${item.file.name}：${item.result.issues[0].message}`);
            return;
          }
        }
        const before = read[0].result as { ok: true; value: Workbook };
        const after = read[1].result as { ok: true; value: Workbook };
        setDiff(diffWorkbooks(before.value, after.value));
        setLabels([files[0].name, files[1].name]);
      } catch (cause) {
        if (alive) setError((cause as Error).message);
      } finally {
        if (alive) setBusy(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [files]);

  if (busy) return <p className="text-sm text-muted-foreground">正在比对两个工作簿…</p>;
  if (error) {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm text-destructive">{error}</p>
        <Button variant="ghost" onClick={clear}>重新选择</Button>
      </div>
    );
  }
  if (!diff) return null;

  return (
    <div className="space-y-5">
      <p className="text-xs text-muted-foreground">{labels[0]} → {labels[1]}</p>

      {diff.identical ? (
        <p className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm text-emerald-700">
          两个工作簿的单元格内容完全一致。
        </p>
      ) : (
        <p className="rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-sm text-amber-700">
          {diff.changedCells.length} 个单元格不同
          {diff.addedSheets.length ? ` · 新增表 ${diff.addedSheets.join("、")}` : ""}
          {diff.removedSheets.length ? ` · 少了的表 ${diff.removedSheets.join("、")}` : ""}
        </p>
      )}

      {diff.changedCells.length ? (
        <div className="max-h-96 overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-1 pr-3 font-normal">表</th>
                <th className="py-1 pr-3 font-normal">单元格</th>
                <th className="py-1 pr-3 font-normal">旧值</th>
                <th className="py-1 font-normal">新值</th>
              </tr>
            </thead>
            <tbody>
              {diff.changedCells.slice(0, 400).map((change) => (
                <tr key={`${change.sheet}-${change.ref}`} className="border-t border-border/60 align-top">
                  <td className="py-1 pr-3">{change.sheet}</td>
                  <td className="py-1 pr-3 font-mono">{change.ref}</td>
                  <td className="py-1 pr-3 text-rose-700">{change.before || "(空)"}</td>
                  <td className="py-1 text-emerald-700">{change.after || "(空)"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {diff.changedCells.length > 400 ? (
            <p className="pt-2 text-xs text-muted-foreground">只列出前 400 处，完整列表在下载的报告里（最多 500 处）。</p>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => downloadText(diffWorkbookReport(diff, labels[0], labels[1]), "workbook-diff.md", "text/markdown;charset=utf-8")}>
          下载差异报告
        </Button>
        <Button variant="ghost" size="sm" onClick={clear}>重新选择</Button>
      </div>
    </div>
  );
}
