/**
 * RFC 6902 JSON Patch: add, remove, replace, move, copy, test.
 * Every operation runs against the working copy in order, so a failure
 * reports the index of the operation that broke.
 */

import {
  type Json,
  formatPointer,
  getAtPointer,
  parsePointer,
  removeAtPointer,
  setAtPointer,
} from "./json-pointer";

export type PatchOperation = {
  op: "add" | "remove" | "replace" | "move" | "copy" | "test";
  path: string;
  from?: string;
  value?: Json;
};

export type PatchStep = { index: number; op: string; path: string; ok: boolean; note?: string };

export type PatchResult =
  | { ok: true; value: Json; steps: PatchStep[] }
  | { ok: false; index: number; op: string; path: string; error: string; steps: PatchStep[] };

export const JSON_PATCH_NOTES = [
  "Operations apply in order to a working copy; the original document is never mutated.",
  "`add` on an array index inserts before that element, and `-` appends to the end.",
  "`test` fails the whole patch when the value differs, which is the intended safety check.",
  "A failed operation stops the patch and reports its index so you can find the bad hunk.",
];

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function assertObject(value: unknown): asserts value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("A patch must be a JSON array of operation objects.");
  }
}

function deepEqual(a: Json, b: Json): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => deepEqual(item, b[index]));
  }
  if (a !== null && b !== null && typeof a === "object" && typeof b === "object") {
    const aKeys = Object.keys(a as object).sort();
    const bKeys = Object.keys(b as object).sort();
    if (aKeys.length !== bKeys.length || aKeys.some((key, index) => key !== bKeys[index])) return false;
    return aKeys.every((key) =>
      deepEqual((a as { [key: string]: Json })[key], (b as { [key: string]: Json })[key])
    );
  }
  return false;
}

function insertAt(root: Json, path: string, value: Json): void {
  const tokens = parsePointer(path);
  if (tokens.length === 0) throw new Error("`add` cannot replace the whole document; use `replace`.");
  const parentPath = formatPointer(tokens.slice(0, -1));
  const parent = getAtPointer(root, parentPath);
  const key = tokens[tokens.length - 1];
  if (Array.isArray(parent)) {
    if (key === "-") {
      parent.push(value);
      return;
    }
    if (!/^(0|[1-9][0-9]*)$/.test(key)) throw new Error(`"${key}" is not an array index.`);
    const index = Number(key);
    if (index > parent.length) throw new Error(`Index ${index} is past the end of the array (length ${parent.length}).`);
    parent.splice(index, 0, value);
    return;
  }
  if (parent !== null && typeof parent === "object") {
    (parent as { [key: string]: Json })[key] = value;
    return;
  }
  throw new Error(`The parent of "${path}" does not exist.`);
}

export function applyPatch(document: Json, patch: unknown): PatchResult {
  const steps: PatchStep[] = [];
  if (!Array.isArray(patch)) {
    return { ok: false, index: -1, op: "patch", path: "", error: "A patch must be a JSON array of operations.", steps };
  }
  let working = clone(document);
  for (let index = 0; index < patch.length; index += 1) {
    const raw = patch[index];
    try {
      assertObject(raw);
      const op = raw.op;
      const path = raw.path;
      if (typeof op !== "string" || typeof path !== "string") {
        throw new Error('Each operation needs string "op" and "path" members.');
      }
      switch (op) {
        case "add":
          if (!("value" in raw)) throw new Error("`add` needs a `value`.");
          insertAt(working, path, clone(raw.value as Json));
          break;
        case "remove":
          removeAtPointer(working, path);
          break;
        case "replace": {
          if (!("value" in raw)) throw new Error("`replace` needs a `value`.");
          if (getAtPointer(working, path) === undefined) throw new Error(`"${path}" does not exist, so it cannot be replaced.`);
          setAtPointer(working, path, clone(raw.value as Json));
          break;
        }
        case "move": {
          if (typeof raw.from !== "string") throw new Error("`move` needs `from`.");
          if (raw.from === path) break;
          if (path.startsWith(`${raw.from}/`)) throw new Error("`move` cannot move a value into one of its own children.");
          const moved = removeAtPointer(working, raw.from);
          insertAt(working, path, moved);
          break;
        }
        case "copy": {
          if (typeof raw.from !== "string") throw new Error("`copy` needs `from`.");
          const source = getAtPointer(working, raw.from);
          if (source === undefined) throw new Error(`"${raw.from}" does not exist, so it cannot be copied.`);
          insertAt(working, path, clone(source));
          break;
        }
        case "test": {
          if (!("value" in raw)) throw new Error("`test` needs a `value`.");
          const actual = getAtPointer(working, path);
          if (!deepEqual(actual as Json, raw.value as Json)) {
            throw new Error(
              `Test failed at "${path}": expected ${JSON.stringify(raw.value)}, found ${
                actual === undefined ? "nothing" : JSON.stringify(actual)
              }.`
            );
          }
          break;
        }
        default:
          throw new Error(`Unknown op "${op}". Use add, remove, replace, move, copy or test.`);
      }
      steps.push({ index, op, path, ok: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      steps.push({ index, op: String((raw as { op?: unknown })?.op ?? "?"), path: String((raw as { path?: unknown })?.path ?? ""), ok: false, note: message });
      return { ok: false, index, op: String((raw as { op?: unknown })?.op ?? "?"), path: String((raw as { path?: unknown })?.path ?? ""), error: message, steps };
    }
  }
  return { ok: true, value: working, steps };
}

/** Applies a merge patch (RFC 7386) — kept here because the page offers it too. */
export function applyMergePatch(target: Json, patch: Json): Json {
  if (patch === null || typeof patch !== "object" || Array.isArray(patch)) return clone(patch);
  const base: { [key: string]: Json } =
    target !== null && typeof target === "object" && !Array.isArray(target)
      ? clone(target as { [key: string]: Json })
      : {};
  for (const [key, value] of Object.entries(patch as { [key: string]: Json })) {
    if (value === null) delete base[key];
    else base[key] = applyMergePatch(base[key] ?? null, value);
  }
  return base;
}
