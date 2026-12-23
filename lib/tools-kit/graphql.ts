/**
 * GraphQL SDL: read type/interface/union/enum/input/scalar definitions and
 * report the mistakes a schema can carry without any server — duplicate names,
 * types that are never defined, an object that implements half an interface.
 */

export type GqlArg = { name: string; type: string; defaultValue?: string };

export type GqlField = { name: string; type: string; args: GqlArg[] };

export type GqlType = {
  kind: "type" | "interface" | "input" | "enum" | "union" | "scalar";
  name: string;
  implements: string[];
  fields: GqlField[];
  values: string[];
  members: string[];
  directive: boolean;
};

export type GqlSchema = {
  types: GqlType[];
  rootQuery: string | null;
  rootMutation: string | null;
  rootSubscription: string | null;
};

export type GqlFinding = { severity: "error" | "warning" | "note"; where: string; message: string };

type Token = { kind: "name" | "punct" | "string" | "number" | "spread" | "comment"; value: string };

const BUILT_IN = new Set(["Int", "Float", "String", "Boolean", "ID"]);

/** Tokenise SDL. Comments are dropped; strings keep their value without quotes. */
export function tokenizeSdl(text: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  const source = text;

  while (index < source.length) {
    const char = source[index];
    if (/\s|,/.test(char)) {
      index += 1;
      continue;
    }
    if (char === "#") {
      while (index < source.length && source[index] !== "\n") index += 1;
      continue;
    }
    if (source.startsWith('"""', index)) {
      const end = source.indexOf('"""', index + 3);
      const value = end === -1 ? source.slice(index + 3) : source.slice(index + 3, end);
      tokens.push({ kind: "string", value: value.trim() });
      index = end === -1 ? source.length : end + 3;
      continue;
    }
    if (char === '"') {
      let end = index + 1;
      while (end < source.length && source[end] !== '"') {
        if (source[end] === "\\") end += 1;
        end += 1;
      }
      tokens.push({ kind: "string", value: source.slice(index + 1, end) });
      index = end + 1;
      continue;
    }
    if (source.startsWith("...", index)) {
      tokens.push({ kind: "spread", value: "..." });
      index += 3;
      continue;
    }
    if (/[_A-Za-z]/.test(char)) {
      let end = index;
      while (end < source.length && /[_0-9A-Za-z]/.test(source[end])) end += 1;
      tokens.push({ kind: "name", value: source.slice(index, end) });
      index = end;
      continue;
    }
    if (/[-0-9]/.test(char)) {
      let end = index + 1;
      while (end < source.length && /[0-9.eE+-]/.test(source[end])) end += 1;
      tokens.push({ kind: "number", value: source.slice(index, end) });
      index = end;
      continue;
    }
    tokens.push({ kind: "punct", value: char });
    index += 1;
  }

  return tokens;
}

class Cursor {
  private position = 0;
  constructor(private readonly tokens: Token[]) {}

  peek(offset = 0): Token | undefined {
    return this.tokens[this.position + offset];
  }

  next(): Token | undefined {
    const token = this.tokens[this.position];
    this.position += 1;
    return token;
  }

  done(): boolean {
    return this.position >= this.tokens.length;
  }

  isPunct(value: string): boolean {
    const token = this.peek();
    return token?.kind === "punct" && token.value === value;
  }

  eatPunct(value: string): boolean {
    if (this.isPunct(value)) {
      this.position += 1;
      return true;
    }
    return false;
  }

  /** Balance-aware skip: used for descriptions, defaults and directive bodies. */
  skipBalanced(open: string, close: string): void {
    if (!this.eatPunct(open)) return;
    let depth = 1;
    while (!this.done() && depth > 0) {
      const token = this.next();
      if (!token || token.kind !== "punct") continue;
      if (token.value === open) depth += 1;
      if (token.value === close) depth -= 1;
    }
  }
}

