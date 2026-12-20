/**
 * A JSON Schema subset validator (draft-07 style keywords) that reports the
 * exact path of every problem.
 *
 * Why not ajv: ajv + ajv-formats is 120 KB+ and its error objects need a
 * mapping layer to become the "`$.items[3].price`: expected number, got
 * string" sentence this tool is for. The subset below covers the keywords
 * people actually write and is annotated in the page FAQ so nobody is
 * surprised by what it does not do.
 *
 * Supported keywords:
 *   type (string or array), enum, const,
 *   required, properties, additionalProperties, items (schema or tuple),
 *   pattern, minLength, maxLength,
 *   minimum, maximum, exclusiveMinimum, exclusiveMaximum, multipleOf,
 *   minItems, maxItems, uniqueItems,
 *   allOf, anyOf, oneOf, not,
 *   $ref into the local document (#/definitions/... and #/$defs/...).
 *
 * Deliberately NOT supported: `format` semantics (email/date/uri checks),
 * remote `$ref`, `if`/`then`/`else`, `dependencies`/`dependentSchemas`.
 */

import type { ToolIssue } from "./types";

export interface ValidationResult {
  valid: boolean;
  issues: ToolIssue[];
  /** Number of leaf values that were checked (useful as a progress signal). */
  checked: number;
}

function typeOf(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  return typeof value;
}

function describe(value: unknown): string {
  const kind = typeOf(value);
  if (kind === "string") return `string (${JSON.stringify(String(value).slice(0, 20))})`;
  if (kind === "number" || kind === "integer") return `number (${String(value)})`;
  if (kind === "boolean") return `boolean (${String(value)})`;
  if (kind === "null") return "null";
  if (kind === "array") return `array with ${(value as unknown[]).length} item(s)`;
  return "object";
}

/** Append a key or index to a JSON path (`$`, `$.items[3]`, `$.a.b`). */
function joinPath(base: string, key: string | number): string {
  if (typeof key === "number") return `${base}[${key}]`;
  if (/^[A-Za-z_$][\w$]*$/.test(key)) return `${base}.${key}`;
  return `${base}[${JSON.stringify(key)}]`;
}

