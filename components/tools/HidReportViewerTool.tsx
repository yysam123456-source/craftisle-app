"use client";

/** Decode a USB HID report descriptor: reports, bit offsets, sizes, usages, flags. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { decodeHid, usagePageName, type HidReportKind } from "@/lib/tools-kit/hid";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE = `05 01 09 06 A1 01 05 07 19 E0 29 E7 15 00 25 01
75 01 95 08 81 02 95 01 75 08 81 01 95 06 75 08
15 00 25 65 05 07 19 00 29 65 81 00 C0`;

const KIND_LABEL: Record<HidReportKind, string> = { input: "输入", output: "输出", feature: "特性" };

/** Accept spaced, comma-separated or 0x-prefixed hex; ignore anything else. */
export function parseHexBytes(text: string): { bytes: Uint8Array } | { error: string } {
  const cleaned = text.replace(/0x/gi, " ").replace(/[,;]/g, " ");
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  const bytes: number[] = [];
  for (const token of tokens) {
    if (!/^[0-9a-fA-F]{1,2}$/.test(token)) {
      if (/^[0-9a-fA-F]{3,}$/.test(token) && token.length % 2 === 0) {
        for (let index = 0; index < token.length; index += 2) {
          bytes.push(parseInt(token.slice(index, index + 2), 16));
        }
        continue;
      }
      return { error: `看不出来 ${token} 是哪个字节，用两位十六进制（例如 05 01 A1）。` };
    }
    bytes.push(parseInt(token, 16));
  }
  if (!bytes.length) return { error: "没有读到任何字节。" };
  if (bytes.length > 8192) return { error: "超过 8192 字节，正常描述符不会这么长。" };
  return { bytes: new Uint8Array(bytes) };
}

function report(input: string): ToolOutcome<string> {
  if (!input.trim()) return ok("");
  const parsed = parseHexBytes(input);
  if ("error" in parsed) return { ok: false, issues: [{ message: parsed.error }] };
  const decoded = decodeHid(parsed.bytes);
  const lines: string[] = [`${decoded.summary} · ${parsed.bytes.length} 字节描述符`, ""];

  if (decoded.reports.length) {
    lines.push("报告：");
    for (const entry of decoded.reports) {
      lines.push(
        `  ${KIND_LABEL[entry.kind]} Report${entry.id ? ` ID ${entry.id}` : ""} — ${entry.bytes} 字节（${entry.bits} 位），${entry.fields} 条`
      );
    }
    lines.push("");
  }

  if (decoded.collections.length) {
    lines.push("Collection：");
    for (const collection of decoded.collections) {
      lines.push(`  ${"  ".repeat(collection.depth)}${collection.kind}${collection.usages.length ? ` · ${collection.usages.join(", ")}` : ""}`);
    }
    lines.push("");
  }

  if (decoded.fields.length) {
    lines.push("字段：");
    for (const field of decoded.fields) {
      const usage = field.usages.length ? field.usages.join(", ") : field.usagePage !== null ? usagePageName(field.usagePage) : "未声明用途";
      lines.push(
        `  [${KIND_LABEL[field.kind]}${field.reportId ? ` ID ${field.reportId}` : ""}] 位 ${field.bitOffset} 起，${field.reportCount}×${field.reportSize} 位 · ${usage}`
      );
      if (field.flags.length) lines.push(`      ${field.flags.join(" · ")}`);
    }
    lines.push("");
  }

  if (decoded.findings.length) {
    lines.push("注意：");
    for (const finding of decoded.findings) {
      lines.push(`  偏移 ${finding.offset}（0x${finding.offset.toString(16)}）：${finding.message}`);
    }
  } else {
    lines.push("描述符结构完整。");
  }

  return ok(lines.join("\n"));
}

export default function HidReportViewerTool() {
  return (
    <DualTextShell
      inputLabel="描述符（十六进制）"
      outputLabel="解码结果"
      inputPlaceholder={SAMPLE}
      onRun={report}
      runLabel="解码"
      downloadName="hid-descriptor.txt"
      rows={8}
      derive={(input) => {
        const parsed = parseHexBytes(input);
        if ("error" in parsed) return null;
        const decoded = decodeHid(parsed.bytes);
        return (
          <p className="text-xs text-muted-foreground">
            {parsed.bytes.length} 字节 · {decoded.fields.length} 条报告项 · {decoded.findings.length} 处注意
          </p>
        );
      }}
    />
  );
}
