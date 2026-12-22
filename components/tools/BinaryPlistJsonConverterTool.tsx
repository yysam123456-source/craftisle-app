"use client";

/** Binary plist ↔ JSON. Reads bplist00 by index table, writes the same shape back. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { failMany, ok } from "@/lib/tools-kit/types";
import { decodeBPlist, encodeBPlist } from "@/lib/tools-kit/bplist";

const SAMPLE_HEX = encodeBPlist({ CFBundleName: "Craftisle", CFBundleVersion: "1.0", NSAllowsArbitraryLoads: false } as never);

type Direction = "toJson" | "toPlist";

export default function BinaryPlistJsonConverterTool() {
  const [direction, setDirection] = useState<Direction>("toJson");

  return (
    <DualTextShell
      inputLabel={direction === "toJson" ? "Binary plist (hex)" : "JSON"}
      outputLabel={direction === "toJson" ? "JSON" : "Binary plist (hex)"}
      initialInput={direction === "toJson" ? SAMPLE_HEX : '{"CFBundleName":"Craftisle","CFBundleVersion":"1.0"}'}
      runLabel={direction === "toJson" ? "Read plist" : "Write plist"}
      downloadName={direction === "toJson" ? "plist.json" : "Info.txt"}
      rows={12}
      options={
        <label className="flex items-center gap-2 text-sm">
          方向
          <select
            value={direction}
            onChange={(event) => setDirection(event.target.value as Direction)}
            className="rounded-md border border-input bg-background px-2 py-1 text-sm"
          >
            <option value="toJson">bplist → JSON</option>
            <option value="toPlist">JSON → bplist</option>
          </select>
        </label>
      }
      onRun={(input) => {
        if (direction === "toJson") {
          try {
            const { value, objects } = decodeBPlist(input);
            return ok(`${JSON.stringify(value, null, 2)}\n\n// ${objects} 个对象`);
          } catch (error) {
            return failMany([{ message: (error as Error).message }]);
          }
        }
        let parsed: unknown;
        try {
          parsed = JSON.parse(input);
        } catch (error) {
          return failMany([{ message: `JSON 解析失败：${(error as Error).message}` }]);
        }
        try {
          const hex = encodeBPlist(parsed as never);
          return ok(`${hex}\n\n共 ${hex.length / 2} 字节`);
        } catch (error) {
          return failMany([{ message: (error as Error).message }]);
        }
      }}
      footer={
        <p className="text-xs text-muted-foreground">
          二进制 plist 常见于 macOS / iOS 应用包与偏好设置；命令行可用 <code>plutil -convert xml1</code> 转成可读的 XML 版。日期对象会转成 ISO 字符串，回写时按字符串保存。
        </p>
      }
    />
  );
}