/** Parse a type reference like `[Foo!]!` into the base type name. */
export function baseTypeName(typeRef: string): string {
  return typeRef.replace(/[[\]!]/g, "").trim();
}

/** Parse a type reference, keeping list and non-null markers. */
function readTypeRef(cursor: Cursor): string {
  let out = "";
  if (cursor.eatPunct("[")) {
    out += `[${readTypeRef(cursor)}`;
    if (cursor.eatPunct("]")) out += "]";
  } else {
    const token = cursor.next();
    out += token?.value ?? "Unknown";
  }
  if (cursor.eatPunct("!")) out += "!";
  return out;
}

/** Parse one SDL document into a type list. Tolerates `extend` and directives. */
export function parseSdl(text: string): { ok: true; schema: GqlSchema } | { ok: false; issues: string[] } {
  const tokens = tokenizeSdl(text);
  if (!tokens.length) return { ok: false, issues: ["没有读到任何 SDL 内容。"] };
  const cursor = new Cursor(tokens);
  const types: GqlType[] = [];
  const issues: string[] = [];
  let rootQuery: string | null = null;
  let rootMutation: string | null = null;
  let rootSubscription: string | null = null;

  while (!cursor.done()) {
    const token = cursor.next();
    if (!token) break;
    if (token.kind === "string") continue; // description
    if (token.kind !== "name") continue;

    if (token.value === "extend") continue;
    if (token.value === "directive") {
      while (cursor.peek()?.kind === "punct" && cursor.peek()?.value === "@") cursor.next();
      const name = cursor.next()?.value ?? "";
      if (cursor.isPunct("(")) cursor.skipBalanced("(", ")");
      if (cursor.peek()?.value === "repeatable") cursor.next();
      if (cursor.peek()?.value === "on") cursor.next();
      while (cursor.peek()?.kind === "punct" && ["|", "&"].includes(cursor.peek()?.value ?? "")) cursor.next();
      while (cursor.peek()?.kind === "name" && !["schema", "type", "interface", "input", "enum", "union", "scalar", "directive", "extend"].includes(cursor.peek()?.value ?? "")) cursor.next();
      types.push({ kind: "type", name, implements: [], fields: [], values: [], members: [], directive: true });
      continue;
    }
    if (token.value === "schema") {
      if (cursor.isPunct("@")) {
        cursor.next();
        cursor.next();
        if (cursor.isPunct("(")) cursor.skipBalanced("(", ")");
      }
      if (cursor.eatPunct("{")) {
        while (!cursor.done() && !cursor.isPunct("}")) {
          const operation = cursor.next();
          if (!operation) break;
          if (cursor.eatPunct(":")) {
            const typeName = cursor.next()?.value ?? "";
            if (operation.value === "query") rootQuery = typeName;
            if (operation.value === "mutation") rootMutation = typeName;
            if (operation.value === "subscription") rootSubscription = typeName;
          }
        }
        cursor.eatPunct("}");
      }
      continue;
    }

    const kinds = ["type", "interface", "input", "enum", "union", "scalar"];
    if (!kinds.includes(token.value)) continue;
    const kind = token.value as GqlType["kind"];
    const name = cursor.next()?.value ?? "";
    const entry: GqlType = { kind, name, implements: [], fields: [], values: [], members: [], directive: false };

    if (kind === "scalar") {
      if (cursor.isPunct("@")) {
        cursor.next();
        cursor.next();
        if (cursor.isPunct("(")) cursor.skipBalanced("(", ")");
      }
      types.push(entry);
      continue;
    }

    if (kind === "union") {
      if (cursor.peek()?.value === "@") {
        cursor.next();
        cursor.next();
        if (cursor.isPunct("(")) cursor.skipBalanced("(", ")");
      }
      if (cursor.eatPunct("=")) {
        cursor.eatPunct("|");
        while (cursor.peek()?.kind === "name") {
          entry.members.push(cursor.next()?.value ?? "");
          if (!cursor.eatPunct("|")) break;
        }
      }
      types.push(entry);
      continue;
    }

    if (cursor.peek()?.value === "implements") {
      cursor.next();
      cursor.eatPunct("&");
      while (cursor.peek()?.kind === "name") {
        entry.implements.push(cursor.next()?.value ?? "");
        if (!cursor.eatPunct("&")) break;
      }
    }
    while (cursor.isPunct("@")) {
      cursor.next();
      cursor.next();
      if (cursor.isPunct("(")) cursor.skipBalanced("(", ")");
    }

    if (kind === "enum") {
      if (cursor.eatPunct("{")) {
        while (!cursor.done() && !cursor.isPunct("}")) {
          const value = cursor.next();
          if (!value) break;
          if (value.kind === "name") entry.values.push(value.value);
          if (cursor.isPunct("@")) {
            cursor.next();
            cursor.next();
            if (cursor.isPunct("(")) cursor.skipBalanced("(", ")");
          }
        }
        cursor.eatPunct("}");
      }
      types.push(entry);
      continue;
    }

    if (cursor.eatPunct("{")) {
      while (!cursor.done() && !cursor.isPunct("}")) {
        const fieldToken = cursor.next();
        if (!fieldToken) break;
        if (fieldToken.kind === "string") continue;
        if (fieldToken.kind !== "name") continue;
        const field: GqlField = { name: fieldToken.value, type: "Unknown", args: [] };
        if (cursor.eatPunct("(")) {
          while (!cursor.done() && !cursor.isPunct(")")) {
            const argName = cursor.next();
            if (!argName || argName.kind !== "name") {
              if (argName?.kind === "punct") continue;
              break;
            }
            if (!cursor.eatPunct(":")) continue;
            const argType = readTypeRef(cursor);
            let defaultValue: string | undefined;
            if (cursor.eatPunct("=")) {
              const value = cursor.next();
              defaultValue = value?.value;
            }
            field.args.push({ name: argName.value, type: argType, defaultValue });
          }
          cursor.eatPunct(")");
        }
        if (cursor.eatPunct(":")) field.type = readTypeRef(cursor);
        if (cursor.isPunct("@")) {
          cursor.next();
          cursor.next();
          if (cursor.isPunct("(")) cursor.skipBalanced("(", ")");
        }
        entry.fields.push(field);
      }
      cursor.eatPunct("}");
    }

    types.push(entry);
  }

  if (!types.length) issues.push("没有解析出任何类型定义。");
  return issues.length && !types.length
    ? { ok: false, issues }
    : { ok: true, schema: { types, rootQuery, rootMutation, rootSubscription } };
}

