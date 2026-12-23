"use client";

/** Explore a GraphQL SDL file: types, fields, arguments, and the mistakes in the schema. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { auditSchema, parseSdl, summarizeSchema, type GqlType } from "@/lib/tools-kit/graphql";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE = `type Query {
  user(id: ID!): User
  search(term: String!, limit: Int = 10): [SearchResult!]!
}

interface Node {
  id: ID!
  name: String
}

type User implements Node {
  id: ID!
  name: String
  email: String!
  posts(first: Int): [Post!]
}

type Post {
  id: ID!
  author: User
}

enum Role {
  ADMIN
  VIEWER
}

union SearchResult = User | Post

input UserFilter {
  role: Role
  term: String
}`;

const KIND_LABEL: Record<GqlType["kind"], string> = {
  type: "type",
  interface: "interface",
  input: "input",
  enum: "enum",
  union: "union",
  scalar: "scalar",
};

function describe(type: GqlType): string[] {
  const lines: string[] = [];
  const head = `${KIND_LABEL[type.kind]} ${type.name}${
    type.implements.length ? ` implements ${type.implements.join(" & ")}` : ""
  }`;
  lines.push(head);
  if (type.kind === "enum") {
    lines.push(`  ${type.values.join(" | ") || "（无取值）"}`);
    return lines;
  }
  if (type.kind === "union") {
    lines.push(`  = ${type.members.join(" | ") || "（无成员）"}`);
    return lines;
  }
  if (type.kind === "scalar") return lines;
  for (const field of type.fields) {
    const args = field.args.length
      ? `(${field.args.map((arg) => `${arg.name}: ${arg.type}${arg.defaultValue !== undefined ? ` = ${arg.defaultValue}` : ""}`).join(", ")})`
      : "";
    lines.push(`  ${field.name}${args}: ${field.type}`);
  }
  if (!type.fields.length) lines.push("  （无字段）");
  return lines;
}

function render(input: string, view: "detail" | "roots"): ToolOutcome<string> {
  if (!input.trim()) return ok("");
  const parsed = parseSdl(input);
  if (!parsed.ok) return { ok: false, issues: parsed.issues.map((message) => ({ message })) };
  const schema = parsed.schema;
  const counts = summarizeSchema(schema);
  const findings = auditSchema(schema);
  const lines: string[] = [];

  lines.push(
    `${counts.counts.map((entry) => `${KIND_LABEL[entry.kind as GqlType["kind"]]} ${entry.count}`).join(" · ")} · 字段 ${counts.fields} 个`
  );
  if (schema.rootQuery || schema.rootMutation || schema.rootSubscription) {
    const roots = [
      schema.rootQuery ? `query=${schema.rootQuery}` : "",
      schema.rootMutation ? `mutation=${schema.rootMutation}` : "",
      schema.rootSubscription ? `subscription=${schema.rootSubscription}` : "",
    ].filter(Boolean);
    lines.push(`根类型：${roots.join("  ")}`);
  }
  lines.push("");

  if (view === "roots") {
    const query = schema.types.find((type) => type.name === (schema.rootQuery ?? "Query"));
    if (query) {
      lines.push("入口字段：");
      for (const field of query.fields) {
        const args = field.args.map((arg) => `${arg.name}: ${arg.type}`).join(", ");
        lines.push(`  ${field.name}${args ? `(${args})` : ""} → ${field.type}`);
      }
    } else {
      lines.push("没有找到 Query 根类型。");
    }
    lines.push("");
  } else {
    const groups: GqlType["kind"][] = ["type", "interface", "input", "enum", "union", "scalar"];
    for (const kind of groups) {
      const group = schema.types.filter((type) => type.kind === kind && !type.directive);
      if (!group.length) continue;
      lines.push(`── ${KIND_LABEL[kind]}（${group.length}）`);
      for (const type of group) {
        for (const line of describe(type)) lines.push(line.startsWith("  ") ? line : `  ${line}`);
      }
      lines.push("");
    }
  }

  lines.push("检查：");
  if (!findings.length) lines.push("  没有发现问题。");
  for (const finding of findings) {
    const label = finding.severity === "error" ? "错误" : finding.severity === "warning" ? "警告" : "建议";
    lines.push(`  [${label}] ${finding.where} — ${finding.message}`);
  }

  return ok(lines.join("\n"));
}

export default function GraphqlSchemaExplorerTool() {
  const [view, setView] = useState<"detail" | "roots">("detail");
  return (
    <DualTextShell
      inputLabel="GraphQL SDL"
      outputLabel="结构"
      inputPlaceholder={SAMPLE}
      onRun={(input) => render(input, view)}
      runLabel="解析"
      downloadName="graphql-schema.txt"
      rows={16}
      options={
        <label className="flex items-center gap-2 text-sm">
          视图
          <select
            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            value={view}
            onChange={(event) => setView(event.target.value === "roots" ? "roots" : "detail")}
          >
            <option value="detail">全部类型</option>
            <option value="roots">只看入口</option>
          </select>
        </label>
      }
      derive={(input) => {
        const parsed = parseSdl(input);
        if (!parsed.ok) return null;
        const counts = summarizeSchema(parsed.schema);
        const errors = auditSchema(parsed.schema).filter((finding) => finding.severity === "error").length;
        return (
          <p className="text-xs text-muted-foreground">
            {parsed.schema.types.length} 个定义 · {counts.fields} 个字段 · {errors} 处错误
          </p>
        );
      }}
    />
  );
}
