"use client";

/** Card number checker: brand by range, length by brand, Luhn, and a masked echo. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { checkCard } from "@/lib/tools-kit/finance-ids";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function CreditCardValidatorTool() {
  return (
    <DualTextShell
      inputLabel="卡号（每行一个）"
      outputLabel="校验结果"
      inputPlaceholder={"4111 1111 1111 1111\n5555555555554444"}
      rows={8}
      runLabel="校验"
      downloadName="card-check.txt"
      onRun={run}
      footer={() => (
        <p className="text-xs text-muted-foreground">
          全部在本地计算，不发请求、不留存。输出里只为核对末四位保留卡号，其余已遮掉。不要在生产机器上粘贴真实卡号。
        </p>
      )}
    />
  );
}

function run(input: string): ToolOutcome<string> {
  const lines = input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length === 0) return fail("先粘贴至少一个卡号。");

  return ok(
    lines
      .map((line) => {
        const result = checkCard(line);
        const parts = [
          `卡号：${result.masked}`,
          `品牌：${result.brand}`,
          `位数：${result.length}`,
          `Luhn：${result.luhn ? "通过" : "不通过"}`,
        ];
        const notes = result.issues.length > 0 ? result.issues : ["无问题"];
        return `${result.valid ? "✓ 通过" : "✗ 不通过"}\n${parts.join("\n")}\n${notes.map((issue) => `· ${issue}`).join("\n")}`;
      })
      .join("\n\n"),
  );
}