/** Check the parsed schema: duplicate names, dangling references, shape mistakes. */
export function auditSchema(schema: GqlSchema): GqlFinding[] {
  const findings: GqlFinding[] = [];
  const byName = new Map<string, GqlType>();
  for (const type of schema.types) {
    if (byName.has(type.name)) {
      findings.push({ severity: "error", where: type.name, message: "类型名重复，SDL 会编译失败。" });
      continue;
    }
    byName.set(type.name, type);
  }

  const known = new Set([...byName.keys(), ...BUILT_IN]);

  const fieldTypes: { where: string; type: string }[] = [];
  for (const type of schema.types) {
    if (type.directive) continue;
    if ((type.kind === "type" || type.kind === "interface") && !type.fields.length) {
      findings.push({ severity: "error", where: type.name, message: `${type.kind} 没有任何字段。` });
    }
    if (type.kind === "input" && !type.fields.length) {
      findings.push({ severity: "error", where: type.name, message: "input 没有任何字段。" });
    }
    if (type.kind === "enum") {
      if (!type.values.length) findings.push({ severity: "error", where: type.name, message: "enum 没有取值。" });
      const seen = new Set<string>();
      for (const value of type.values) {
        if (seen.has(value)) findings.push({ severity: "error", where: type.name, message: `枚举值 ${value} 重复。` });
        seen.add(value);
      }
    }
    if (type.kind === "union" && !type.members.length) {
      findings.push({ severity: "error", where: type.name, message: "union 没有成员类型。" });
    }
    for (const member of type.members) {
      if (!byName.has(member)) findings.push({ severity: "error", where: type.name, message: `union 成员 ${member} 没有定义。` });
      else if (byName.get(member)?.kind !== "type") {
        findings.push({ severity: "warning", where: type.name, message: `union 成员 ${member} 是 ${byName.get(member)?.kind}，union 只接受 object。` });
      }
    }
    for (const name of type.implements) {
      const target = byName.get(name);
      if (!target) {
        findings.push({ severity: "error", where: type.name, message: `implements ${name}，但 ${name} 没有定义。` });
        continue;
      }
      if (target.kind !== "interface") {
        findings.push({ severity: "error", where: type.name, message: `implements ${name}，但 ${name} 是 ${target.kind}。` });
        continue;
      }
      const own = new Map(type.fields.map((field) => [field.name, field]));
      for (const required of target.fields) {
        const field = own.get(required.name);
        if (!field) {
          findings.push({ severity: "error", where: type.name, message: `缺少接口 ${name} 要求的字段 ${required.name}。` });
        } else if (field.type !== required.type) {
          findings.push({
            severity: "error", where: `${type.name}.${required.name}`,
            message: `类型与接口不一致：接口是 ${required.type}，这里是 ${field.type}。`,
          });
        }
      }
    }
    for (const field of type.fields) {
      fieldTypes.push({ where: `${type.name}.${field.name}`, type: field.type });
      for (const arg of field.args) fieldTypes.push({ where: `${type.name}.${field.name}(${arg.name})`, type: arg.type });
    }
  }

  for (const entry of fieldTypes) {
    const base = baseTypeName(entry.type);
    if (!base || base === "Unknown") {
      findings.push({ severity: "error", where: entry.where, message: "字段缺少类型。" });
      continue;
    }
    if (!known.has(base)) {
      findings.push({ severity: "error", where: entry.where, message: `引用了未定义的类型 ${base}。` });
    }
  }

  const queryType = schema.rootQuery ?? (byName.has("Query") ? "Query" : null);
  if (!queryType) {
    findings.push({ severity: "error", where: "schema", message: "没有 Query 根类型，这个 schema 无法接收任何查询。" });
  } else {
    const query = byName.get(queryType);
    if (!query) findings.push({ severity: "error", where: "schema", message: `schema 指向的 Query 类型 ${queryType} 不存在。` });
    else if (query.kind !== "type") findings.push({ severity: "error", where: queryType, message: "Query 根类型必须是 object。" });
    else if (!query.fields.length) findings.push({ severity: "error", where: queryType, message: "Query 没有字段，什么也查不了。" });
  }
  if (schema.rootMutation) {
    const mutation = byName.get(schema.rootMutation);
    if (!mutation) findings.push({ severity: "error", where: "schema", message: `schema 指向的 Mutation 类型 ${schema.rootMutation} 不存在。` });
  }

  return findings;
}

/** Per-kind counts for the header line. */
export function summarizeSchema(schema: GqlSchema): { counts: { kind: string; count: number }[]; fields: number } {
  const byKind = new Map<string, number>();
  let fields = 0;
  for (const type of schema.types) {
    if (type.directive) continue;
    byKind.set(type.kind, (byKind.get(type.kind) ?? 0) + 1);
    fields += type.fields.length;
  }
  const order = ["type", "interface", "input", "enum", "union", "scalar"];
  const counts = order
    .filter((kind) => byKind.has(kind))
    .map((kind) => ({ kind, count: byKind.get(kind) ?? 0 }));
  return { counts, fields };
}