/** Resolve a local `$ref` (`#/definitions/name`, `#/$defs/name`). */
function resolveRef(root: unknown, ref: string): unknown {
  if (!ref.startsWith("#")) return undefined;
  const path = ref
    .replace(/^#\/?/, "")
    .split("/")
    .filter(Boolean)
    .map((segment) => segment.replace(/~1/g, "/").replace(/~0/g, "~"));
  let cursor: unknown = root;
  for (const segment of path) {
    if (cursor === null || typeof cursor !== "object") return undefined;
    cursor = (cursor as Record<string, unknown>)[segment];
    if (cursor === undefined) return undefined;
  }
  return cursor;
}

interface WalkState {
  root: unknown;
  issues: ToolIssue[];
  /** Shared counter object so spread copies still tally into the same total. */
  counter: { value: number };
  /** Guards against recursive `$ref` loops. */
  depth: number;
}

const MAX_DEPTH = 64;

function matchesType(value: unknown, expected: string): boolean {
  const actual = typeOf(value);
  if (expected === "number") return actual === "number" || actual === "integer";
  if (expected === "integer") return actual === "integer" || (actual === "number" && Number.isInteger(value as number));
  return actual === expected;
}

function validateNode(value: unknown, schema: unknown, path: string, state: WalkState): void {
  if (state.depth > MAX_DEPTH) {
    state.issues.push({ message: "Schema nesting is too deep (possible $ref loop).", path });
    return;
  }
  state.counter.value += 1;

  if (schema === true || schema === undefined) return;
  if (schema === false) {
    state.issues.push({ message: "No value is allowed here (schema is false).", path });
    return;
  }
  if (schema === null || typeof schema !== "object") {
    state.issues.push({ message: "Schema node is not an object.", path });
    return;
  }

  const node = schema as Record<string, unknown>;

  // --- $ref ---------------------------------------------------------------
  if (typeof node.$ref === "string") {
    const target = resolveRef(state.root, node.$ref);
    if (target === undefined) {
      state.issues.push({ message: `Unresolved $ref "${node.$ref}" (only local #/definitions and #/$defs are supported).`, path });
      return;
    }
    validateNode(value, target, path, { ...state, depth: state.depth + 1 });
    return;
  }

  // --- type ---------------------------------------------------------------
  if (node.type !== undefined) {
    const expected = Array.isArray(node.type) ? (node.type as string[]) : [String(node.type)];
    if (!expected.some((type) => matchesType(value, type))) {
      state.issues.push({
        message: `expected ${expected.join(" or ")}, got ${describe(value)}`,
        path,
      });
      return; // further keywords would only produce noise
    }
  }

  // --- enum / const -------------------------------------------------------
  if (Array.isArray(node.enum)) {
    const allowed = node.enum as unknown[];
    const hit = allowed.some((candidate) => JSON.stringify(candidate) === JSON.stringify(value));
    if (!hit) {
      state.issues.push({
        message: `must be one of ${allowed.map((v) => JSON.stringify(v)).join(", ")}, got ${JSON.stringify(value)}`,
        path,
      });
    }
  }
  if ("const" in node) {
    if (JSON.stringify(node.const) !== JSON.stringify(value)) {
      state.issues.push({
        message: `must equal ${JSON.stringify(node.const)}, got ${JSON.stringify(value)}`,
        path,
      });
    }
  }

  // --- string keywords ----------------------------------------------------
  if (typeof value === "string") {
    if (typeof node.minLength === "number" && value.length < node.minLength) {
      state.issues.push({
        message: `string is ${value.length} character(s) long, minimum is ${node.minLength}`,
        path,
      });
    }
    if (typeof node.maxLength === "number" && value.length > node.maxLength) {
      state.issues.push({
        message: `string is ${value.length} character(s) long, maximum is ${node.maxLength}`,
        path,
      });
    }
    if (typeof node.pattern === "string") {
      try {
        const pattern = new RegExp(node.pattern);
        if (!pattern.test(value)) {
          state.issues.push({ message: `does not match pattern /${node.pattern}/`, path });
        }
      } catch {
        state.issues.push({ message: `schema pattern /${node.pattern}/ is not a valid regular expression`, path });
      }
    }
  }

  // --- number keywords ----------------------------------------------------
  if (typeof value === "number") {
    if (typeof node.minimum === "number" && value < node.minimum) {
      state.issues.push({ message: `${value} is below the minimum of ${node.minimum}`, path });
    }
    if (typeof node.maximum === "number" && value > node.maximum) {
      state.issues.push({ message: `${value} is above the maximum of ${node.maximum}`, path });
    }
    if (typeof node.exclusiveMinimum === "number" && value <= node.exclusiveMinimum) {
      state.issues.push({ message: `${value} must be greater than ${node.exclusiveMinimum}`, path });
    }
    if (typeof node.exclusiveMaximum === "number" && value >= node.exclusiveMaximum) {
      state.issues.push({ message: `${value} must be less than ${node.exclusiveMaximum}`, path });
    }
    if (typeof node.multipleOf === "number" && node.multipleOf !== 0) {
      const ratio = value / node.multipleOf;
      if (Math.abs(ratio - Math.round(ratio)) > 1e-9) {
        state.issues.push({ message: `${value} is not a multiple of ${node.multipleOf}`, path });
      }
    }
  }

  // --- array keywords -----------------------------------------------------
  if (Array.isArray(value)) {
    if (typeof node.minItems === "number" && value.length < node.minItems) {
      state.issues.push({
        message: `array has ${value.length} item(s), minimum is ${node.minItems}`,
        path,
      });
    }
    if (typeof node.maxItems === "number" && value.length > node.maxItems) {
      state.issues.push({
        message: `array has ${value.length} item(s), maximum is ${node.maxItems}`,
        path,
      });
    }
    if (node.uniqueItems === true) {
      const seen = new Set<string>();
      value.forEach((item, index) => {
        const key = JSON.stringify(item);
        if (seen.has(key)) {
          state.issues.push({ message: `duplicate item (same as an earlier entry): ${key}`, path: joinPath(path, index) });
        }
        seen.add(key);
      });
    }
    if (Array.isArray(node.items)) {
      const tuple = node.items as unknown[];
      value.forEach((item, index) => {
        const itemSchema = tuple[index];
        if (itemSchema !== undefined) {
          validateNode(item, itemSchema, joinPath(path, index), { ...state, depth: state.depth + 1 });
        } else if (node.additionalItems === false) {
          state.issues.push({ message: "additional array items are not allowed", path: joinPath(path, index) });
        }
      });
    } else if (node.items !== undefined) {
      value.forEach((item, index) => {
        validateNode(item, node.items, joinPath(path, index), { ...state, depth: state.depth + 1 });
      });
    }
  }

  // --- object keywords ----------------------------------------------------
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    const properties = (node.properties ?? {}) as Record<string, unknown>;

    if (Array.isArray(node.required)) {
      for (const key of node.required as string[]) {
        if (!(key in record)) {
          state.issues.push({ message: "required property is missing", path: joinPath(path, key) });
        }
      }
    }

    for (const [key, childValue] of Object.entries(record)) {
      if (key in properties) {
        validateNode(childValue, properties[key], joinPath(path, key), { ...state, depth: state.depth + 1 });
        continue;
      }
      if (node.additionalProperties === false) {
        state.issues.push({ message: "property is not allowed (additionalProperties is false)", path: joinPath(path, key) });
      } else if (node.additionalProperties && typeof node.additionalProperties === "object") {
        validateNode(childValue, node.additionalProperties, joinPath(path, key), { ...state, depth: state.depth + 1 });
      }
    }
  }

  // --- combinators --------------------------------------------------------
  if (Array.isArray(node.allOf)) {
    for (const sub of node.allOf as unknown[]) {
      validateNode(value, sub, path, { ...state, depth: state.depth + 1 });
    }
  }
  if (Array.isArray(node.anyOf)) {
    const subs = node.anyOf as unknown[];
    const matched = subs.some((sub) => collectIssues(value, sub, path, state.root).length === 0);
    if (!matched) {
      state.issues.push({
        message: `does not match any of the ${subs.length} anyOf schemas`,
        path,
      });
    }
  }
  if (Array.isArray(node.oneOf)) {
    const subs = node.oneOf as unknown[];
    const hits = subs.filter((sub) => collectIssues(value, sub, path, state.root).length === 0).length;
    if (hits !== 1) {
      state.issues.push({
        message: `must match exactly one of the ${subs.length} oneOf schemas but matched ${hits}`,
        path,
      });
    }
  }
  if (node.not !== undefined) {
    const inner = collectIssues(value, node.not, path, state.root);
    if (inner.length === 0) {
      state.issues.push({ message: "value matches a schema it must not match (not)", path });
    }
  }
}

