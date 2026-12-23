"use client";

/** Read a GS1 element string (parenthesised or raw with GS) back into fields. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { gs1Date, parseGs1 } from "@/lib/tools-kit/gs1";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

function format(input: string): ToolOutcome<string> {
  if (!input.trim()) return ok("");
  const parsed = parseGs1(input);
  if (!parsed.elements.length) {
    return fail(parsed.issues[0] ?? "没有解析出任何 GS1 元素。");
  }
  const rows = parsed.elements.map((element) => {
    const date = /^(11|13|15|17)$/.test(element.ai) ? gs1Date(element.value) : null;
    const suffix = date ? `  →  ${date}` : element.variable ? "（变长）" : "";
    return `(${element.ai})  ${element.name}\n      ${element.value}${suffix}`;
  });
  const lines = [`共 ${parsed.elements.length} 个元素`, "", ...rows];
  if (parsed.gtin) lines.push("", `识别到的 GTIN：${parsed.gtin}`);
  if (parsed.issues.length) lines.push("", "提醒：", ...parsed.issues.map((issue) => `- ${issue}`));
  return ok(lines.join("\n"));
}

export default function Gs1BarcodeParserTool() {
  return (
    <DualTextShell
      inputLabel="GS1 数据"
      outputLabel="解析结果"
      inputPlaceholder={"(01)09501101530003(10)AB123(17)251231"}
      initialInput="(01)09501101530003(10)AB123(17)251231"
      onRun={format}
      runLabel="解析"
      downloadName="gs1-elements.txt"
      downloadMime="text/plain"
      options={
        <p className="text-xs text-muted-foreground">
          支持两种写法：人工可读的 <code>(01)…(10)…</code> 括号格式，和扫码枪直出的原始串（变长字段以 GS 分隔符 0x1D 结尾）。
          括号格式的 AI 表只覆盖零售与物流常用项，遇到未知 AI 会原样列出并提示。GTIN 会复算校验位。
        </p>
      }
    />
  );
}
