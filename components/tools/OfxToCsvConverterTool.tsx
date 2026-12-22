"use client";

/** OFX (1.x SGML or 2.x XML) → CSV, with the statement header quoted above it. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { failMany, ok } from "@/lib/tools-kit/types";
import { parseOfx, transactionsToCsv } from "@/lib/tools-kit/ofx";

const SAMPLE = [
  "OFXHEADER:100",
  "DATA:OFXSGML",
  "VERSION:102",
  "",
  "<OFX>",
  "<BANKMSGSRSV1><STMTTRNRS><STMTRS><CURDEF>USD",
  "<BANKACCTFROM><BANKID>123<ACCTID>456<ACCTTYPE>CHECKING</BANKACCTFROM>",
  "<BANKTRANLIST><DTSTART>20240101<DTEND>20240131",
  "<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20240115<TRNAMT>-42.50<FITID>A1<NAME>Coffee Shop</STMTTRN>",
  "<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20240116<TRNAMT>1200.00<FITID>A2<NAME>Payroll</STMTTRN>",
  "</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1>",
  "</OFX>",
].join("\n");

export default function OfxToCsvConverterTool() {
  return (
    <DualTextShell
      inputLabel="OFX file"
      outputLabel="CSV"
      initialInput={SAMPLE}
      runLabel="Convert"
      downloadName="statement.csv"
      downloadMime="text/csv;charset=utf-8"
      rows={14}
      onRun={(input) => {
        const parsed = parseOfx(input);
        if (!parsed.ok) return failMany(parsed.issues);
        const value = parsed.value;
        if (value.transactions.length === 0) return failMany([{ message: "文件里没有可解析的交易（STMTTRN）。" }]);
        const header = [
          `# 账户 ${value.accountId || "未知"} · ${value.accountType || "未知类型"} · ${value.currency || "未知币种"}`,
          `# 余额 ${value.balance === null ? "未提供" : value.balance} · ${value.transactions.length} 笔`,
        ].join("\n");
        const notes = value.unknownTags.length ? `\n# 未识别标签: ${value.unknownTags.join(", ")}` : "";
        return ok(`${header}\n${transactionsToCsv(value.transactions)}${notes}`);
      }}
    />
  );
}
