"use client";

/** Modbus RTU frame decoder: CRC, function code, and the payload fields. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { decodeModbus } from "@/lib/tools-kit/modbus";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

const ROLE: Record<string, string> = {
  request: "请求（主站发出）",
  response: "响应（从站返回）",
  exception: "异常响应",
};

function decode(input: string): ToolOutcome<string> {
  if (!input.trim()) return ok("");
  const result = decodeModbus(input);
  if (!result.ok) return { ok: false, issues: result.issues.map((message) => ({ message })) };
  const lines = [
    `${ROLE[result.role]} · ${result.functionName}`,
    `帧长 ${result.bytes.length} 字节 · CRC ${result.crc.ok ? "通过" : "不通过"}`,
    "",
    ...result.fields.map((field) => `${field.label}：${field.value}`),
    "",
    `CRC：帧内 ${result.crc.sent} / 计算 ${result.crc.computed}`,
  ];
  if (result.issues.length) {
    lines.push("", "提醒：", ...result.issues.map((issue) => `- ${issue}`));
  }
  return ok(lines.join("\n"));
}

export default function ModbusRtuDecoderTool() {
  return (
    <DualTextShell
      inputLabel="RTU 帧（十六进制）"
      outputLabel="解码结果"
      inputPlaceholder={"01 03 00 00 00 0A C5 CD"}
      initialInput="01 03 00 00 00 0A C5 CD"
      onRun={decode}
      runLabel="解码"
      downloadName="modbus-frame.txt"
      downloadMime="text/plain"
      options={
        <p className="text-xs text-muted-foreground">
          按 RTU 帧解析：地址、功能码、CRC16（多项式 0xA001，低字节在前）。支持 01/02/03/04 读写、05/06 写单个、0F/10 写多个，以及 0x80 的异常响应。
          请求和响应靠帧长区分，同一个功能码两种角色都会标出来。
        </p>
      }
    />
  );
}
