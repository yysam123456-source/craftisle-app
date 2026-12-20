/**
 * JSON → TypeScript types + Zod schema.
 *
 * Reuses `inferSchema()` from `lib/json-studio.ts` (the same inference the
 * JSON Studio tool already ships), then emits two artefacts from that tree.
 *
 * Note on `toTypeScript()`: the existing emitter in json-studio.ts prints a
 * nested `interface` *inside* another interface body for nested objects, which
 * is not valid TypeScript. Real-world JSON is nested almost everywhere, so this
 * module ships its own emitter (both `interface` and `type` styles) instead of
 * copying that bug into a generated-code tool. The inference tree — the part
 * that actually needs to agree with JSON Studio — is still shared.
 */

import { fail, ok, type ToolOutcome } from "./types";
import { inferSchema, type JsonSchemaNode } from "@/lib/json-studio";

export interface ZodGenOptions {
  /** Root type / schema name (must be a valid identifier). */
  rootName?: string;
  /** `interface` (default) or `type` style for the TypeScript output. */
  style?: "interface" | "type";
  /** Mark properties that were absent in some array samples as optional. */
  optionalFields?: boolean;
  /** Append `.strict()` to the root object schema. */
  strict?: boolean;
  /** Emit `z.number().int()` for integer-only numbers. */
  integerNumbers?: boolean;
  /** Also emit `z.infer` helper types. */
  inferTypes?: boolean;
}

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

function safeIdentifier(name: string, fallback: string): string {
  const cleaned = (name || "").trim().replace(/[^\w$]/g, "_");
  if (!cleaned) return fallback;
  return /^[0-9]/.test(cleaned) ? `_${cleaned}` : cleaned;
}

function keyFor(k: string): string {
  return IDENTIFIER.test(k) ? k : JSON.stringify(k);
}

// ---------------------------------------------------------------------------
// TypeScript emitter
// ---------------------------------------------------------------------------

interface EmitContext {
  style: "interface" | "type";
  optional: boolean;
  integerNumbers: boolean;
  strict: boolean;
}

/** TypeScript type expression for a node, recursing inline (always valid). */
function tsType(node: JsonSchemaNode, ctx: EmitContext, indent: number): string {
  const pad = "  ".repeat(indent);
  if (node.type === "array") {
    return `${tsType(node.items ?? { type: "mixed", count: 0 }, ctx, indent)}[]`;
  }
  if (node.type === "object") {
    const entries = Object.entries(node.children ?? {});
    if (entries.length === 0) return "Record<string, unknown>";
    const inner = entries
      .map(([k, v]) => {
        const optional = ctx.optional && v.count < (node.count || 1) ? "?" : "";
        return `${pad}  ${keyFor(k)}${optional}: ${tsType(v, ctx, indent + 1)};`;
      })
      .join("\n");
    return `{\n${inner}\n${pad}}`;
  }
  if (node.type === "mixed") return "unknown";
  if (node.type === "null") return "null";
  return node.type;
}

/** Emit the TypeScript declaration block. */
export function emitTypeScript(root: JsonSchemaNode, ctx: EmitContext, rootName: string): string {
  const body = tsType(root, ctx, 0);
  const isEmptyObject =
    root.type === "object" && Object.keys(root.children ?? {}).length === 0;
  if (ctx.style === "type" || root.type !== "object" || isEmptyObject) {
    return `export type ${rootName} = ${body};\n`;
  }
  // `interface` style: reuse the inline object body but drop the outer braces.
  const inner = body.replace(/^\{\n/, "").replace(/\n\}$/, "");
  return `export interface ${rootName} {\n${inner}\n}\n`;
}

// ---------------------------------------------------------------------------
// Zod emitter
// ---------------------------------------------------------------------------

function zodType(node: JsonSchemaNode, ctx: EmitContext, indent: number): string {
  const pad = "  ".repeat(indent);
  if (node.type === "array") {
    const item = node.items ?? { type: "mixed", count: 0 };
    // Collapse the common `array of objects` nicely.
    if (item.type === "object") {
      return `z.array(${zodType(item, ctx, indent)})`;
    }
    return `z.array(${zodType(item, ctx, indent)})`;
  }
  if (node.type === "object") {
    const entries = Object.entries(node.children ?? {});
    if (entries.length === 0) return "z.record(z.string(), z.unknown())";
    const inner = entries
      .map(([k, v]) => {
        const optional = ctx.optional && v.count < (node.count || 1) ? ".optional()" : "";
        return `${pad}  ${keyFor(k)}: ${zodType(v, ctx, indent + 1)}${optional},`;
      })
      .join("\n");
    return `z.object({\n${inner}\n${pad}})`;
  }
  if (node.type === "number") {
    return ctx.integerNumbers ? "z.number().int()" : "z.number()";
  }
  if (node.type === "mixed") return "z.unknown()";
  if (node.type === "null") return "z.null()";
  return `z.${node.type}()`;
}

/** Emit the Zod declaration block. */
export function emitZod(root: JsonSchemaNode, ctx: EmitContext, rootName: string): string {
  const base = zodType(root, ctx, 0);
  const withStrict = ctx.strict ? `${base}.strict()` : base;
  return `export const ${rootName}Schema = ${withStrict};\n`;
}

// ---------------------------------------------------------------------------
// Entry points
// ---------------------------------------------------------------------------

export interface GeneratedBoth {
  typescript: string;
  zod: string;
  combined: string;
  rootName: string;
}

function build(value: unknown, options: ZodGenOptions): GeneratedBoth {
  const rootName = safeIdentifier(options.rootName ?? "Root", "Root");
  const ctx: EmitContext = {
    style: options.style === "type" ? "type" : "interface",
    optional: Boolean(options.optionalFields),
    integerNumbers: Boolean(options.integerNumbers),
    strict: Boolean(options.strict),
  };

  const tree = inferSchema(value);
  const typescript = emitTypeScript(tree, ctx, rootName);
  const zod = emitZod(tree, ctx, rootName);

  const parts = [typescript.trimEnd(), "", zod.trimEnd()];
  if (options.inferTypes) {
    parts.push("", `export type ${rootName}Input = z.infer<typeof ${rootName}Schema>;`);
  }
  const combined = parts.join("\n") + "\n";

  return { typescript, zod, combined, rootName };
}

/** Generate TypeScript + Zod from an already parsed JSON value. */
export function generateFromValue(value: unknown, options: ZodGenOptions = {}): GeneratedBoth {
  return build(value, options);
}

/** Parse the input text and generate both artefacts. */
export function generateFromText(input: string, options: ZodGenOptions = {}): ToolOutcome<GeneratedBoth> {
  const trimmed = (input || "").trim();
  if (!trimmed) return fail("Paste some JSON first — the sample drives the generated types.");
  let value: unknown;
  try {
    value = JSON.parse(trimmed);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return fail(`That is not valid JSON — ${detail}`);
  }
  if (value === null) {
    return fail("The sample is `null`, which cannot drive a useful type. Paste an object or an array.");
  }
  return ok(build(value, options));
}
