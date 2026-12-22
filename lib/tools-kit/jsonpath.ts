/**
 * JSONPath evaluator (a documented subset, not the whole evolving spec).
 *
 * Supported: `$`, `.name`, `['name']`, `[0]`, `[-1]`, `[*]`, `.*`,
 * `[start:end:step]`, `[?filter]`, recursive `..name` / `..*` / `..[...]`,
 * and filters with `==`, `!=`, `<`, `<=`, `>`, `>=`, `=~`, `&&`, `||`, `!`,
 * `@.path`, string/number/true/false/null literals and parentheses.
 */

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export type Match = { path: string; value: Json };

export type PathResult = { ok: true; matches: Match[] } | { ok: false; error: string };

const STRING = `(?:'((?:[^'\\\\]|\\\\.)*)'|"((?:[^"\\\\]|\\\\.)*)")`;

const UNSUPPORTED = [
  "functions / scripts",
  "unions of paths (`[a,b]`)",
  "the `^(...)` parent operator",
];

export const JSONPATH_NOTES = [
  "Filters run against each candidate node with `@` as that node, so `$.items[?(@.price < 10)].name` works.",
  "Recursive descent (`..`) walks objects then arrays, emitting matches in document order.",
  "This is a subset of the JSONPath draft; `[a,b]` unions and script expressions are rejected with an error instead of approximated.",
  "Paths in the result table are RFC 9535 style, e.g. `$['items'][0]['name']`.",
];

type Segment =
  | { kind: "child"; name: string }
  | { kind: "wildcard" }
  | { kind: "index"; index: number }
  | { kind: "slice"; start: number | null; end: number | null; step: number | null }
  | { kind: "filter"; expr: Expr }
  | { kind: "descend"; next: Segment | null };

type Expr =
  | { kind: "const"; value: Json }
  | { kind: "path"; segments: Segment[] }
  | { kind: "not"; expr: Expr }
  | { kind: "and" | "or"; left: Expr; right: Expr }
  | { kind: "cmp"; op: "==" | "!=" | "<" | "<=" | ">" | ">="; left: Expr; right: Expr }
  | { kind: "regex"; left: Expr; pattern: string };

class PathSyntaxError extends Error {}

function parseStringLiteral(source: string, at: number): { value: string; next: number } {
  const quote = source[at];
  if (quote !== "'" && quote !== '"') throw new PathSyntaxError(`Expected a quoted string at position ${at}.`);
  let out = "";
  let i = at + 1;
  while (i < source.length) {
    const ch = source[i];
    if (ch === "\\") {
      const next = source[i + 1];
      if (next === undefined) throw new PathSyntaxError("Unterminated escape in string literal.");
      const table: Record<string, string> = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", "/": "/", "\\": "\\", "'": "'", '"': '"' };
      out += table[next] ?? next;
      i += 2;
      continue;
    }
    if (ch === quote) return { value: out, next: i + 1 };
    out += ch;
    i += 1;
  }
  throw new PathSyntaxError("Unterminated string literal.");
}

function parsePath(source: string): Segment[] {
  const text = source.trim();
  if (!text) throw new PathSyntaxError("Enter a path such as `$.items[*].name`.");
  if (text.startsWith("[") && !text.startsWith("[?")) {
    throw new PathSyntaxError("A path must start at `$` (or `@` inside a filter).");
  }
  let i = 0;
  const segments: Segment[] = [];
  if (text[i] === "$" || text[i] === "@") i += 1;
  else throw new PathSyntaxError("A path must start at `$` (or `@` inside a filter).");

  while (i < text.length) {
    const ch = text[i];
    if (ch === ".") {
      if (text[i + 1] === ".") {
        i += 2;
        if (i >= text.length) {
          segments.push({ kind: "descend", next: null });
          continue;
        }
        if (text[i] === "*") {
          i += 1;
          segments.push({ kind: "descend", next: { kind: "wildcard" } });
          continue;
        }
        if (text[i] === "[") {
          const bracket = parseBracket(text, i);
          i = bracket.next;
          segments.push({ kind: "descend", next: bracket.segment });
          continue;
        }
        const name = readName(text, i);
        i = name.next;
        segments.push({ kind: "descend", next: { kind: "child", name: name.value } });
        continue;
      }
      i += 1;
      if (text[i] === "*") {
        i += 1;
        segments.push({ kind: "wildcard" });
        continue;
      }
      if (text[i] === "[") continue;
      const name = readName(text, i);
      i = name.next;
      segments.push({ kind: "child", name: name.value });
      continue;
    }
    if (ch === "[") {
      const bracket = parseBracket(text, i);
      i = bracket.next;
      segments.push(bracket.segment);
      continue;
    }
    throw new PathSyntaxError(`Unexpected character "${ch}" at position ${i}.`);
  }
  return segments;
}

