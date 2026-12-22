"use client";

/** CSV → OFX 1.0.2 — the file format most banks accept as a manual import. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { failMany, ok } from "@/lib/tools-kit/types";
import { buildOfx, parseTransactionCsv } from "@/lib/tools-kit/ofx";

const SAMPLE = ["Date,Amount,Description,Memo", "2024-01-15,-42.50,Coffee Shop,Latte", "2024-01-16,1200.00,Payroll,Jan"].join("\n");

export default function CsvToOfxConverterTool() {
  const [accountId, setAccountId] = useState("000123456");
  const [bankId, setBankId] = useState("000000000");
  const [currency, setCurrency] = useState("USD");

  return (
    <DualTextShell
      inputLabel="Transactions CSV"
      outputLabel="OFX 1.0.2"
      initialInput={SAMPLE}
      runLabel="Build OFX"
      downloadName="statement.ofx"
      downloadMime="application/x-ofx"
      rows={12}
      options={
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm">
            账户号
            <input
              value={accountId}
              onChange={(event) => setAccountId(event.target.value)}
              className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1 text-sm"
            />
          </label>
          <label className="text-sm">
            银行路由号
            <input
              value={bankId}
              onChange={(event) => setBankId(event.target.value)}
              className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1 text-sm"
            />
          </label>
          <label className="text-sm">
            币种
            <input
              value={currency}
              onChange={(event) => setCurrency(event.target.value.toUpperCase().slice(0, 3))}
              className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1 text-sm"
            />
          </label>
        </div>
      }
      onRun={(input) => {
        const parsed = parseTransactionCsv(input);
        if (parsed.transactions.length === 0) {
          return failMany(parsed.issues.length ? parsed.issues.map((message) => ({ message })) : [{ message: "没有可用交易。" }]);
        }
        const text = buildOfx({ accountId, bankId, currency, transactions: parsed.transactions });
        const skipped = parsed.issues.length ? `\n\n跳过 ${parsed.issues.length} 行：\n${parsed.issues.join("\n")}` : "";
        return ok(text + skipped);
      }}
    />
  );
}
