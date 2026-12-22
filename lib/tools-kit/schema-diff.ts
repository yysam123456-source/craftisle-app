/**
 * JSON Schema diff — compares two draft-07 schemas and classifies every change
 * as breaking (a document that validated before may now fail) or compatible.
 *
 * "Breaking" is judged from the consumer's side: tightening a constraint breaks
 * payloads that used to pass, and so does removing a property or a type. Adding
 * an optional property or an enum member does not.
 */

import type { Json } from "./json-pointer";
import { fail, ok, type ToolOutcome } from "./types";

export type ChangeKind =
  | "property-added"
  | "property-removed"
  | "type"
  | "required"
  | "enum"
  | "format"
  | "constraint"
  | "structure"
  | "reference";

export type SchemaChange = {
  /** JSON pointer into the schema, e.g. `/properties/id/type`. */
  path: string;
  kind: ChangeKind;
  breaking: boolean;
  detail: string;
};

export type SchemaDiff = {
  changes: SchemaChange[];
  breaking: number;
  compatible: number;
  /** True when the two schemas are structurally identical. */
  identical: boolean;
};

const isObject = (value: Json | undefined): value is { [key: string]: Json } =>
  !!value && typeof value === "object" && !Array.isArray(value);

const typeList = (value: Json | undefined): string[] => {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string").sort();
  return [];
};

const describe = (value: Json | undefined): string => {
  if (value === undefined) return "nothing";
  if (Array.isArray(value)) return `[${value.map((item) => JSON.stringify(item)).join(", ")}]`;
  return JSON.stringify(value);
};

const enumValues = (value: Json | undefined): string[] =>
  Array.isArray(value) ? value.map((item) => JSON.stringify(item)) : [];

/** Numbers that must go up or must go down to tighten a constraint. */
const UPPER_BOUNDS = new Set(["maximum", "exclusiveMaximum", "maxLength", "maxItems", "maxProperties"]);
const LOWER_BOUNDS = new Set(["minimum", "exclusiveMinimum", "minLength", "minItems", "minProperties"]);

