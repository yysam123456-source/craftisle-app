/**
 * OpenAPI / Swagger: read the operations out of a spec, diff two of them, and
 * emit TypeScript types from the schema section. JSON input only — the page
 * says so instead of half-parsing YAML.
 */

type Schema = Record<string, unknown>;
type Spec = {
  openapi?: string;
  swagger?: string;
  info?: { title?: string; version?: string; description?: string };
  servers?: { url?: string }[];
  host?: string;
  basePath?: string;
  paths?: Record<string, Record<string, unknown>>;
  components?: { schemas?: Record<string, Schema> };
  definitions?: Record<string, Schema>;
};

export type Operation = {
  method: string;
  path: string;
  operationId: string | null;
  summary: string;
  tags: string[];
  deprecated: boolean;
  parameters: { name: string; location: string; required: boolean; type: string }[];
  requestBody: boolean;
  requiredBody: boolean;
  responses: { code: string; description: string }[];
};

export type SpecReport = {
  kind: "OpenAPI 3" | "Swagger 2" | "未知";
  title: string;
  version: string;
  servers: string[];
  paths: number;
  operations: number;
  schemas: number;
  tags: string[];
  deprecated: number;
  issues: string[];
};

export type Change = {
  kind: "added" | "removed" | "changed";
  target: string;
  detail: string;
  breaking: boolean;
};

const METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];

