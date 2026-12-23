"use client";

/** BIC / SWIFT checker: shape, ISO country, branch code and the 00 test trap. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { checkBic } from "@/lib/tools-kit/finance-ids";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function BicValidatorTool() {
  return (
    <DualTextShell
      inputLabel="BIC / SWIFT（每行一个）"
      outputLabel="校验结果"
      inputPlaceholder={"DEUTDEFF\nDEUTDEFF500"}
      rows={8}
      runLabel="校验"
      downloadName="bic-check.txt"
      onRun={run}
      footer={(output) =>
        output ? (
          <p className="text-xs text-muted-foreground">
            8 位是总行，11 位末三位是分行；位置码 00 是测试码。只校形状与国家码，不校验该行是否真实存在。
          </p>
        ) : null
      }
    />
  );
}

function run(input: string): ToolOutcome<string> {
  const lines = input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length === 0) return fail("先粘贴至少一个 BIC。");

  return ok(
    lines
      .map((line) => {
        const result = checkBic(line);
        const parts = [
          `机构码：${result.bankCode || "—"}`,
          `国家码：${result.country || "—"}`,
          `位置码：${result.location || "—"}`,
          result.branch ? `分行码：${result.branch}` : "分行码：无（总行）",
        ];
        const notes = result.issues.length > 0 ? result.issues.map((issue) => `· ${issue}`) : ["· 形状与国家码均通过"];
        return `${result.valid ? "✓ 通过" : "✗ 不通过"} — ${result.normalized}\n${parts.join("\n")}\n${notes.join("\n")}`;
      })
      .join("\n\n"),
  );
}
