"use client";

/** Compare two OpenAPI specs and list the breaking changes before a release. */

import { useState } from "react";
import { Copy, Download, Play, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { diffSpecs, parseSpec, summarize } from "@/lib/tools-kit/openapi";

const BEFORE = JSON.stringify(
  {
    openapi: "3.0.3",
    info: { title: "Orders API", version: "1.0.0" },
    servers: [{ url: "https://api.example.com/v1" }],
    paths: {
      "/orders": {
        get: {
          operationId: "listOrders",
          summary: "List orders",
          parameters: [{ name: "limit", in: "query", required: false, schema: { type: "integer" } }],
          responses: { "200": { description: "ok" } },
        },
      },
      "/orders/{id}": {
        delete: { operationId: "deleteOrder", responses: { "204": { description: "deleted" } } },
      },
    },
    components: {
      schemas: {
        Order: { type: "object", required: ["id"], properties: { id: { type: "string" }, total: { type: "number" } } },
      },
    },
  },
  null,
  2
);

const AFTER = JSON.stringify(
  {
    openapi: "3.0.3",
    info: { title: "Orders API", version: "1.1.0" },
    servers: [{ url: "https://api.example.com/v1" }],
    paths: {
      "/orders": {
        get: {
          operationId: "listOrders",
          summary: "List orders",
          parameters: [
            { name: "limit", in: "query", required: false, schema: { type: "integer" } },
            { name: "cursor", in: "query", required: true, schema: { type: "string" } },
          ],
          responses: { "200": { description: "ok" } },
        },
        post: {
          operationId: "createOrder",
          summary: "Create order",
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/Order" } } } },
          responses: { "201": { description: "created" } },
        },
      },
    },
    components: {
      schemas: {
        Order: {
          type: "object",
          required: ["id", "total"],
          properties: { id: { type: "string" }, total: { type: "string" }, note: { type: "string" } },
        },
      },
    },
  },
  null,
  2
);

type Result = { ok: true; text: string } | { ok: false; issues: string[] };

function compare(before: string, after: string): Result {
  const left = parseSpec(before);
  const right = parseSpec(after);
  const issues: string[] = [];
  if (!left.ok) issues.push(`改动前：${left.issues[0]}`);
  if (!right.ok) issues.push(`改动后：${right.issues[0]}`);
  if (!left.ok || !right.ok) return { ok: false, issues };

  const diff = diffSpecs(left.spec, right.spec);
  const beforeReport = summarize(left.spec);
  const afterReport = summarize(right.spec);
  const lines: string[] = [
    `改动前：v${beforeReport.version} · ${beforeReport.operations} 个操作 · ${beforeReport.schemas} 个模型`,
    `改动后：v${afterReport.version} · ${afterReport.operations} 个操作 · ${afterReport.schemas} 个模型`,
    "",
    diff.note,
  ];
  if (diff.changes.length) {
    lines.push("");
    const order = { removed: 0, changed: 1, added: 2 } as const;
    const label = { removed: "移除", changed: "变更", added: "新增" } as const;
    for (const change of [...diff.changes].sort((a, b) => order[a.kind] - order[b.kind])) {
      lines.push(`${change.breaking ? "⚠ " : "  "}[${label[change.kind]}] ${change.target} — ${change.detail}`);
    }
  }
  return { ok: true, text: lines.join("\n") };
}

export default function OpenapiDiffTool() {
  const [before, setBefore] = useState("");
  const [after, setAfter] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [copied, setCopied] = useState(false);

  const run = () => setResult(compare(before, after));

  const handleCopy = async () => {
    if (!result?.ok) return;
    if (await copyText(result.text)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="spec-before" className="text-sm font-medium">
            改动前（旧版本 JSON）
          </label>
          <Textarea
            id="spec-before"
            value={before}
            onChange={(event) => setBefore(event.target.value)}
            placeholder={BEFORE}
            rows={14}
            className="font-mono text-xs"
          />
          <button type="button" className="text-xs text-muted-foreground underline" onClick={() => setBefore(BEFORE)}>
            填入示例
          </button>
        </div>
        <div className="space-y-2">
          <label htmlFor="spec-after" className="text-sm font-medium">
            改动后（新版本 JSON）
          </label>
          <Textarea
            id="spec-after"
            value={after}
            onChange={(event) => setAfter(event.target.value)}
            placeholder={AFTER}
            rows={14}
            className="font-mono text-xs"
          />
          <button type="button" className="text-xs text-muted-foreground underline" onClick={() => setAfter(AFTER)}>
            填入示例
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" onClick={run} disabled={!before.trim() || !after.trim()}>
          <Play className="mr-1 h-3.5 w-3.5" /> 比较
        </Button>
        <Button type="button" variant="outline" onClick={() => { setBefore(AFTER); setAfter(BEFORE); }} disabled={!before.trim() && !after.trim()}>
          左右对调
        </Button>
        <Button type="button" variant="ghost" onClick={() => { setBefore(""); setAfter(""); setResult(null); }}>
          清空
        </Button>
        <span className="text-xs text-muted-foreground">只吃 JSON；YAML 规格先转成 JSON。</span>
      </div>

      {result && !result.ok ? (
        <ul className="space-y-1 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          {result.issues.map((issue) => (
            <li key={issue}>· {issue}</li>
          ))}
        </ul>
      ) : null}

      {result?.ok ? (
        <div className="space-y-2">
          <Textarea value={result.text} readOnly rows={12} className="font-mono text-xs" aria-label="差异结果" />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={handleCopy}>
              {copied ? <Check className="mr-1 h-3.5 w-3.5" /> : <Copy className="mr-1 h-3.5 w-3.5" />}
              {copied ? "已复制" : "复制"}
            </Button>
            <Button type="button" variant="outline" onClick={() => downloadText(result.text, "openapi-diff.txt")}>
              <Download className="mr-1 h-3.5 w-3.5" /> 下载
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