/** Parse and sanity-check a spec document. */
export function parseSpec(text: string): { ok: true; spec: Spec } | { ok: false; issues: string[] } {
  const trimmed = (text || "").trim();
  if (!trimmed) return { ok: false, issues: ["先提供一份 OpenAPI JSON。"] };
  if (!trimmed.startsWith("{")) {
    return { ok: false, issues: ["这份文件不是 JSON 对象。YAML 规格请先转成 JSON，页面不做 YAML 解析。"] };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (error) {
    return { ok: false, issues: [`JSON 解析失败：${error instanceof Error ? error.message : "格式错误"}`] };
  }
  if (!parsed || typeof parsed !== "object") return { ok: false, issues: ["顶层不是对象。"] };
  const spec = parsed as Spec;
  if (!spec.openapi && !spec.swagger) {
    return { ok: false, issues: ["缺少 openapi / swagger 字段，认不出是哪一版规格。"] };
  }
  if (!spec.paths) return { ok: false, issues: ["缺少 paths，定义不了任何接口。"] };
  return { ok: true, spec };
}

export function schemasOf(spec: Spec): Record<string, Schema> {
  return spec.components?.schemas ?? spec.definitions ?? {};
}

/** Every operation, in path order then method order. */
export function listOperations(spec: Spec): Operation[] {
  const operations: Operation[] = [];
  for (const [path, item] of Object.entries(spec.paths ?? {})) {
    if (!item || typeof item !== "object") continue;
    for (const method of METHODS) {
      const raw = (item as Record<string, unknown>)[method];
      if (!raw || typeof raw !== "object") continue;
      const operation = raw as Record<string, unknown>;
      const params = Array.isArray(operation.parameters) ? operation.parameters : [];
      const requestBody = operation.requestBody as Record<string, unknown> | undefined;
      const responsesRaw = (operation.responses ?? {}) as Record<string, Record<string, unknown>>;
      const responses = Object.entries(responsesRaw).map(([code, value]) => ({
        code,
        description: typeof value?.description === "string" ? value.description : "",
      }));
      const tags = Array.isArray(operation.tags) ? operation.tags.filter((tag): tag is string => typeof tag === "string") : [];
      operations.push({
        method: method.toUpperCase(),
        path,
        operationId: typeof operation.operationId === "string" ? operation.operationId : null,
        summary: typeof operation.summary === "string" ? operation.summary : "",
        tags,
        deprecated: operation.deprecated === true,
        parameters: params.map((param) => {
          const entry = param as Record<string, unknown>;
          const schema = entry.schema as Schema | undefined;
          return {
            name: typeof entry.name === "string" ? entry.name : "",
            location: typeof entry.in === "string" ? entry.in : "",
            required: entry.required === true,
            type: typeof schema?.type === "string" ? schema.type : "—",
          };
        }),
        requestBody: Boolean(requestBody),
        requiredBody: requestBody?.required === true,
        responses,
      });
    }
  }
  return operations;
}

/** A one-screen report about the document. */
export function summarize(spec: Spec): SpecReport {
  const operations = listOperations(spec);
  const issues: string[] = [];
  const kind: SpecReport["kind"] = spec.openapi ? "OpenAPI 3" : spec.swagger ? "Swagger 2" : "未知";
  const tags = [...new Set(operations.flatMap((operation) => operation.tags))].sort();
  if (!operations.length) issues.push("paths 里没有任何操作。");
  if (!spec.info?.title) issues.push("info.title 为空，生成的文档页会没有标题。");
  if (kind === "OpenAPI 3" && !spec.servers?.length) issues.push("OpenAPI 3 建议写 servers，否则客户端不知道该连哪。");
  const dupes = new Set<string>();
  for (const operation of operations) {
    if (operation.operationId) {
      if (dupes.has(operation.operationId)) issues.push(`operationId 重复：${operation.operationId}，代码生成会撞名。`);
      dupes.add(operation.operationId);
    } else {
      issues.push(`${operation.method} ${operation.path} 没有 operationId。`);
    }
  }
  return {
    kind,
    title: spec.info?.title ?? "（无标题）",
    version: spec.info?.version ?? "—",
    servers: spec.servers?.map((server) => server.url ?? "").filter(Boolean) ?? (spec.host ? [`${spec.host}${spec.basePath ?? ""}`] : []),
    paths: Object.keys(spec.paths ?? {}).length,
    operations: operations.length,
    schemas: Object.keys(schemasOf(spec)).length,
    tags,
    deprecated: operations.filter((operation) => operation.deprecated).length,
    issues,
  };
}

const key = (operation: Operation): string => `${operation.method} ${operation.path}`;

/** Compare two specs, treating removals and new required inputs as breaking. */
export function diffSpecs(before: Spec, after: Spec): { changes: Change[]; breaking: number; note: string } {
  const changes: Change[] = [];
  const oldOps = new Map(listOperations(before).map((operation) => [key(operation), operation]));
  const newOps = new Map(listOperations(after).map((operation) => [key(operation), operation]));

  for (const [id, operation] of newOps) {
    if (!oldOps.has(id)) {
      changes.push({ kind: "added", target: id, detail: operation.summary || "新增操作", breaking: false });
    }
  }
  for (const [id, operation] of oldOps) {
    if (!newOps.has(id)) {
      changes.push({ kind: "removed", target: id, detail: operation.summary || "移除操作", breaking: true });
    }
  }
  for (const [id, next] of newOps) {
    const previous = oldOps.get(id);
    if (!previous) continue;
    const oldParams = new Map(previous.parameters.map((param) => [`${param.location}:${param.name}`, param]));
    const newParams = new Map(next.parameters.map((param) => [`${param.location}:${param.name}`, param]));
    for (const [paramId, param] of newParams) {
      const existed = oldParams.get(paramId);
      if (!existed) {
        changes.push({
          kind: "added", target: `${id} · 参数 ${param.name}`, detail: `${param.location} 参数，${param.required ? "必填" : "可选"}`,
          breaking: param.required,
        });
      } else {
        if (!existed.required && param.required) {
          changes.push({ kind: "changed", target: `${id} · 参数 ${param.name}`, detail: "从可选变成必填", breaking: true });
        }
        if (existed.type !== param.type) {
          changes.push({ kind: "changed", target: `${id} · 参数 ${param.name}`, detail: `类型 ${existed.type} → ${param.type}`, breaking: true });
        }
      }
    }
    for (const [paramId, param] of oldParams) {
      if (!newParams.has(paramId)) {
        changes.push({ kind: "removed", target: `${id} · 参数 ${param.name}`, detail: `${param.location} 参数被移除`, breaking: false });
      }
    }
    if (previous.requiredBody !== next.requiredBody) {
      changes.push({
        kind: "changed", target: `${id} · 请求体`,
        detail: next.requiredBody ? "请求体变成必填" : "请求体不再必填", breaking: next.requiredBody,
      });
    }
    const oldCodes = new Set(previous.responses.map((response) => response.code));
    const newCodes = new Set(next.responses.map((response) => response.code));
    for (const code of oldCodes) {
      if (!newCodes.has(code)) changes.push({ kind: "removed", target: `${id} · 响应 ${code}`, detail: "响应码被移除", breaking: true });
    }
    for (const code of newCodes) {
      if (!oldCodes.has(code)) changes.push({ kind: "added", target: `${id} · 响应 ${code}`, detail: "新增响应码", breaking: false });
    }
    if (previous.deprecated !== next.deprecated) {
      changes.push({
        kind: "changed", target: id, detail: next.deprecated ? "标记为废弃" : "取消废弃", breaking: false,
      });
    }
  }

  const oldSchemas = schemasOf(before);
  const newSchemas = schemasOf(after);
  for (const [name, schema] of Object.entries(newSchemas)) {
    if (!oldSchemas[name]) {
      changes.push({ kind: "added", target: `schema ${name}`, detail: "新增模型", breaking: false });
      continue;
    }
    const beforeProps = propertiesOf(oldSchemas[name]);
    const afterProps = propertiesOf(schema);
    for (const prop of Object.keys(afterProps)) {
      if (!beforeProps[prop]) {
        changes.push({
          kind: "added", target: `schema ${name}.${prop}`,
          detail: `新增字段（${requiredOf(schema).includes(prop) ? "必填" : "可选"}）`,
          breaking: requiredOf(schema).includes(prop),
        });
      }
    }
    for (const prop of Object.keys(beforeProps)) {
      if (!afterProps[prop]) {
        changes.push({ kind: "removed", target: `schema ${name}.${prop}`, detail: "字段被删除", breaking: true });
        continue;
      }
      const beforeType = typeOf(beforeProps[prop]);
      const afterType = typeOf(afterProps[prop]);
      if (beforeType !== afterType) {
        changes.push({ kind: "changed", target: `schema ${name}.${prop}`, detail: `类型 ${beforeType} → ${afterType}`, breaking: true });
      }
    }
    for (const prop of requiredOf(schema)) {
      if (!requiredOf(oldSchemas[name]).includes(prop)) {
        changes.push({ kind: "changed", target: `schema ${name}.${prop}`, detail: "变成必填", breaking: true });
      }
    }
  }
  for (const name of Object.keys(oldSchemas)) {
    if (!newSchemas[name]) changes.push({ kind: "removed", target: `schema ${name}`, detail: "模型被删除", breaking: true });
  }

  const breaking = changes.filter((change) => change.breaking).length;
  const note = changes.length
    ? `${changes.length} 处变化，其中 ${breaking} 处可能破坏既有客户端。`
    : "两份规格在操作、参数、响应和模型上没有差异。";
  return { changes, breaking, note };
}

function propertiesOf(schema: Schema | undefined): Record<string, Schema> {
  const props = schema?.properties;
  return props && typeof props === "object" ? (props as Record<string, Schema>) : {};
}

function requiredOf(schema: Schema | undefined): string[] {
  const required = schema?.required;
  return Array.isArray(required) ? required.filter((entry): entry is string => typeof entry === "string") : [];
}

function typeOf(schema: Schema | undefined): string {
  if (!schema) return "any";
  if (typeof schema.$ref === "string") return schema.$ref.split("/").pop() ?? "ref";
  if (schema.type === "array") return `${typeOf(schema.items as Schema | undefined)}[]`;
  const union = (schema.oneOf ?? schema.anyOf) as Schema[] | undefined;
  if (Array.isArray(union)) return union.map((entry) => typeOf(entry)).join(" | ");
  return typeof schema.type === "string" ? schema.type : "object";
}

const IDENT = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

function tsName(raw: string): string {
  const cleaned = raw.replace(/[^A-Za-z0-9_$]/g, "_");
  const withPrefix = /^[0-9]/.test(cleaned) ? `_${cleaned}` : cleaned;
  return withPrefix || "Unnamed";
}

function propKey(name: string): string {
  return IDENT.test(name) ? name : JSON.stringify(name);
}

/** Map one schema node onto a TypeScript type expression. */
export function tsType(schema: unknown, indent = 0, depth = 0): string {
  if (!schema || typeof schema !== "object" || depth > 12) return "unknown";
  const node = schema as Schema;
  if (typeof node.$ref === "string") return tsName(node.$ref.split("/").pop() ?? "Ref");
  const union = (node.oneOf ?? node.anyOf) as Schema[] | undefined;
  if (Array.isArray(union) && union.length) return union.map((entry) => tsType(entry, indent, depth + 1)).join(" | ");
  const allOf = node.allOf as Schema[] | undefined;
  if (Array.isArray(allOf) && allOf.length) return allOf.map((entry) => tsType(entry, indent, depth + 1)).join(" & ");
  if (Array.isArray(node.enum) && node.enum.length) {
    return node.enum.every((value) => typeof value === "string")
      ? node.enum.map((value) => JSON.stringify(value)).join(" | ")
      : node.enum.map((value) => String(value)).join(" | ");
  }
  const type = typeof node.type === "string" ? node.type : undefined;
  const nullable = node.nullable === true;
  let base: string;
  if (type === "string") base = "string";
  else if (type === "integer" || type === "number") base = "number";
  else if (type === "boolean") base = "boolean";
  else if (type === "null") base = "null";
  else if (type === "array") {
    const items = node.items as Schema | undefined;
    const inner = tsType(items, indent, depth + 1);
    base = `${/ [|&] /.test(inner) ? `(${inner})` : inner}[]`;
  } else if (type === "object" || propertiesOf(node) && Object.keys(propertiesOf(node)).length) {
    const props = propertiesOf(node);
    const required = requiredOf(node);
    const entries = Object.entries(props);
    if (!entries.length) {
      const extra = node.additionalProperties;
      base = extra && typeof extra === "object" ? `Record<string, ${tsType(extra, indent, depth + 1)}>` : "Record<string, unknown>";
    } else {
      const pad = "  ".repeat(indent + 1);
      const lines = entries.map(([name, child]) => {
        const optional = required.includes(name) ? "" : "?";
        return `${pad}${propKey(name)}${optional}: ${tsType(child, indent + 1, depth + 1)};`;
      });
      base = `{\n${lines.join("\n")}\n${"  ".repeat(indent)}}`;
    }
  } else if (node.additionalProperties && typeof node.additionalProperties === "object") {
    base = `Record<string, ${tsType(node.additionalProperties, indent, depth + 1)}>`;
  } else {
    base = "unknown";
  }
  return nullable ? `${base} | null` : base;
}

/** Pull the JSON schema out of a response / request body object. */
function bodySchema(container: unknown): unknown {
  if (!container || typeof container !== "object") return undefined;
  const node = container as Record<string, unknown>;
  const content = node.content as Record<string, { schema?: unknown }> | undefined;
  if (content) {
    const json = content["application/json"] ?? Object.values(content)[0];
    return json?.schema;
  }
  return node.schema;
}

/** Emit `export interface` per schema, plus request/response types per operation. */
export function toTypeScript(spec: Spec, options: { interfaces?: boolean; operations?: boolean } = {}): string {
  const schemas = schemasOf(spec);
  const lines: string[] = ["// Generated from an OpenAPI document. Review before committing."];
  lines.push("");

  for (const [name, schema] of Object.entries(schemas)) {
    const props = propertiesOf(schema);
    const required = requiredOf(schema);
    const alias = tsName(name);
    if (options.interfaces === false || !Object.keys(props).length || schema.allOf) {
      lines.push(`export type ${alias} = ${tsType(schema)};`, "");
      continue;
    }
    lines.push(`export interface ${alias} {`);
    for (const [prop, child] of Object.entries(props)) {
      const optional = required.includes(prop) ? "" : "?";
      lines.push(`  ${propKey(prop)}${optional}: ${tsType(child, 1)};`);
    }
    lines.push("}", "");
  }

  const emitted = new Set(Object.keys(schemas).map((name) => tsName(name)));
  if (options.operations === false) return `${lines.join("\n").trimEnd()}\n`;
  for (const [path, item] of Object.entries(spec.paths ?? {})) {
    if (!item || typeof item !== "object") continue;
    for (const method of METHODS) {
      const operation = (item as Record<string, unknown>)[method] as Record<string, unknown> | undefined;
      if (!operation || typeof operation !== "object") continue;
      const base = typeof operation.operationId === "string" ? tsName(operation.operationId) : null;
      if (!base) continue;
      const summary = typeof operation.summary === "string" ? operation.summary : "";
      const responses = (operation.responses ?? {}) as Record<string, unknown>;
      const successCode = Object.keys(responses).find((code) => /^2\d\d$|^2XX$/.test(code));
      const requestSchema = bodySchema(operation.requestBody);
      if (requestSchema && !emitted.has(`${base}Request`)) {
        emitted.add(`${base}Request`);
        lines.push(`/** ${method.toUpperCase()} ${path}${summary ? ` — ${summary}` : ""} request body */`);
        lines.push(`export type ${base}Request = ${tsType(requestSchema)};`, "");
      }
      if (successCode && !emitted.has(`${base}Result`)) {
        emitted.add(`${base}Result`);
        const schema = bodySchema(responses[successCode]);
        lines.push(`/** ${method.toUpperCase()} ${path}${summary ? ` — ${summary}` : ""} ${successCode} response */`);
        lines.push(`export type ${base}Result = ${schema ? tsType(schema) : "void"};`, "");
      }
    }
  }

  return `${lines.join("\n").trimEnd()}\n`;
}
