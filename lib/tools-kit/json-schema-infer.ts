/**
 * Infers a draft-07 JSON Schema from one or more JSON samples, then builds
 * an example value from a schema. Both are structural: nothing is invented
 * beyond types, `required`, `enum` for a small repeated scalar set and a few
 * obvious `format` hints (email, date-time, date, uuid, ipv4, uri, hostname).
 */

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
export type Schema = {
  type?: string | string[];
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  enum?: Json[];
  format?: string;
  const?: Json;
  default?: Json;
  examples?: Json[];
  minimum?: number;
  allOf?: Schema[];
  anyOf?: Schema[];
  oneOf?: Schema[];
  not?: Schema;
  $ref?: string;
  definitions?: Record<string, Schema>;
  [key: string]: unknown;
};

export const JSON_SCHEMA_NOTES = [
  "Pass a JSON array of samples to let the generator compute `required` as the keys present in every object.",
  "`enum` is only emitted for 2 to 8 distinct string or boolean values across samples, so numeric ids stay plain numbers.",
  "`format` is set only when every sampled value matches a recognizable shape: email, date-time, date, uuid, ipv4, uri, hostname.",
  "The output is draft-07; `additionalProperties` is left open on purpose because samples rarely prove closure.",
];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATETIME = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/;
const IPV4 = /^(\d{1,3}\.){3}\d{1,3}$/;
const URI = /^[a-z][a-z0-9+.-]*:\/\/[^\s]+$/i;
const HOSTNAME = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i;

function typeOf(value: Json): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  return typeof value;
}

function detectFormat(values: string[]): string | undefined {
  if (values.length === 0) return undefined;
  const checks: [string, RegExp][] = [
    ["email", EMAIL],
    ["date-time", DATETIME],
    ["date", DATE],
    ["uuid", UUID],
    ["ipv4", IPV4],
    ["uri", URI],
    ["hostname", HOSTNAME],
  ];
  for (const [format, pattern] of checks) {
    if (values.every((value) => pattern.test(value))) return format;
  }
  return undefined;
}

function mergeSchemas(schemas: Schema[]): Schema {
  const types = new Set<string>();
  for (const schema of schemas) {
    if (Array.isArray(schema.type)) schema.type.forEach((type) => types.add(type));
    else if (schema.type) types.add(schema.type);
  }
  const merged: Schema = {};
  if (types.has("number") && types.has("integer")) types.delete("integer");
  if (types.size > 1 && types.has("integer")) {
    types.delete("integer");
    types.add("number");
  }
  if (types.size === 1) merged.type = Array.from(types)[0];
  else if (types.size > 1) {
    const ordered = Array.from(types).filter((type) => type !== "null").sort();
    if (types.has("null")) ordered.push("null");
    merged.type = ordered;
  }

  const typeList = Array.isArray(merged.type) ? merged.type : merged.type ? [merged.type] : [];

  if (typeList.includes("object") || schemas.some((schema) => schema.properties)) {
    const properties: Record<string, Schema> = {};
    const allKeys = new Set<string>();
    for (const schema of schemas) for (const key of Object.keys(schema.properties ?? {})) allKeys.add(key);
    for (const key of allKeys) {
      const perSample = schemas.map((schema) => schema.properties?.[key] ?? { type: "null" });
      properties[key] = mergeSchemas(perSample);
    }
    if (Object.keys(properties).length > 0) merged.properties = properties;
    const requiredSets = schemas.map((schema) => new Set(schema.required ?? []));
    const required = Array.from(requiredSets[0] ?? []).filter((key) => requiredSets.every((set) => set.has(key)));
    if (required.length > 0) merged.required = required.sort();
  }

  if (typeList.includes("array")) {
    const itemSchemas = schemas
      .map((schema) => schema.items)
      .filter((schema): schema is Schema => Boolean(schema) && Object.keys(schema as Schema).length > 0);
    merged.items = itemSchemas.length > 0 ? mergeSchemas(itemSchemas) : {};
  }

  if (schemas.length > 0 && schemas.every((schema) => Array.isArray(schema.enum))) {
    const values: Json[] = [];
    for (const schema of schemas) {
      for (const value of schema.enum as Json[]) {
        if (!values.some((seen) => JSON.stringify(seen) === JSON.stringify(value))) values.push(value);
      }
    }
    if (values.length <= 8) merged.enum = values;
  }

  const samples = schemas
    .map((schema) => (schema as { __sample?: Json }).__sample)
    .filter((value) => value !== undefined);
  if (samples.length === schemas.length && samples.length >= 2) {
    const allStrings = samples.every((value) => typeof value === "string");
    const allBooleans = samples.every((value) => typeof value === "boolean");
    if (allStrings || allBooleans) {
      const distinct: Json[] = [];
      for (const value of samples) {
        if (!distinct.some((seen) => JSON.stringify(seen) === JSON.stringify(value))) distinct.push(value);
      }
      if (distinct.length >= 2 && distinct.length <= 8) merged.enum = distinct;
    }
  }

  const formats = schemas.map((schema) => schema.format);
  if (formats.length > 0 && formats.every((format) => typeof format === "string" && format === formats[0])) {
    merged.format = formats[0] as string;
  }

  return merged;
}

