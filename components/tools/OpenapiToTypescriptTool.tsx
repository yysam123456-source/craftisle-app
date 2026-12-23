"use client";

/** Generate TypeScript types from an OpenAPI schema section, plus per-operation request/response aliases. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { parseSpec, summarize, toTypeScript } from "@/lib/tools-kit/openapi";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE = JSON.stringify(
  {
    openapi: "3.0.0",
    info: { title: "Craftisle Example API", version: "1.0.0" },
    paths: {
      "/items": {
        post: {
          operationId: "createItem",
          summary: "Create item",
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/Item" } } } },
          responses: { "201": { description: "created", content: { "application/json": { schema: { $ref: "#/components/schemas/Item" } } } } },
        },
      },
    },
    components: {
      schemas: {
        Item: {
          type: "object",
          required: ["id", "name"],
          properties: {
            id: { type: "string" },
            name: { type: "string" },
            price: { type: "number" },
            tags: { type: "array", items: { type: "string" } },
            status: { type: "string", enum: ["draft", "live"] },
          },
        },
      },
    },
  },
  null,
  2
);

function generate(input: string, interfaces: boolean, names: boolean): ToolOutcome<string> {
  const parsed = parseSpec(input);
  if (!parsed.ok) return { ok: false, issues: parsed.issues.map((message) => ({ message })) };
  const report = summarize(parsed.spec);
  if (!report.schemas && !names) {
    return { ok: false, issues: [{ message: "这份规格没有 components.schemas / definitions，也没有可命名的操作，生成不出类型。" }] };
  }
  const output = toTypeScript(parsed.spec, { interfaces, operations: names });
  return ok(output);
}

export default function OpenapiToTypescriptTool() {
  const [interfaces, setInterfaces] = useState(true);
  const [names, setNames] = useState(true);
  return (
    <DualTextShell
      inputLabel="OpenAPI / Swagger JSON"
      outputLabel="TypeScript"
      inputPlaceholder={SAMPLE}
      onRun={(input) => generate(input, interfaces, names)}
      runLabel="生成类型"
      downloadName="openapi-types.ts"
      downloadMime="text/plain;charset=utf-8"
      options={
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2">
            模型写法
            <select
              className="h-9 rounded-md border border-input bg-background px-2 text-sm"
              value={interfaces ? "interface" : "type"}
              onChange={(event) => setInterfaces(event.target.value === "interface")}
            >
              <option value="interface">interface</option>
              <option value="type">type</option>
            </select>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={names} onChange={(event) => setNames(event.target.checked)} />
            附带操作的请求/响应类型
          </label>
        </div>
      }
    />
  );
}