/** Compare two schemas; the result is ordered breaking-first. */
export function diffSchemas(left: Json, right: Json): ToolOutcome<SchemaDiff> {
  if (!isObject(left) || !isObject(right)) return fail("Both sides must be JSON Schema objects.");

  const changes: SchemaChange[] = [];
  const add = (change: SchemaChange) => changes.push(change);

  const walk = (a: Json, b: Json, path: string) => {
    if (!isObject(a) || !isObject(b)) return;

    const leftTypes = typeList(a.type);
    const rightTypes = typeList(b.type);
    if (leftTypes.join("|") !== rightTypes.join("|")) {
      const lost = leftTypes.filter((type) => !rightTypes.includes(type));
      add({
        path: `${path}/type`,
        kind: "type",
        breaking: lost.length > 0 || leftTypes.length === 0,
        detail: `type ${leftTypes.join(" / ") || "unspecified"} → ${rightTypes.join(" / ") || "unspecified"}${
          lost.length ? ` (drops ${lost.join(", ")})` : ""
        }`,
      });
    }

    if (JSON.stringify(a.const) !== JSON.stringify(b.const)) {
      add({
        path: `${path}/const`,
        kind: "constraint",
        breaking: true,
        detail: `const ${describe(a.const)} → ${describe(b.const)}`,
      });
    }

    const leftEnum = enumValues(a.enum);
    const rightEnum = enumValues(b.enum);
    if (leftEnum.length || rightEnum.length) {
      const removed = leftEnum.filter((value) => !rightEnum.includes(value));
      const addedValues = rightEnum.filter((value) => !leftEnum.includes(value));
      if (removed.length) {
        add({
          path: `${path}/enum`,
          kind: "enum",
          breaking: true,
          detail: `enum drops ${removed.join(", ")}`,
        });
      }
      if (addedValues.length) {
        add({
          path: `${path}/enum`,
          kind: "enum",
          breaking: false,
          detail: `enum gains ${addedValues.join(", ")}`,
        });
      }
    }

    if (a.format !== b.format) {
      add({
        path: `${path}/format`,
        kind: "format",
        breaking: Boolean(b.format),
        detail: `format ${describe(a.format)} → ${describe(b.format)}`,
      });
    }

    for (const keyword of ["minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "minLength", "maxLength", "minItems", "maxItems", "minProperties", "maxProperties", "multipleOf"]) {
      const before = a[keyword];
      const after = b[keyword];
      if (JSON.stringify(before) === JSON.stringify(after)) continue;
      let breaking = true;
      if (typeof before === "number" && typeof after === "number") {
        if (UPPER_BOUNDS.has(keyword)) breaking = after < before;
        else if (LOWER_BOUNDS.has(keyword)) breaking = after > before;
        else breaking = true;
      } else if (before === undefined) {
        breaking = true; // a new constraint where there was none
      } else if (after === undefined) {
        breaking = false; // the constraint was removed
      }
      add({
        path: `${path}/${keyword}`,
        kind: "constraint",
        breaking,
        detail: `${keyword} ${describe(before)} → ${describe(after)}`,
      });
    }

    if (a.pattern !== b.pattern) {
      add({
        path: `${path}/pattern`,
        kind: "constraint",
        breaking: Boolean(b.pattern),
        detail: `pattern ${describe(a.pattern)} → ${describe(b.pattern)}`,
      });
    }

    if (a.$ref !== b.$ref) {
      add({
        path: `${path}/$ref`,
        kind: "reference",
        breaking: true,
        detail: `$ref ${describe(a.$ref)} → ${describe(b.$ref)}`,
      });
    }

    const leftRequired = Array.isArray(a.required) ? a.required.filter((item): item is string => typeof item === "string") : [];
    const rightRequired = Array.isArray(b.required) ? b.required.filter((item): item is string => typeof item === "string") : [];
    for (const name of rightRequired.filter((item) => !leftRequired.includes(item))) {
      add({ path: `${path}/required`, kind: "required", breaking: true, detail: `"${name}" is now required` });
    }
    for (const name of leftRequired.filter((item) => !rightRequired.includes(item))) {
      add({ path: `${path}/required`, kind: "required", breaking: false, detail: `"${name}" is no longer required` });
    }

    const leftProps = isObject(a.properties) ? a.properties : {};
    const rightProps = isObject(b.properties) ? b.properties : {};
    for (const name of Object.keys(leftProps)) {
      if (!(name in rightProps)) {
        add({
          path: `${path}/properties/${name}`,
          kind: "property-removed",
          breaking: true,
          detail: `property "${name}" was removed`,
        });
      }
    }
    for (const name of Object.keys(rightProps)) {
      if (!(name in leftProps)) {
        add({
          path: `${path}/properties/${name}`,
          kind: "property-added",
          breaking: false,
          detail: `property "${name}" was added`,
        });
      }
    }
    for (const name of Object.keys(leftProps)) {
      if (name in rightProps) walk(leftProps[name], rightProps[name], `${path}/properties/${name}`);
    }

    if (a.additionalProperties !== b.additionalProperties) {
      if (isObject(a.additionalProperties) || isObject(b.additionalProperties)) {
        walk(a.additionalProperties ?? {}, b.additionalProperties ?? {}, `${path}/additionalProperties`);
      } else if (b.additionalProperties === false) {
        add({
          path: `${path}/additionalProperties`,
          kind: "structure",
          breaking: true,
          detail: "unknown properties are now rejected",
        });
      } else {
        add({
          path: `${path}/additionalProperties`,
          kind: "structure",
          breaking: false,
          detail: "unknown properties are now allowed",
        });
      }
    }

    if (a.items !== undefined || b.items !== undefined) {
      if (Array.isArray(a.items) || Array.isArray(b.items)) {
        const leftItems = Array.isArray(a.items) ? a.items : [];
        const rightItems = Array.isArray(b.items) ? b.items : [];
        if (leftItems.length !== rightItems.length) {
          add({
            path: `${path}/items`,
            kind: "structure",
            breaking: true,
            detail: `tuple length ${leftItems.length} → ${rightItems.length}`,
          });
        }
        const limit = Math.min(leftItems.length, rightItems.length);
        for (let index = 0; index < limit; index += 1) {
          walk(leftItems[index], rightItems[index], `${path}/items/${index}`);
        }
      } else {
        walk(a.items ?? {}, b.items ?? {}, `${path}/items`);
      }
    }

    for (const combinator of ["allOf", "anyOf", "oneOf"]) {
      const leftList = Array.isArray(a[combinator]) ? (a[combinator] as Json[]) : [];
      const rightList = Array.isArray(b[combinator]) ? (b[combinator] as Json[]) : [];
      if (!leftList.length && !rightList.length) continue;
      if (leftList.length !== rightList.length) {
        add({
          path: `${path}/${combinator}`,
          kind: "structure",
          breaking: true,
          detail: `${combinator} branch count ${leftList.length} → ${rightList.length}`,
        });
      }
      const limit = Math.min(leftList.length, rightList.length);
      for (let index = 0; index < limit; index += 1) {
        walk(leftList[index], rightList[index], `${path}/${combinator}/${index}`);
      }
    }
  };

  walk(left, right, "");

  const ordered = changes.sort((a, b) => {
    if (a.breaking !== b.breaking) return a.breaking ? -1 : 1;
    return a.path.localeCompare(b.path);
  });

  return ok({
    changes: ordered,
    breaking: ordered.filter((change) => change.breaking).length,
    compatible: ordered.filter((change) => !change.breaking).length,
    identical: ordered.length === 0,
  });
}

/** Plain-text report for the output pane. */
export function formatSchemaDiff(diff: SchemaDiff): string {
  if (diff.identical) return "No structural difference. The two schemas describe the same constraints.";
  const lines = [
    `${diff.breaking} breaking change${diff.breaking === 1 ? "" : "s"}, ${diff.compatible} compatible change${
      diff.compatible === 1 ? "" : "s"
    }`,
    "",
  ];
  for (const change of diff.changes) {
    lines.push(`${change.breaking ? "BREAKING" : "ok      "} ${change.path || "/"}  —  ${change.detail}`);
  }
  return lines.join("\n");
}

export const SCHEMA_DIFF_NOTES = [
  "A change is breaking when a document that validated against the old schema can fail the new one.",
  "Removing a property or a type is always breaking, even if your data never used it.",
  "Adding an enum member or an optional property is compatible.",
  "Constraint direction matters: raising minimum is breaking, lowering it is not.",
  "Only structural differences are compared — descriptions and examples are ignored.",
] as const;