function readName(text: string, at: number): { value: string; next: number } {
  let i = at;
  while (i < text.length && /[^.\[\]]/.test(text[i])) i += 1;
  const value = text.slice(at, i).trim();
  if (!value) throw new PathSyntaxError(`Missing a member name at position ${at}.`);
  return { value, next: i };
}

function parseBracket(text: string, at: number): { segment: Segment; next: number } {
  let i = at + 1;
  while (text[i] === " ") i += 1;

  if (text[i] === "*") {
    i += 1;
    skipSpaces(text, () => i, (v) => (i = v));
    if (text[i] !== "]") throw new PathSyntaxError("Expected `]` after `*`.");
    return { segment: { kind: "wildcard" }, next: i + 1 };
  }

  if (text[i] === "?") {
    i += 1;
    while (text[i] === " ") i += 1;
    const start = i;
    let depth = 0;
    while (i < text.length) {
      const ch = text[i];
      if (ch === "'" || ch === '"') {
        i = parseStringLiteral(text, i).next;
        continue;
      }
      if (ch === "(" || ch === "[") depth += 1;
      if (ch === ")") depth -= 1;
      if (ch === "]" && depth === 0) break;
      i += 1;
    }
    if (i >= text.length) throw new PathSyntaxError("Unclosed filter expression.");
    const expr = parseFilter(text.slice(start, i));
    return { segment: { kind: "filter", expr }, next: i + 1 };
  }

  if (text[i] === "'" || text[i] === '"') {
    const single = parseStringLiteral(text, i);
    i = single.next;
    while (text[i] === " ") i += 1;
    if (text[i] === ",") throw new PathSyntaxError("Path unions of member names are not supported.");
    if (text[i] !== "]") throw new PathSyntaxError("Expected `]` after a quoted member name.");
    return { segment: { kind: "child", name: single.value }, next: i + 1 };
  }

  const end = text.indexOf("]", i);
  if (end < 0) throw new PathSyntaxError("Unclosed `[` in path.");
  const body = text.slice(i, end).trim();
  if (body.includes(",")) throw new PathSyntaxError("Path unions are not supported.");

  const sliceParts = body.split(":");
  if (sliceParts.length > 1) {
    if (sliceParts.length > 3) throw new PathSyntaxError(`Bad slice "[${body}]".`);
    const parseBound = (part: string) => {
      const trimmed = part.trim();
      if (trimmed === "") return null;
      if (!/^-?\d+$/.test(trimmed)) throw new PathSyntaxError(`Slice bounds must be integers, got "${trimmed}".`);
      return Number(trimmed);
    };
    const step = sliceParts.length === 3 ? parseBound(sliceParts[2]) : null;
    if (step === 0) throw new PathSyntaxError("A slice step of 0 never advances.");
    return {
      segment: { kind: "slice", start: parseBound(sliceParts[0]), end: parseBound(sliceParts[1]), step },
      next: end + 1,
    };
  }

  if (!/^-?\d+$/.test(body)) {
    throw new PathSyntaxError(`"[${body}]" is not an index, slice, wildcard or filter.`);
  }
  return { segment: { kind: "index", index: Number(body) }, next: end + 1 };
}

function skipSpaces(text: string, get: () => number, set: (v: number) => void) {
  let i = get();
  while (text[i] === " ") i += 1;
  set(i);
}

// ── filter expressions ──────────────────────────────────────────────────────

