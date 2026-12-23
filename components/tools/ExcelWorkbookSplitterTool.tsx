"use client";

/** Split one sheet into one .xlsx per value of a chosen column, delivered as a ZIP. */

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { downloadBlob } from "@/lib/tools-kit/download";
import { MAX_BYTES } from "@/lib/tools-kit/types";
import { buildXlsx, readXlsx, safeFileName, splitSheet, type Workbook } from "@/lib/tools-kit/xlsx";
import { buildZip } from "@/lib/tools-kit/zip";

export default function ExcelWorkbookSplitterTool() {
  return (
    <FileDropShell
      accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      maxBytes={MAX_BYTES.csv}
      maxFiles={1}
      instructions="Drop a workbook, pick the column to split on, and get one .xlsx per distinct value inside a single ZIP — one file per region, owner or month, without touching Excel."
      renderResult={(files, { clear }) => <Splitter file={files[0]} clear={clear} />}
    />
  );
}

function Splitter({ file, clear }: { file: File; clear: () => void }) {
  const [workbook, setWorkbook] = useState<Workbook | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sheetName, setSheetName] = useState("");
  const [column, setColumn] = useState(0);
  const [hasHeader, setHasHeader] = useState(true);

  useEffect(() => {
    let alive = true;
    setWorkbook(null);
    setError(null);

    (async () => {
      try {
        const parsed = await readXlsx(new Uint8Array(await file.arrayBuffer()));
        if (!alive) return;
        if (!parsed.ok) {
          setError(parsed.issues[0].message);
          return;
        }
        setWorkbook(parsed.value);
        setSheetName(parsed.value.sheets[0]?.name ?? "");
        setColumn(0);
      } catch (cause) {
        if (alive) setError((cause as Error).message);
      }
    })();

    return () => {
      alive = false;
    };
  }, [file]);

  const sheet = workbook?.sheets.find((candidate) => candidate.name === sheetName) ?? workbook?.sheets[0];
  const columns = useMemo(() => {
    if (!sheet?.rows.length) return [];
    const widest = Math.max(...sheet.rows.map((row) => row.length));
    return Array.from({ length: widest }, (_, index) => {
      const head = hasHeader ? (sheet.rows[0][index] ?? "").trim() : "";
      return { index, label: head ? `${head}（第 ${index + 1} 列）` : `第 ${index + 1} 列` };
    });
  }, [sheet, hasHeader]);

  const groups = useMemo(() => (sheet ? splitSheet(sheet.rows, column, hasHeader) : []), [sheet, column, hasHeader]);

  if (error) {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm text-destructive">{error}</p>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>
    );
  }
  if (!workbook || !sheet) return <p className="text-sm text-muted-foreground">正在读 {file.name}…</p>;

  const base = file.name.replace(/\.xlsx$/i, "");

  const downloadZip = () => {
    const encoder = new TextEncoder();
    const entries: { name: string; data: Uint8Array }[] = groups.map((group) => ({
      name: `${safeFileName(group.key)}.xlsx`,
      data: buildXlsx({ name: safeFileName(group.key, "sheet"), rows: group.rows }),
    }));
    const manifest = [
      "分组,行数,文件名",
      ...groups.map((group) => `"${group.key.replace(/"/g, '""')}",${group.rows.length - (hasHeader ? 1 : 0)},${safeFileName(group.key)}.xlsx`),
    ].join("\n");
    entries.push({ name: "manifest.csv", data: encoder.encode(`\ufeff${manifest}`) });
    downloadBlob(new Blob([buildZip(entries) as unknown as BlobPart], { type: "application/zip" }), `${base}-split.zip`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <label className="flex items-center gap-1.5">
          工作表
          <select value={sheet.name} onChange={(event) => setSheetName(event.target.value)} className="rounded-md border border-input bg-background px-2 py-1">
            {workbook.sheets.map((candidate) => (
              <option key={candidate.name} value={candidate.name}>{candidate.name}（{candidate.rows.length} 行）</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1.5">
          分组列
          <select value={column} onChange={(event) => setColumn(Number(event.target.value))} className="rounded-md border border-input bg-background px-2 py-1">
            {columns.map((entry) => (
              <option key={entry.index} value={entry.index}>{entry.label}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={hasHeader} onChange={(event) => setHasHeader(event.target.checked)} />
          首行是表头
        </label>
        <Button variant="ghost" size="sm" onClick={clear}>换一个文件</Button>
      </div>

      <p className="text-sm">
        分成 <strong>{groups.length}</strong> 个文件
        {groups.length ? `，最大一组 ${Math.max(...groups.map((group) => group.rows.length - (hasHeader ? 1 : 0)))} 行` : ""}
      </p>

      <div className="max-h-72 overflow-auto">
        <table className="w-full text-left text-xs">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-1 pr-3 font-normal">分组值</th>
              <th className="py-1 pr-3 font-normal">行数</th>
              <th className="py-1 font-normal">文件名</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <tr key={group.key} className="border-t border-border/60">
                <td className="py-1 pr-3">{group.key}</td>
                <td className="py-1 pr-3">{group.rows.length - (hasHeader ? 1 : 0)}</td>
                <td className="py-1 font-mono text-muted-foreground">{safeFileName(group.key)}.xlsx</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Button size="sm" disabled={!groups.length} onClick={downloadZip}>下载 ZIP（{groups.length} 个文件）</Button>
    </div>
  );
}
