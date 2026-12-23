"use client";

/** chmod calculator: octal ↔ symbolic, symbolic edits, umask, and a chmod line. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import {
  applySymbolicChange,
  applyUmask,
  chmodCommand,
  explainMode,
  parseModeInput,
} from "@/lib/tools-kit/perms";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const fields: FieldSpec[] = [
  { kind: "text", key: "mode", label: "权限（八进制或 rwxr-xr-x）", placeholder: "755", hint: "支持 755、0755、rwxr-xr-x、-rwxr-xr-x" },
  { kind: "text", key: "change", label: "要加的变更（可选）", placeholder: "u+x,g-w", hint: "在左侧权限基础上应用，例如 u+x 或 go-w,o=r" },
  { kind: "text", key: "umask", label: "umask（可选）", placeholder: "022", hint: "新文件的权限 = 基准权限 & ~umask" },
  { kind: "select", key: "base", label: "umask 作用对象", options: [
    { value: "644", label: "文件（666）" },
    { value: "777", label: "目录（777）" },
    { value: "755", label: "可执行文件（777）" },
  ] },
];

function compute(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const parsed = parseModeInput(values.mode ?? "");
  if ("error" in parsed) return fail(parsed.error);
  let mode = parsed.mode;

  if ((values.change ?? "").trim()) {
    const changed = applySymbolicChange(mode, values.change);
    if ("error" in changed) return fail(changed.error);
    mode = changed.mode;
  }

  const report = explainMode(mode);
  const rows: ResultRow[] = [
    { label: "八进制", value: report.octal },
    { label: "符号形式", value: report.symbolic },
    { label: "chmod 命令", value: chmodCommand(mode) },
    {
      label: "所属用户",
      value: permissionText(report.bits[0]),
    },
    {
      label: "所属组",
      value: permissionText(report.bits[1]),
    },
    {
      label: "其他人",
      value: permissionText(report.bits[2]),
    },
  ];

  const special: string[] = [];
  if (report.special.setuid) special.push("setuid");
  if (report.special.setgid) special.push("setgid");
  if (report.special.sticky) special.push("sticky");
  if (special.length) rows.push({ label: "特殊位", value: special.join(" + ") });

  if ((values.umask ?? "").trim()) {
    const umask = parseModeInput(values.umask ?? "");
    if ("error" in umask) return fail(`umask：${umask.error}`);
    const base = parseModeInput(values.base ?? "644");
    if ("error" in base) return fail(base.error);
    const effective = applyUmask(base.mode, umask.mode);
    rows.push({
      label: "套用 umask 后",
      value: `${explainMode(effective).octal}（${explainMode(effective).symbolic}）`,
      hint: `基准 ${explainMode(base.mode).octal}，遮掉 ${explainMode(umask.mode).octal}`,
    });
  }

  for (const note of report.notes) rows.push({ label: "注意", value: note });
  return ok(rows);
}

function permissionText(bits: { read: boolean; write: boolean; execute: boolean }): string {
  const parts: string[] = [];
  if (bits.read) parts.push("读");
  if (bits.write) parts.push("写");
  if (bits.execute) parts.push("执行");
  return parts.length ? parts.join(" / ") : "无权限";
}

export default function ChmodCalculatorTool() {
  return (
    <FieldCalcShell
      fields={fields}
      initialValues={{ mode: "755", change: "", umask: "", base: "644" }}
      compute={compute}
      resultLabel="权限解读"
      footnote="计算全部在本地完成。chmod 只接受八进制，符号形式方便核对；setuid/setgid 会放大权限，改生产环境前先确认脚本归属。"
    />
  );
}
