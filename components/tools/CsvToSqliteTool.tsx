"use client";

/** CSV to a SQLite-ready SQL script: DDL with inferred types, one INSERT per row. */

import { useMemo, useState } from "react";
import { csvToSqliteDump } from "@/lib/tools-kit/sql-dump";

const SAMPLE = ["sku,name,qty,price", "A-1,Widget,12,9.90", "A-2,Gadget,3,24.50", "A-3,\"Bolt, M6\",250,0.35"].join("\n");

export default function CsvToSqliteTool() {
  const [csv, setCsv] = useState(SAMPLE);
  const [table, setTable] = useState("products");
  const [hasHeader, setHasHeader] = useState(true);

  const result = useMemo(() => csvToSqliteDump(csv, table, hasHeader), [csv, table, hasHeader]);

  function download() {
    if ("error" in result) return;
    const blob = new Blob([result.sql], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${result.table}.sql`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function copy() {
    if ("error" in result) return;
    await navigator.clipboard.writeText(result.sql);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">表名</span>
          <input className="h-9 w-40 rounded-md border bg-background px-2 font-mono text-xs" value={table} onChange={(event) => setTable(event.target.value)} />
        </label>
        <label className="flex items-center gap-1 text-xs text-muted-foreground">
          <input type="checkbox" checked={hasHeader} onChange={(event) => setHasHeader(event.target.checked)} />
          首行是表头
        </label>
        <button type="button" className="h-9 rounded-md border px-3 text-xs" onClick={download} disabled={"error" in result}>
          下载 .sql
        </button>
        <button type="button" className="h-9 rounded-md border px-3 text-xs" onClick={copy} disabled={"error" in result}>
          复制
        </button>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="space-y-1">
          <p className="text-sm font-medium">CSV / 从 Excel 复制的内容</p>
          <textarea
            className="min-h-[240px] w-full rounded-md border bg-background p-2 font-mono text-xs"
            value={csv}
            onChange={(event) => setCsv(event.target.value)}
            spellCheck={false}
          />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium">生成的 SQL</p>
          <textarea
            className="min-h-[240px] w-full rounded-md border bg-muted/30 p-2 font-mono text-xs"
            value={"error" in result ? result.error : result.sql}
            readOnly
            spellCheck={false}
          />
        </div>
      </div>

      {"error" in result ? null : (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full border px-2 py-0.5 tabular-nums">{result.rowCount} 行</span>
            <span className="rounded-full border px-2 py-0.5 tabular-nums">{result.statements} 条语句</span>
            {result.columns.map((column) => (
              <span key={column.name} className="rounded-full border px-2 py-0.5 font-mono">
                {column.name}:{column.type}
              </span>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            类型只看该列的全部取值：全是整数给 INTEGER，全是小数给 REAL，其余 TEXT，空值写成 NULL。
          </p>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        载入方式：<span className="font-mono">sqlite3 my.db &lt; {table || "data"}.sql</span>，或在 sqlite3 里 <span className="font-mono">.read</span>。
        生成的是脚本而不是二进制库文件，所以中途能看、能改、能进版本库。
      </p>
    </div>
  );
}