function parseFilter(source: string): Expr {
  let i = 0;

  const peek = () => source[i];
  const eat = (token: string) => {
    if (source.startsWith(token, i)) {
      i += token.length;
      return true;
    }
    return false;
  };
  const skipWs = () => {
    while (i < source.length && /\s/.test(source[i])) i += 1;
  };

  const parsePrimary = (): Expr => {
    skipWs();
    if (eat("(")) {
      const inner = parseOr();
      skipWs();
      if (!eat(")")) throw new PathSyntaxError("Missing `)` in filter.");
      return inner;
    }
    if (eat("!")) {
      if (eat("=")) throw new PathSyntaxError("Use `!=`, not `! =`.");
      return { kind: "not", expr: parsePrimary() };
    }
    const ch = peek();
    if (ch === "@" || ch === "$") {
      const start = i;
      i += 1;
      while (i < source.length) {
        const c = source[i];
        if (c === "'" || c === '"') {
          i = parseStringLiteral(source, i).next;
          continue;
        }
        if (c === "[" ) {
          let depth = 0;
          while (i < source.length) {
            if (source[i] === "'" || source[i] === '"') {
              i = parseStringLiteral(source, i).next;
              continue;
            }
            if (source[i] === "[") depth += 1;
            if (source[i] === "]") {
              depth -= 1;
              if (depth === 0) {
                i += 1;
                break;
              }
            }
            i += 1;
          }
          continue;
        }
        if (/[.A-Za-z0-9_\-*]/.test(c)) {
          i += 1;
          continue;
        }
        break;
      }
      const raw = source.slice(start, i);
      return { kind: "path", segments: parsePath(raw) };
    }
    if (ch === "'" || ch === '"') {
      const literal = parseStringLiteral(source, i);
      i = literal.next;
      return { kind: "const", value: literal.value };
    }
    const numberMatch = /^-?\d+(\.\d+)?([eE][+-]?\d+)?/.exec(source.slice(i));
    if (numberMatch) {
      i += numberMatch[0].length;
      return { kind: "const", value: Number(numberMatch[0]) };
    }
    for (const [word, value] of [["true", true], ["false", false], ["null", null]] as const) {
      if (source.startsWith(word, i)) {
        i += word.length;
        return { kind: "const", value: value as Json };
      }
    }
    throw new PathSyntaxError(`Cannot read the filter at position ${i}: "${source.slice(i)}".`);
  };

  const parseComparison = (): Expr => {
    const left = parsePrimary();
    skipWs();
    for (const op of ["==", "!=", "<=", ">=", "<", ">", "=~"] as const) {
      if (eat(op)) {
        skipWs();
        if (op === "=~") {
          const pattern = parsePrimary();
          if (pattern.kind !== "const" || typeof pattern.value !== "string") {
            throw new PathSyntaxError("`=~` needs a quoted regular expression on the right.");
          }
          try {
            new RegExp(pattern.value);
          } catch {
            throw new PathSyntaxError(`Invalid regular expression "${pattern.value}".`);
          }
          return { kind: "regex", left, pattern: pattern.value };
        }
        const right = parsePrimary();
        return { kind: "cmp", op, left, right };
      }
    }
    return left;
  };

  const parseAnd = (): Expr => {
    let left = parseComparison();
    for (;;) {
      skipWs();
      if (!eat("&&")) return left;
      left = { kind: "and", left, right: parseComparison() };
    }
  };

  const parseOr = (): Expr => {
    let left = parseAnd();
    for (;;) {
      skipWs();
      if (!eat("||")) return left;
      left = { kind: "or", left, right: parseAnd() };
    }
  };

  const expr = parseOr();
  skipWs();
  if (i < source.length) throw new PathSyntaxError(`Unexpected text in filter: "${source.slice(i)}".`);
  return expr;
}

// ── evaluation ─────────────────────────────────────────────────────────────

function childNodes(value: Json): [string, Json][] {
  if (Array.isArray(value)) return value.map((item, index) => [String(index), item]);
  if (value !== null && typeof value === "object") return Object.entries(value as { [key: string]: Json });
  return [];
}

function descend(value: Json, out: Match[], path: string, depth: number) {
  if (depth > 64) return;
  out.push({ path, value });
  for (const [key, child] of childNodes(value)) {
    descend(child, out, Array.isArray(value) ? `${path}[${key}]` : `${path}['${key.replace(/'/g, "\\'")}']`, depth + 1);
  }
}

function applySegment(nodes: Match[], segment: Segment): Match[] {
  const out: Match[] = [];
  for (const node of nodes) {
    switch (segment.kind) {
      case "child": {
        for (const [key, child] of childNodes(node.value)) {
          if (key === segment.name) {
            out.push({
              path: Array.isArray(node.value) ? `${node.path}[${key}]` : `${node.path}['${segment.name}']`,
              value: child,
            });
          }
        }
        break;
      }
      case "wildcard": {
        for (const [key, child] of childNodes(node.value)) {
          out.push({
            path: Array.isArray(node.value) ? `${node.path}[${key}]` : `${node.path}['${key}']`,
            value: child,
          });
        }
        break;
      }
      case "index": {
        if (!Array.isArray(node.value)) break;
        const index = segment.index < 0 ? node.value.length + segment.index : segment.index;
        if (index >= 0 && index < node.value.length) {
          out.push({ path: `${node.path}[${index}]`, value: node.value[index] });
        }
        break;
      }
      case "slice": {
        if (!Array.isArray(node.value)) break;
        const length = node.value.length;
        const step = segment.step ?? 1;
        if (step === 0) break;
        const normalize = (bound: number | null, fallback: number) => {
          if (bound === null) return fallback;
          return bound < 0 ? Math.max(length + bound, step > 0 ? 0 : -1) : Math.min(bound, step > 0 ? length : length - 1);
        };
        if (step > 0) {
          const start = normalize(segment.start, 0);
          const end = normalize(segment.end, length);
          for (let index = start; index < end; index += step) {
            out.push({ path: `${node.path}[${index}]`, value: node.value[index] });
          }
        } else {
          const start = segment.start === null ? length - 1 : normalize(segment.start, length - 1);
          const end = segment.end === null ? -1 : normalize(segment.end, -1);
          for (let index = start; index > end; index += step) {
            if (index >= 0 && index < length) out.push({ path: `${node.path}[${index}]`, value: node.value[index] });
          }
        }
        break;
      }
      case "filter": {
        for (const [key, child] of childNodes(node.value)) {
          if (testExpr(segment.expr, child)) {
            out.push({
              path: Array.isArray(node.value) ? `${node.path}[${key}]` : `${node.path}['${key}']`,
              value: child,
            });
          }
        }
        break;
      }
      case "descend": {
        const collected: Match[] = [];
        descend(node.value, collected, node.path, 0);
        if (segment.next === null) out.push(...collected);
        else out.push(...applySegment(collected, segment.next));
        break;
      }
    }
  }
  return out;
}

