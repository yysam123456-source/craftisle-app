"use client";

/** Excel workbook to OFX 1.0.2 — read the sheet, map the columns, hand the bank a statement. */

import { useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { readXlsx } from "@/lib/tools-kit/xlsx";
import { buildOfx, parseTransactionCsv } from "@/lib/tools-kit/ofx";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function ExcelToOfxTool() {
  return (
    <FileDropShell
      accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      maxBytes={MAX_BYTES.csv}
      maxFiles={1}
      instructions="Turn a spreadsheet of transactions into an OFX 1.0.2 file. The first sheet is read; the header row needs date and amount columns."
      renderResult={(files) => <Converter file={files[0]} />}
    />
  );
}

function Converter({ file }: { file: File }) {
  const [accountId, setAccountId] = useState("000123456");
  const [currency, setCurrency] = useState("USD");
  const [preview, setPreview] = useState<string | null>(null);
  const [ofx, setOfx] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    setError(null);
    setOfx(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const parsed = await readXlsx(bytes);
      if (!parsed.ok) {
        setError(parsed.issues?.[0]?.message ?? "工作簿无法读取。");
        return;
      }
      const sheet = parsed.value.sheets[0];
      if (!sheet) throw new Error("工作簿里没有工作表。");
      const csv = sheet.rows.map((row) => row.map((cell) => (/[",\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell)).join(",")).join("\n");
      const table = parseTransactionCsv(csv);
      if (!table.transactions.length) {
        setError(table.issues.length ? table.issues.join(" ") : "没有读到可用交易，检查表头是否为 date / amount。");
        return;
      }
      const text = buildOfx({ accountId, currency, transactions: table.transactions });
      setOfx(text);
      setPreview(`${table.transactions.length} 笔交易已映射，日期 ${table.transactions[0].date} 起。`);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{file.name}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          账户号
          <input className="mt-1 w-full rounded-md border bg-background px-2 py-1 text-sm" value={accountId} onChange={(event) => setAccountId(event.target.value)} />
        </label>
        <label className="text-sm">
          币种
          <input
            className="mt-1 w-full rounded-md border bg-background px-2 py-1 text-sm"
            value={currency}
            onChange={(event) => setCurrency(event.target.value.toUpperCase().slice(0, 3))}
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={run} disabled={busy}>
          {busy ? "读取中…" : "生成 OFX"}
        </Button>
        {ofx ? (
          <Button size="sm" variant="outline" onClick={() => downloadBlob(new Blob([ofx], { type: "application/x-ofx" }), "statement.ofx")}>
            下载 .ofx
          </Button>
        ) : null}
      </div>
      {error ? <p className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">{error}</p> : null}
      {preview ? <p className="text-sm">{preview}</p> : null}
      {ofx ? <pre className="max-h-72 overflow-auto rounded-md border bg-muted/30 p-2 text-xs">{ofx.slice(0, 4000)}</pre> : null}
    </div>
  );
}
