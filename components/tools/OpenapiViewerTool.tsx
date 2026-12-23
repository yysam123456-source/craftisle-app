"use client";

/** Read an OpenAPI/Swagger JSON spec: endpoints, parameters, responses, warnings. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { listOperations, parseSpec, summarize } from "@/lib/tools-kit/openapi";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE = JSON.stringify(
  {
    openapi: "3.0.3",
    info: { title: "Craftisle Example API", version: "1.0.0" },
    servers: [{ url: "https://api.example.com/v1" }],
    paths: {
      "/items": {
        get: {
          operationId: "listItems",
          summary: "List items",
          tags: ["items"],
          parameters: [
            { name: "limit", in: "query", required: false, schema: { type: "integer" } },
            { name: "cursor", in: "query", required: false, schema: { type: "string" } },
          ],
          responses: { "200": { description: "A page of items" }, "429": { description: "Rate limited" } },
        },
      },
    },
  },
  null,
  2
);

function render(input: string, tab: string): ToolOutcome<string> {
  const parsed = parseSpec(input);
  if (!parsed.ok) return { ok: false, issues: parsed.issues.map((message) => ({ message })) };
  const report = summarize(parsed.spec);
  const operations = listOperations(parsed.spec);
  const lines: string[] = [];

  lines.push(`${report.title} · ${report.kind} · v${report.version}`);
  lines.push(`服务地址：${report.servers.join(" / ") || "未声明"}`);
  lines.push(`路径 ${report.paths} 条，操作 ${report.operations} 个，模型 ${report.schemas} 个，废弃 ${report.deprecated} 个`);
  if (report.tags.length) lines.push(`分组：${report.tags.join("、")}`);
  if (report.issues.length) {
    lines.push("", "需要注意：");
    for (const issue of report.issues) lines.push(`  · ${issue}`);
  }
  lines.push("");

  if (tab === "by-tag" && report.tags.length) {
    for (const tag of report.tags) {
      lines.push(`【${tag}】`);
      for (const operation of operations.filter((entry) => entry.tags.includes(tag))) {
        lines.push(`  ${operation.method.padEnd(6)} ${operation.path}${operation.deprecated ? "（已废弃）" : ""}`);
      }
      lines.push("");
    }
    const untagged = operations.filter((operation) => !operation.tags.length);
    if (untagged.length) {
      lines.push("【未分组】");
      for (const operation of untagged) lines.push(`  ${operation.method.padEnd(6)} ${operation.path}`);
      lines.push("");
    }
    return ok(lines.join("\n").trimEnd() + "\n");
  }

  for (const operation of operations) {
    lines.push(`${operation.method.padEnd(6)} ${operation.path}${operation.deprecated ? "   （已废弃）" : ""}`);
    if (operation.summary) lines.push(`       ${operation.summary}`);
    if (operation.operationId) lines.push(`       operationId: ${operation.operationId}`);
    for (const param of operation.parameters) {
      lines.push(`       · ${param.location} ${param.name}: ${param.type}${param.required ? "（必填）" : ""}`);
    }
    if (operation.requestBody) lines.push(`       · 请求体${operation.requiredBody ? "（必填）" : ""}`);
    for (const response of operation.responses) {
      lines.push(`       ← ${response.code}${response.description ? ` ${response.description}` : ""}`);
    }
    lines.push("");
  }

  return ok(lines.join("\n").trimEnd() + "\n");
}

export default function OpenapiViewerTool() {
  const [tab, setTab] = useState<"by-path" | "by-tag">("by-path");
  return (
    <DualTextShell
      inputLabel="OpenAPI / Swagger JSON"
      outputLabel="接口清单"
      inputPlaceholder={SAMPLE}
      onRun={(input) => render(input, tab)}
      runLabel="解析规格"
      downloadName="openapi-endpoints.txt"
      options={
        <label className="flex items-center gap-2 text-sm">
          视图
          <select
            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            value={tab}
            onChange={(event) => setTab(event.target.value === "by-tag" ? "by-tag" : "by-path")}
          >
            <option value="by-path">按路径</option>
            <option value="by-tag">按分组</option>
          </select>
        </label>
      }
      derive={(input) => {
        const parsed = parseSpec(input);
        if (!parsed.ok) return null;
        const report = summarize(parsed.spec);
        return (
          <p className="text-xs text-muted-foreground">
            {report.kind} · {report.operations} 个操作 · {report.schemas} 个模型
            {report.issues.length ? ` · ${report.issues.length} 条待注意` : ""}
          </p>
        );
      }}
    />
  );
}