function valueOf(expr: Expr, current: Json): Json | undefined {
  if (expr.kind === "const") return expr.value;
  if (expr.kind === "path") {
    let nodes: Match[] = [{ path: "$", value: current }];
    for (const segment of expr.segments) nodes = applySegment(nodes, segment);
    if (nodes.length === 0) return undefined;
    return nodes[0].value;
  }
  if (expr.kind === "not") {
    const inner = valueOf(expr.expr, current);
    return !truthy(inner);
  }
  if (expr.kind === "and") return truthy(valueOf(expr.left, current)) && truthy(valueOf(expr.right, current));
  if (expr.kind === "or") return truthy(valueOf(expr.left, current)) || truthy(valueOf(expr.right, current));
  if (expr.kind === "cmp") {
    const left = valueOf(expr.left, current);
    const right = valueOf(expr.right, current);
    return compare(expr.op, left, right);
  }
  if (expr.kind === "regex") {
    const left = valueOf(expr.left, current);
    if (typeof left !== "string") return false;
    return new RegExp(expr.pattern).test(left);
  }
  return undefined;
}

function truthy(value: Json | undefined): boolean {
  if (value === undefined || value === null || value === false) return false;
  if (value === "") return false;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

function compare(op: "==" | "!=" | "<" | "<=" | ">" | ">=", left: Json | undefined, right: Json | undefined): boolean {
  if (op === "==") return deepEqual(left, right);
  if (op === "!=") return !deepEqual(left, right);
  if (left === undefined || right === undefined) {
    // A missing path compares as smaller than any present value.
    if (op === "<") return left === undefined && right !== undefined;
    if (op === ">") return left !== undefined && right === undefined;
    return false;
  }
  if (typeof left === "number" && typeof right === "number") {
    if (op === "<") return left < right;
    if (op === "<=") return left <= right;
    if (op === ">") return left > right;
    return left >= right;
  }
  if (typeof left === "string" && typeof right === "string") {
    if (op === "<") return left < right;
    if (op === "<=") return left <= right;
    if (op === ">") return left > right;
    return left >= right;
  }
  return false;
}

function deepEqual(a: Json | undefined, b: Json | undefined): boolean {
  if (a === b) return true;
  if (a === undefined || b === undefined) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => deepEqual(item, b[index]));
  }
  if (a !== null && b !== null && typeof a === "object" && typeof b === "object") {
    const aKeys = Object.keys(a as object);
    const bKeys = Object.keys(b as object);
    if (aKeys.length !== bKeys.length) return false;
    return aKeys.every((key) =>
      deepEqual((a as { [key: string]: Json })[key], (b as { [key: string]: Json })[key])
    );
  }
  return false;
}

function testExpr(expr: Expr, current: Json): boolean {
  if (expr.kind === "cmp" || expr.kind === "regex") return truthy(valueOf(expr, current));
  if (expr.kind === "path") {
    // A bare path in a filter is an existence test; `@.a[?(@.b)]` style nesting works too.
    let nodes: Match[] = [{ path: "$", value: current }];
    for (const segment of expr.segments) nodes = applySegment(nodes, segment);
    return nodes.length > 0 && truthy(nodes[0].value);
  }
  return truthy(valueOf(expr, current));
}

export function queryJsonPath(document: Json, path: string): PathResult {
  try {
    const segments = parsePath(path);
    let nodes: Match[] = [{ path: "$", value: document }];
    for (const segment of segments) nodes = applySegment(nodes, segment);
    const seen = new Set<string>();
    const unique = nodes.filter((node) => {
      if (seen.has(node.path)) return false;
      seen.add(node.path);
      return true;
    });
    return { ok: true, matches: unique };
  } catch (error) {
    if (error instanceof PathSyntaxError) return { ok: false, error: error.message };
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

export { UNSUPPORTED as JSONPATH_UNSUPPORTED };
