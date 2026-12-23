"use client";

/** IBAN checker: mod-97 plus the country's registry length, one per line. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { checkIban } from "@/lib/tools-kit/finance-ids";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function IbanValidatorTool() {
  return (
    <DualTextShell
      inputLabel="IBAN（每行一个）"
      outputLabel="校验结果"
      inputPlaceholder={"GB82WEST12345698765432\nDE89370400440532013000"}
      rows={8}
      runLabel="校验"
      downloadName="iban-check.txt"
      onRun={run}
      footer={(output) => footer(output)}
    />
  );
}

function run(input: string): ToolOutcome<string> {
  const lines = input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length === 0) return fail("先粘贴至少一个 IBAN。");

  const blocks = lines.map((line) => {
    const result = checkIban(line);
    const head = result.valid ? "✓ 通过" : "✗ 不通过";
    const rows = [
      `分组：${result.formatted || "—"}`,
      `国家：${result.country}（应 ${result.expectedLength ?? "?"} 位，实际 ${result.length} 位）`,
      `校验位：${result.checkDigits || "—"} · mod-97 余数 ${result.remainder}`,
      `BBAN：${result.bban || "—"}`,
    ];
    for (const issue of result.issues) rows.push(`· ${issue}`);
    return `${head} — ${line}\n${rows.join("\n")}`;
  });

  return ok(blocks.join("\n\n"));
}

function footer(output: string) {
  if (!output) return null;
  const okCount = (output.match(/^✓/gm) ?? []).length;
  const badCount = (output.match(/^✗/gm) ?? []).length;
  return (
    <p className="text-xs text-muted-foreground">
      通过 {okCount} 个，不通过 {badCount} 个。校验用的是 ISO 13616 的 mod-97 与国家长度表，不联网、不查银行。
    </p>
  );
}