function inferOne(value: Json): Schema {
  const type = typeOf(value);
  if (type === "object") {
    const entries = Object.entries(value as { [key: string]: Json });
    const schema: Schema = { type: "object" };
    if (entries.length > 0) {
      schema.properties = Object.fromEntries(entries.map(([key, child]) => [key, inferOne(child)]));
      schema.required = entries.map(([key]) => key).sort();
    }
    return schema;
  }
  if (type === "array") {
    const items = value as Json[];
    return { type: "array", items: items.length > 0 ? mergeSchemas(items.map(inferOne)) : {} };
  }
  if (type === "string") {
    const format = detectFormat([value as string]);
    return format ? { type: "string", format, __sample: value } : { type: "string", __sample: value };
  }
  return { type, __sample: value };
}

export function inferSchema(samples: Json | Json[]): Schema {
  const list = Array.isArray(samples) ? samples : [samples];
  if (list.length === 0) return { $schema: "http://json-schema.org/draft-07/schema#" };
  const schema = mergeSchemas(list.map(inferOne));
  return { $schema: "http://json-schema.org/draft-07/schema#", ...schema };
}

// ── example generation ─────────────────────────────────────────────────────

const FORMAT_EXAMPLES: Record<string, string> = {
  email: "user@example.com",
  "date-time": "2026-12-22T09:30:00Z",
  date: "2026-12-22",
  uuid: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  ipv4: "192.0.2.10",
  uri: "https://example.com/path",
  hostname: "example.com",
};

function resolveRef(root: Schema, ref: string): Schema {
  if (!ref.startsWith("#/")) throw new Error(`Only local $ref values are supported, got "${ref}".`);
  let node: unknown = root;
  for (const token of ref.slice(2).split("/")) {
    const key = token.replace(/~1/g, "/").replace(/~0/g, "~");
    node = (node as Record<string, unknown> | undefined)?.[key];
    if (node === undefined) throw new Error(`$ref "${ref}" does not resolve inside this schema.`);
  }
  return node as Schema;
}

function mergeAllOf(root: Schema, schemas: Schema[]): Schema {
  const merged: Schema = {};
  for (const part of schemas) {
    const resolved = part.$ref ? resolveRef(root, part.$ref) : part;
    const next = resolved.allOf ? mergeAllOf(root, resolved.allOf) : resolved;
    merged.type = merged.type ?? next.type;
    if (next.properties) merged.properties = { ...(merged.properties ?? {}), ...next.properties };
    if (next.required) merged.required = Array.from(new Set([...(merged.required ?? []), ...next.required]));
    if (next.items) merged.items = next.items;
    if (next.enum) merged.enum = next.enum;
    if (next.format) merged.format = next.format;
  }
  return merged;
}

function exampleFor(root: Schema, schema: Schema, depth: number): Json {
  if (depth > 32) throw new Error("The schema nests too deeply or contains a $ref cycle.");
  const node = schema.$ref ? resolveRef(root, schema.$ref) : schema;
  const merged = node.allOf ? mergeAllOf(root, node.allOf) : node;
  if ("const" in merged) return merged.const as Json;
  if ("default" in merged) return merged.default as Json;
  if (Array.isArray(merged.examples) && merged.examples.length > 0) return merged.examples[0];
  if (Array.isArray(merged.enum) && merged.enum.length > 0) return merged.enum[0];
  const pick = merged.oneOf?.[0] ?? merged.anyOf?.[0];
  if (pick) return exampleFor(root, pick, depth + 1);

  const type = Array.isArray(merged.type)
    ? merged.type.find((candidate) => candidate !== "null") ?? merged.type[0]
    : merged.type;

  switch (type) {
    case "object": {
      const out: { [key: string]: Json } = {};
      const properties = merged.properties ?? {};
      const required = new Set(merged.required ?? Object.keys(properties));
      const total = Object.keys(properties).length;
      for (const [key, child] of Object.entries(properties)) {
        if (required.has(key) || total <= 6) out[key] = exampleFor(root, child, depth + 1);
      }
      return out;
    }
    case "array":
      return [exampleFor(root, merged.items ?? { type: "string" }, depth + 1)];
    case "string":
      if (merged.format && FORMAT_EXAMPLES[merged.format]) return FORMAT_EXAMPLES[merged.format];
      return "string";
    case "integer":
    case "number":
      return typeof merged.minimum === "number" ? merged.minimum : 0;
    case "boolean":
      return true;
    case "null":
      return null;
    default:
      return null;
  }
}

export function schemaExample(schema: Schema): Json {
  return exampleFor(schema, schema, 0);
}
