"use client";

/** OFX statement to an Excel workbook — one row per transaction. */

import { useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { buildXlsx, safeFileName, type SheetSpec } from "@/lib/tools-kit/xlsx";
import { isOfx, parseOfx } from "@/lib/tools-kit/ofx";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function OfxToExcelTool() {
  return (
    <FileDropShell
      accept=".ofx,.qfx,application/x-ofx,text/plain"
      maxBytes={MAX_BYTES.text}
      maxFiles={1}
      instructions="Import a bank OFX or QFX export and get an .xlsx with the account header, every transaction and the parsed dates."
      renderResult={(files) => <Converter file={files[0]} />}
    />
  );
}

function Converter({ file }: { file: File }) {
  const [sheet, setSheet] = useState<SheetSpec | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const text = await file.text();
      if (!isOfx(text)) throw new Error("这不是 OFX 文件：找不到 OFXHEADER 或 <OFX> 标记。");
      const parsed = parseOfx(text);
      if (!parsed.ok) {
        setError(parsed.issues?.[0]?.message ?? "OFX 解析失败。");
        return;
      }
      const statement = parsed.value;
      const rows: string[][] = [
        ["账户", statement.accountId ?? ""],
        ["银行", statement.bankId ?? ""],
        ["币种", statement.currency ?? ""],
        ["余额", statement.balance === null ? "" : String(statement.balance)],
        [],
        ["日期", "金额", "类型", "名称", "备注", "FITID"],
        ...statement.transactions.map((txn) => [
          txn.date ?? "",
          String(txn.amount),
          txn.type ?? "",
          txn.name ?? "",
          txn.memo ?? "",
          txn.fitId ?? "",
        ]),
      ];
      setSheet({ name: "Transactions", rows });
      const total = statement.transactions.reduce((sum, txn) => sum + txn.amount, 0);
      setSummary(`${statement.transactions.length} 笔交易，净额 ${total.toFixed(2)} ${statement.currency ?? ""}`);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{file.name}</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={run} disabled={busy}>
          {busy ? "解析中…" : "解析并生成工作簿"}
        </Button>
        {sheet ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => downloadBlob(new Blob([buildXlsx(sheet) as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${safeFileName(file.name.replace(/\.(ofx|qfx)$/i, ""))}.xlsx`)}
          >
            下载 .xlsx
          </Button>
        ) : null}
      </div>
      {error ? <p className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">{error}</p> : null}
      {summary ? <p className="text-sm">{summary}</p> : null}
      {sheet ? (
        <div className="max-h-80 overflow-auto rounded-md border">
          <table className="w-full text-xs">
            <tbody>
              {sheet.rows.slice(0, 60).map((row, index) => (
                <tr key={index} className="border-b last:border-0">
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex} className="whitespace-nowrap p-1.5 tabular-nums">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