/** Run a sub-schema and return its issues without touching the main list. */
function collectIssues(value: unknown, schema: unknown, path: string, root: unknown): ToolIssue[] {
  const sub: WalkState = { root, issues: [], counter: { value: 0 }, depth: 0 };
  validateNode(value, schema, path, sub);
  return sub.issues;
}

/** Validate `value` against `schema`. Never throws. */
export function validateJsonSchema(value: unknown, schema: unknown): ValidationResult {
  const state: WalkState = { root: schema, issues: [], counter: { value: 0 }, depth: 0 };
  validateNode(value, schema, "$", state);
  return { valid: state.issues.length === 0, issues: state.issues, checked: state.counter.value };
}

/** Parse JSON with a readable, position-aware failure message. */
export function parseJsonInput(
  text: string,
  label: string
): { ok: true; value: unknown } | { ok: false; message: string } {
  const trimmed = (text || "").trim();
  if (!trimmed) return { ok: false, message: `Paste the ${label} JSON first.` };
  try {
    return { ok: true, value: JSON.parse(trimmed) };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return { ok: false, message: `The ${label} is not valid JSON — ${detail}` };
  }
}

/** Human-readable one-liner for an issue list ("$.a.b: expected number, got string"). */
export function issuesToText(issues: ToolIssue[]): string {
  return issues.map((issue) => `${issue.path ?? "$"}: ${issue.message}`).join("\n");
}
