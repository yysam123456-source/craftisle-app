"use client";

/** Read a SQLite file in the browser and hand back a runnable .sql dump. */

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { downloadText } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { readSchema, toSql, type SqliteSchema } from "@/lib/tools-kit/sqlite";
import { MAX_BYTES } from "@/lib/tools-kit/types";

const MAX_PREVIEW = 20000;

export default function SqliteToSqlTool() {
  return (
    <FileDropShell
      accept=".db,.sqlite,.sqlite3,.db3,application/vnd.sqlite3,application/x-sqlite3"
      maxBytes={MAX_BYTES.csv}
      maxFiles={1}
      instructions="Drop a .db / .sqlite file. The schema comes from sqlite_master and the rows are read page by page, so no engine and no upload are involved — you get CREATE statements, INSERTs, views and indexes."
      renderResult={(files, { clear }) => <Dumper file={files[0]} clear={clear} />}
    />
  );
}

function Dumper({ file, clear }: { file: File; clear: () => void }) {
  const [schema, setSchema] = useState<SqliteSchema | null>(null);
  const [sql, setSql] = useState("");
  const [stats, setStats] = useState<{ name: string; rows: number; truncated: boolean }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    let alive = true;
    setBusy(true);
    setError(null);
    setSchema(null);
    setSql("");

    (async () => {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const parsed = readSchema(bytes);
        if (!alive) return;
        if (!parsed.ok) {
          setError(parsed.issues[0]);
          return;
        }
        setSchema(parsed.schema);
        const dumped = toSql(bytes);
        if (!alive) return;
        if (!dumped.ok) {
          setError(dumped.issues[0]);
          return;
        }
        setSql(dumped.dump.sql);
        setStats(dumped.dump.tables);
      } catch (cause) {
        if (alive) setError((cause as Error).message);
      } finally {
        if (alive) setBusy(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [file]);

  if (busy) return <p className="text-sm text-muted-foreground">正在读 {file.name}…</p>;
  if (error) {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm text-destructive">{error}</p>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>
    );
  }
  if (!schema) return null;

  const totalRows = stats.reduce((sum, table) => sum + table.rows, 0);
  const preview = sql.length > MAX_PREVIEW ? `${sql.slice(0, MAX_PREVIEW)}\n\n-- … 后面还有 ${fmtBytes(sql.length - MAX_PREVIEW)}，下载看全文` : sql;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm">
          {schema.tables.length} 张表 · {schema.views.length} 个视图 · {schema.indexes.length} 个索引 · {totalRows} 行 · 页大小{" "}
          {schema.pageSize} · {schema.encoding}
        </p>
        <div className="flex gap-2">
          <Button size="sm" onClick={() => downloadText(sql, `${file.name.replace(/\.[^.]+$/, "")}.sql`)}>
            下载 .sql
          </Button>
          <Button variant="ghost" size="sm" onClick={clear}>换一个文件</Button>
        </div>
      </div>

      {schema.issues.length ? (
        <ul className="space-y-1 rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-xs text-amber-700">
          {schema.issues.map((issue) => <li key={issue}>· {issue}</li>)}
        </ul>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-1 pr-4 font-normal">表</th>
              <th className="py-1 pr-4 font-normal">行数</th>
              <th className="py-1 font-normal">说明</th>
            </tr>
          </thead>
          <tbody>
            {stats.map((table) => (
              <tr key={table.name} className="border-t border-border/60">
                <td className="py-1 pr-4 font-mono">{table.name}</td>
                <td className="py-1 pr-4">{table.rows}</td>
                <td className="py-1 text-muted-foreground">{table.truncated ? "超过 20000 行，已截断" : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {schema.views.length ? (
        <p className="text-xs text-muted-foreground">视图：{schema.views.map((view) => view.name).join("、")}</p>
      ) : null}

      <div className="space-y-2">
        <h3 className="text-sm font-medium">导出预览</h3>
        <textarea value={preview} readOnly rows={16} spellCheck={false} className="w-full rounded-md border border-input bg-muted/30 p-3 font-mono text-[11px]" aria-label="SQL 预览" />
      </div>
    </div>
  );
}
