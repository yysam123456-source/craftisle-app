/**
 * JSON Studio 核心 —— 自包含 Schema 推断 / JSONPath 子集 / TypeScript interface 生成。
 * 全部浏览器本地执行，无第三方依赖。
 */

export type SchemaType = "string" | "number" | "boolean" | "null" | "object" | "array" | "mixed";

export interface JsonSchemaNode {
  type: SchemaType;
  children?: Record<string, JsonSchemaNode>;
  items?: JsonSchemaNode;
  count: number;
}

/** 从样本推断 JSON Schema（宽松合并，不抛错）。 */
export function inferSchema(value: unknown, count = 1): JsonSchemaNode {
  if (value === null) return { type: "null", count };
  if (Array.isArray(value)) {
    const sample = value.slice(0, 50);
    const merged = sample.reduce<JsonSchemaNode | null>((acc, item) => {
      const node = inferSchema(item, 1);
      return acc ? mergeSchema(acc, node) : node;
    }, null);
    return {
      type: "array",
      items: merged || { type: "mixed", count: 0 },
      count,
    };
  }
  if (typeof value === "object") {
    const children: Record<string, JsonSchemaNode> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      children[k] = inferSchema(v, 1);
    }
    return { type: "object", children, count };
  }
  const type =
    typeof value === "string"
      ? "string"
      : typeof value === "number"
        ? "number"
        : typeof value === "boolean"
          ? "boolean"
          : "mixed";
  return { type, count };
}

function mergeSchema(a: JsonSchemaNode, b: JsonSchemaNode): JsonSchemaNode {
  if (a.type === b.type) {
    if (a.type === "object" && a.children && b.children) {
      const children: Record<string, JsonSchemaNode> = { ...a.children };
      for (const [k, v] of Object.entries(b.children)) {
        children[k] = children[k] ? mergeSchema(children[k], v) : v;
      }
      return { type: "object", children, count: a.count + b.count };
    }
    if (a.type === "array" && a.items && b.items) {
      return { type: "array", items: mergeSchema(a.items, b.items), count: a.count + b.count };
    }
    return { ...a, count: a.count + b.count };
  }
  return { type: "mixed", count: a.count + b.count };
}

/** JSON → TypeScript interface（顶层对象）。 */
export function toTypeScript(value: unknown, rootName = "Root"): string {
  const schema = inferSchema(value);
  const lines: string[] = [];
  const emit = (node: JsonSchemaNode, name: string, indent: number) => {
    const pad = "  ".repeat(indent);
    if (node.type === "object" && node.children) {
      lines.push(`${pad}interface ${name} {`);
      for (const [k, v] of Object.entries(node.children)) {
        const key = /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k);
        const optional = v.count < (node.count || 1) ? "?" : "";
        emit(v, `${key}${optional}`, indent + 1);
      }
      lines.push(`${pad}}`);
      return;
    }
    const tsType: Record<SchemaType, string> = {
      string: "string",
      number: "number",
      boolean: "boolean",
      null: "null",
      object: "Record<string, unknown>",
      array: "unknown[]",
      mixed: "unknown",
    };
    lines.push(`${pad}${name}: ${node.type === "array" && node.items ? `${tsTypeOf(node.items)}[]` : tsType[node.type]};`);
  };
  const tsTypeOf = (node: JsonSchemaNode): string => {
    if (node.type === "object") return "Record<string, unknown>";
    if (node.type === "array") return "unknown[]";
    const map: Partial<Record<SchemaType, string>> = {
      string: "string",
      number: "number",
      boolean: "boolean",
      null: "null",
      mixed: "unknown",
    };
    return map[node.type] || "unknown";
  };
  if (schema.type === "object") {
    emit(schema, rootName, 0);
  } else {
    lines.push(`type ${rootName} = ${tsTypeOf(schema)};`);
  }
  return lines.join("\n");
}

/** JSONPath 子集：`$.a.b[0].c`、`$.items[*].name`、`.length` 过滤不支持。 */
export function queryJsonPath(data: unknown, path: string): unknown[] {
  if (!path.trim() || path === "$") return [data];
  const tokens = path
    .replace(/^\$/, "")
    .replace(/\[(\d+|\*)\]/g, ".$1")
    .split(".")
    .filter(Boolean);

  let current: unknown[] = [data];
  for (const token of tokens) {
    const next: unknown[] = [];
    for (const item of current) {
      if (token === "*") {
        if (Array.isArray(item)) next.push(...item);
        else if (item && typeof item === "object") next.push(...Object.values(item));
        continue;
      }
      if (Array.isArray(item)) {
        const idx = Number(token);
        if (Number.isInteger(idx) && idx >= 0 && idx < item.length) next.push(item[idx]);
      } else if (item && typeof item === "object") {
        const val = (item as Record<string, unknown>)[token];
        if (val !== undefined) next.push(val);
      }
    }
    current = next;
  }
  return current;
}

/** 深比较两个 JSON 值的结构差异（路径列表）。 */
export function diffJson(a: unknown, b: unknown): { path: string; type: "added" | "removed" | "changed"; a?: unknown; b?: unknown }[] {
  const out: { path: string; type: "added" | "removed" | "changed"; a?: unknown; b?: unknown }[] = [];
  const walk = (x: unknown, y: unknown, path: string) => {
    if (JSON.stringify(x) === JSON.stringify(y)) return;
    if (x === undefined) {
      out.push({ path, type: "added", b: y });
      return;
    }
    if (y === undefined) {
      out.push({ path, type: "removed", a: x });
      return;
    }
    if (typeof x !== typeof y || x === null || y === null || typeof x !== "object") {
      out.push({ path, type: "changed", a: x, b: y });
      return;
    }
    const keys = new Set([...Object.keys(x as object), ...Object.keys(y as object)]);
    for (const k of keys) {
      walk(
        (x as Record<string, unknown>)[k],
        (y as Record<string, unknown>)[k],
        path ? `${path}.${k}` : k,
      );
    }
  };
  walk(a, b, "");
  return out;
}
