"use client";

/** EU VAT checker: country format, plus the check digit where one is published. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { checkVat, VAT_RULES } from "@/lib/tools-kit/finance-ids";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function EuVatValidatorTool() {
  return (
    <DualTextShell
      inputLabel="增值税号（每行一个）"
      outputLabel="校验结果"
      inputPlaceholder={"DE123456788\nNL004495445B01"}
      rows={8}
      runLabel="校验"
      downloadName="vat-check.txt"
      onRun={run}
      footer={(output) =>
        output ? (
          <p className="text-xs text-muted-foreground">
            覆盖 27 个欧盟成员国（希腊前缀用 EL）。德国、荷兰、意大利、比利时做到了校验位；其余国家只校格式，结果会明说。
          </p>
        ) : null
      }
      options={
        <p className="text-xs text-muted-foreground">
          支持前缀：{VAT_RULES.map((rule) => rule.country).join(" ")}
        </p>
      }
    />
  );
}

function run(input: string): ToolOutcome<string> {
  const lines = input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length === 0) return fail("先粘贴至少一个增值税号。");

  return ok(
    lines
      .map((line) => {
        const result = checkVat(line);
        const depth = !result.rule
          ? "未覆盖"
          : result.checksumRun
            ? `做了校验位：${result.checksumOk ? "通过" : "不通过"}`
            : "仅校格式（该国校验位算法未公开）";
        const notes = result.issues.length > 0 ? result.issues : ["无问题"];
        return `${result.valid ? "✓ 通过" : "✗ 不通过"} — ${result.normalized}\n国家：${result.rule?.label ?? result.country}\n${depth}\n${notes.map((issue) => `· ${issue}`).join("\n")}`;
      })
      .join("\n\n"),
  );
}
