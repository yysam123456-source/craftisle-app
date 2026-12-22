/**
 * JMESPath subset.
 *
 * Implemented exactly as described on the page: identifiers (dot and quoted),
 * `*` and `[*]` wildcards, `[n]` indices, `[]` flatten, `[?filter]` filters
 * with comparisons and `&&`/`||`/`!`, pipes `|`, multi-select lists `[a, b]`,
 * JSON literals in backticks, string literals in single quotes, and the
 * functions length, keys, type, contains, starts_with, ends_with, to_string.
 *
 * Not implemented: multi-select hashes `{a: b}`, expression references `&expr`,
 * sorting functions, and the remaining standard library. Those raise a readable
 * error rather than returning a guess.
 */

import type { Json } from "./json-pointer";
import { fail, ok, type ToolOutcome } from "./types";

type Token =
  | { type: "ident"; value: string }
  | { type: "quoted"; value: string }
  | { type: "string"; value: string }
  | { type: "literal"; value: Json }
  | { type: "number"; value: number }
  | { type: "punct"; value: string };

const PUNCT = [".", "*", "[", "]", "(", ")", ",", "|", "@", "?", "!", "&&", "||", "==", "!=", "<=", ">=", "<", ">"];

export type JmespathError = { message: string; position?: number };

function tokenize(source: string): ToolOutcome<Token[]> {
  const tokens: Token[] = [];
  let index = 0;
  while (index < source.length) {
    const char = source[index];
    if (/\s/.test(char)) {
      index += 1;
      continue;
    }
    if (char === "'") {
      let end = index + 1;
      let value = "";
      while (end < source.length) {
        if (source[end] === "\\" && end + 1 < source.length) {
          value += source[end + 1];
          end += 2;
          continue;
        }
        if (source[end] === "'") break;
        value += source[end];
        end += 1;
      }
      if (end >= source.length) return fail(`Unterminated string literal at position ${index + 1}.`);
      tokens.push({ type: "string", value });
      index = end + 1;
      continue;
    }
    if (char === "`") {
      const end = source.indexOf("`", index + 1);
      if (end < 0) return fail(`Unterminated JSON literal at position ${index + 1}.`);
      const raw = source.slice(index + 1, end).replace(/\\`/g, "`");
      try {
        tokens.push({ type: "literal", value: JSON.parse(raw) as Json });
      } catch {
        // Bare words inside backticks are strings in JMESPath.
        tokens.push({ type: "literal", value: raw });
      }
      index = end + 1;
      continue;
    }
    if (char === '"') {
      const end = source.indexOf('"', index + 1);
      if (end < 0) return fail(`Unterminated quoted identifier at position ${index + 1}.`);
      tokens.push({ type: "quoted", value: source.slice(index + 1, end) });
      index = end + 1;
      continue;
    }
    if (char === "{") return fail("Multi-select hashes ({a: b}) are not implemented in this tester.");
    if (/[0-9]/.test(char) || (char === "-" && /[0-9]/.test(source[index + 1] ?? ""))) {
      let end = index + 1;
      while (end < source.length && /[0-9.eE+-]/.test(source[end])) end += 1;
      const raw = source.slice(index, end);
      const value = Number(raw);
      if (!Number.isFinite(value)) return fail(`"${raw}" is not a number.`);
      tokens.push({ type: "number", value });
      index = end;
      continue;
    }
    const two = source.slice(index, index + 2);
    if (PUNCT.includes(two)) {
      tokens.push({ type: "punct", value: two });
      index += 2;
      continue;
    }
    if (char === "&") return fail("Expression references (&expr) are not implemented in this tester.");
    if (PUNCT.includes(char)) {
      tokens.push({ type: "punct", value: char });
      index += 1;
      continue;
    }
    if (/[A-Za-z_]/.test(char)) {
      let end = index + 1;
      while (end < source.length && /[A-Za-z0-9_]/.test(source[end])) end += 1;
      tokens.push({ type: "ident", value: source.slice(index, end) });
      index = end;
      continue;
    }
    return fail(`Unexpected character "${char}" at position ${index + 1}.`);
  }
  return ok(tokens);
}

type Expr =
  | { t: "current" }
  | { t: "field"; name: string }
  | { t: "literal"; value: Json }
  | { t: "index"; base: Expr; index: number }
  | { t: "wildcard"; base: Expr }
  | { t: "flatten"; base: Expr }
  | { t: "filter"; base: Expr; predicate: Expr }
  | { t: "multi"; items: Expr[] }
  | { t: "pipe"; left: Expr; right: Expr }
  | { t: "not"; value: Expr }
  | { t: "and"; left: Expr; right: Expr }
  | { t: "or"; left: Expr; right: Expr }
  | { t: "compare"; op: string; left: Expr; right: Expr }
  | { t: "call"; name: string; args: Expr[] };

class Parser {
  private pos = 0;
  constructor(private readonly tokens: Token[]) {}

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private take(): Token | undefined {
    const token = this.tokens[this.pos];
    this.pos += 1;
    return token;
  }

  private isPunct(value: string): boolean {
    const token = this.peek();
    return token?.type === "punct" && token.value === value;
  }

  private expect(value: string): void {
    const token = this.take();
    if (!token || token.type !== "punct" || token.value !== value) {
      throw new Error(`Expected "${value}" at token ${this.pos}.`);
    }
  }

  parse(): Expr {
    const expr = this.parsePipe();
    if (this.pos < this.tokens.length) throw new Error(`Unexpected token ${this.pos + 1}.`);
    return expr;
  }

  private parsePipe(): Expr {
    let left = this.parseOr();
    while (this.isPunct("|")) {
      this.take();
      const right = this.parseOr();
      left = { t: "pipe", left, right };
    }
    return left;
  }

  private parseOr(): Expr {
    let left = this.parseAnd();
    while (this.isPunct("||")) {
      this.take();
      const right = this.parseAnd();
      left = { t: "or", left, right };
    }
    return left;
  }

  private parseAnd(): Expr {
    let left = this.parseComparison();
    while (this.isPunct("&&")) {
      this.take();
      const right = this.parseComparison();
      left = { t: "and", left, right };
    }
    return left;
  }

  private parseComparison(): Expr {
    const left = this.parseUnary();
    const token = this.peek();
    if (token?.type === "punct" && ["==", "!=", "<", "<=", ">", ">="].includes(token.value)) {
      this.take();
      const right = this.parseUnary();
      return { t: "compare", op: token.value, left, right };
    }
    return left;
  }

  private parseUnary(): Expr {
    if (this.isPunct("!")) {
      this.take();
      return { t: "not", value: this.parseUnary() };
    }
    return this.parsePostfix();
  }

  private parsePostfix(): Expr {
    let base = this.parsePrimary();
    for (;;) {
      const token = this.peek();
      if (!token || token.type !== "punct") break;
      if (token.value === ".") {
        this.take();
        const next = this.peek();
        if (next && next.type === "punct" && next.value === "[") {
          // `foo.[a, b]` is valid JMESPath: the bracket applies to the value.
          continue;
        }
        this.take();
        if (!next) throw new Error("A dot must be followed by a name.");
        if (next.type === "punct" && next.value === "*") {
          base = { t: "wildcard", base };
          continue;
        }
        if (next.type === "ident") {
          if (this.isPunct("(")) {
            base = this.parseCall(next.value, base);
            continue;
          }
          base = this.attach(base, next.value);
          continue;
        }
        if (next.type === "quoted") {
          base = this.attach(base, next.value);
          continue;
        }
        throw new Error("Unexpected token after a dot.");
      }
      if (token.value === "[") {
        this.take();
        if (this.isPunct("*")) {
          this.take();
          this.expect("]");
          base = { t: "wildcard", base };
          continue;
        }
        if (this.isPunct("]")) {
          this.take();
          base = { t: "flatten", base };
          continue;
        }
        if (this.isPunct("?")) {
          this.take();
          const predicate = this.parsePipe();
          this.expect("]");
          base = { t: "filter", base, predicate };
          continue;
        }
        const first = this.parsePipe();
        if (this.isPunct(",")) {
          const items = [first];
          while (this.isPunct(",")) {
            this.take();
            items.push(this.parsePipe());
          }
          this.expect("]");
          base = { t: "multi", items: items.map((item) => ({ t: "pipe", left: base as Expr, right: item })) };
          continue;
        }
        this.expect("]");
        base = { t: "index", base, index: this.toIndex(first) };
        continue;
      }
      break;
    }
    return base;
  }

  /** Build `base.name` without a pipe node. */
  private attach(base: Expr, name: string): Expr {
    return { t: "pipe", left: base, right: { t: "field", name } };
  }

  private toIndex(expr: Expr): number {
    if (expr.t === "literal" && typeof expr.value === "number") return expr.value;
    if (expr.t === "literal" && typeof expr.value === "string") {
      const value = Number(expr.value);
      if (Number.isFinite(value)) return value;
    }
    throw new Error("An index must be a number.");
  }

  private parseCall(name: string, base: Expr | null): Expr {
    this.expect("(");
    const args: Expr[] = [];
    if (!this.isPunct(")")) {
      args.push(this.parsePipe());
      while (this.isPunct(",")) {
        this.take();
        args.push(this.parsePipe());
      }
    }
    this.expect(")");
    // `foo.length(@)` has no base; `.length(@)` applies to the piped value.
    if (!base) return { t: "call", name, args };
    return { t: "pipe", left: base, right: { t: "call", name, args: [{ t: "current" }, ...args] } };
  }

  private parsePrimary(): Expr {
    const peeked = this.peek();
    if (peeked && peeked.type === "punct" && peeked.value === "[") {
      // `[0]` or `[a, b]` at the start of an expression applies to the current value.
      return { t: "current" };
    }
    const token = this.take();
    if (!token) throw new Error("The expression ends too early.");
    if (token.type === "punct" && token.value === "@") return { t: "current" };
    if (token.type === "punct" && token.value === "*") return { t: "wildcard", base: { t: "current" } };
    if (token.type === "ident") {
      if (this.isPunct("(")) return this.parseCall(token.value, null);
      return { t: "field", name: token.value };
    }
    if (token.type === "quoted") return { t: "field", name: token.value };
    if (token.type === "string") return { t: "literal", value: token.value };
    if (token.type === "literal") return { t: "literal", value: token.value };
    if (token.type === "number") return { t: "literal", value: token.value };
    if (token.type === "punct" && token.value === "(") {
      const inner = this.parsePipe();
      this.expect(")");
      return inner;
    }
    throw new Error(`Unexpected token at position ${this.pos}.`);
  }
}

const isObject = (value: Json | undefined): value is { [key: string]: Json } =>
  !!value && typeof value === "object" && !Array.isArray(value);

const truthy = (value: Json | undefined): boolean => {
  if (value === null || value === undefined || value === false) return false;
  if (value === "" || (Array.isArray(value) && value.length === 0)) return false;
  if (isObject(value) && Object.keys(value).length === 0) return false;
  return true;
};

/** Apply `.name` to a value, projecting over arrays the way JMESPath does. */
function field(value: Json | undefined, name: string): Json {
  if (Array.isArray(value)) {
    const out: Json[] = [];
    for (const item of value) {
      const projected = field(item, name);
      if (Array.isArray(projected)) out.push(...projected);
      else if (projected !== null) out.push(projected);
    }
    return out;
  }
  if (isObject(value) && name in value) return value[name];
  return null;
}

function compare(op: string, left: Json, right: Json): boolean {
  const leftNumber = typeof left === "number" ? left : Number.NaN;
  const rightNumber = typeof right === "number" ? right : Number.NaN;
  switch (op) {
    case "==":
      return JSON.stringify(left) === JSON.stringify(right);
    case "!=":
      return JSON.stringify(left) !== JSON.stringify(right);
    case "<":
      return typeof left === "string" && typeof right === "string" ? left < right : leftNumber < rightNumber;
    case "<=":
      return typeof left === "string" && typeof right === "string" ? left <= right : leftNumber <= rightNumber;
    case ">":
      return typeof left === "string" && typeof right === "string" ? left > right : leftNumber > rightNumber;
    case ">=":
      return typeof left === "string" && typeof right === "string" ? left >= right : leftNumber >= rightNumber;
    default:
      return false;
  }
}

function callFunction(name: string, args: Json[]): Json {
  switch (name) {
    case "length": {
      const target = args[0];
      if (typeof target === "string") return [...target].length;
      if (Array.isArray(target)) return target.length;
      if (isObject(target)) return Object.keys(target).length;
      return null;
    }
    case "keys": {
      const target = args[0];
      return isObject(target) ? Object.keys(target) : null;
    }
    case "type": {
      const target = args[0];
      if (target === null) return "null";
      if (Array.isArray(target)) return "array";
      if (isObject(target)) return "object";
      if (typeof target === "number") return "number";
      if (typeof target === "boolean") return "boolean";
      return "string";
    }
    case "contains": {
      const [haystack, needle] = args;
      if (typeof haystack === "string" && typeof needle === "string") return haystack.includes(needle);
      if (Array.isArray(haystack)) return haystack.some((item) => JSON.stringify(item) === JSON.stringify(needle));
      return false;
    }
    case "starts_with":
      return typeof args[0] === "string" && typeof args[1] === "string" ? args[0].startsWith(args[1]) : false;
    case "ends_with":
      return typeof args[0] === "string" && typeof args[1] === "string" ? args[0].endsWith(args[1]) : false;
    case "to_string":
      return typeof args[0] === "string" ? args[0] : JSON.stringify(args[0]);
    default:
      throw new Error(`The function ${name}() is not implemented in this tester.`);
  }
}

function evaluate(expr: Expr, value: Json): Json {
  switch (expr.t) {
    case "current":
      return value;
    case "field":
      return field(value, expr.name);
    case "literal":
      return expr.value;
    case "index": {
      const base = evaluate(expr.base, value);
      if (Array.isArray(base)) {
        const index = expr.index < 0 ? base.length + expr.index : expr.index;
        return index >= 0 && index < base.length ? base[index] : null;
      }
      return null;
    }
    case "wildcard": {
      const base = evaluate(expr.base, value);
      if (Array.isArray(base)) return base;
      if (isObject(base)) return Object.values(base);
      return null;
    }
    case "flatten": {
      const base = evaluate(expr.base, value);
      if (!Array.isArray(base)) return null;
      const out: Json[] = [];
      for (const item of base) {
        if (Array.isArray(item)) out.push(...item);
        else out.push(item);
      }
      return out;
    }
    case "filter": {
      const base = evaluate(expr.base, value);
      if (!Array.isArray(base)) return null;
      return base.filter((item) => truthy(evaluate(expr.predicate, item)));
    }
    case "multi":
      return expr.items.map((item) => evaluate(item, value));
    case "pipe":
      return evaluate(expr.right, evaluate(expr.left, value));
    case "not":
      return !truthy(evaluate(expr.value, value));
    case "and":
      return truthy(evaluate(expr.left, value)) && truthy(evaluate(expr.right, value));
    case "or":
      return truthy(evaluate(expr.left, value)) || truthy(evaluate(expr.right, value));
    case "compare":
      return compare(expr.op, evaluate(expr.left, value), evaluate(expr.right, value));
    case "call":
      return callFunction(expr.name, expr.args.map((arg) => evaluate(arg, value)));
    default:
      return null;
  }
}

/** Run a JMESPath expression against a parsed JSON value. */
export function runJmespath(value: Json, expression: string): ToolOutcome<Json> {
  const source = expression.trim();
  if (!source) return fail("Type an expression, for example reservations[?state=='active'].name.");
  const tokens = tokenize(source);
  if (!tokens.ok) return tokens;
  try {
    const ast = new Parser(tokens.value).parse();
    return ok(evaluate(ast, value));
  } catch (error) {
    return fail(error instanceof Error ? error.message : "That expression could not be evaluated.");
  }
}

export const JMESPATH_NOTES = [
  "Paths: name, quoted names, a.b, [0], [-1], [*], [], @",
  "Filters: [?price > `10`], [?state=='active'], combined with && and || and !",
  "Pipes: reservations[?state=='active'].name | [0]",
  "Functions: length, keys, type, contains, starts_with, ends_with, to_string",
  "Not implemented: multi-select hashes, expression references and the rest of the standard library.",
] as const;
