/**
 * One conversion path for JSON, TOML, YAML and JSON Lines, so the four converter
 * pages share the same parsing, the same error wording and the same notes.
 *
 * TOML cannot hold null, so JSON nulls are dropped before writing TOML and the
 * dropped paths are reported rather than silently vanishing.
 */

import { load as loadYaml, dump as dumpYaml } from "js-yaml";
import { parseToml, stringifyToml } from "./toml";
import { parseJsonl, toJsonl } from "./jsonlines";
import { fail, ok, type ToolOutcome } from "./types";

export type DataFormat = "json" | "toml" | "yaml" | "jsonl";

export type ConvertResult = {
  output: string;
  droppedNulls: string[];
};

const FORMAT_LABELS: Record<DataFormat, string> = { json: "JSON", toml: "TOML", yaml: "YAML", jsonl: "JSON Lines" };

const stripNulls = (value: unknown, path: string, dropped: string[]): unknown => {
  if (value === null) {
    dropped.push(path === "" ? "(root)" : path);
    return undefined;
  }
  if (Array.isArray(value)) return value.map((entry, index) => stripNulls(entry, `${path}[${index}]`, dropped));
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      const cleaned = stripNulls(entry, path === "" ? key : `${path}.${key}`, dropped);
      if (cleaned !== undefined) out[key] = cleaned;
    }
    return out;
  }
  return value;
};

export function parseData(from: DataFormat, text: string): ToolOutcome<unknown> {
  const trimmed = text.trim();
  if (trimmed === "") return fail(`There is no ${FORMAT_LABELS[from]} to convert.`);

  if (from === "json") {
    try {
      return ok(JSON.parse(trimmed));
    } catch (error) {
      return fail(`Not valid JSON: ${(error as Error).message}`);
    }
  }

  if (from === "toml") {
    const parsed = parseToml(text);
    return parsed.ok ? ok(parsed.value) : parsed;
  }

  if (from === "yaml") {
    try {
      const value = loadYaml(text);
      if (value === undefined) return fail("The YAML document is empty.");
      return ok(value);
    } catch (error) {
      return fail(`Not valid YAML: ${(error as Error).message}`);
    }
  }

  const parsed = parseJsonl(text);
  if (!parsed.ok) return parsed;
  return ok(parsed.value.rows);
}

export function serializeData(to: DataFormat, value: unknown): ToolOutcome<ConvertResult> {
  if (to === "json") {
    try {
      return ok({ output: `${JSON.stringify(value, null, 2)}\n`, droppedNulls: [] });
    } catch (error) {
      return fail(`Cannot write JSON: ${(error as Error).message}`);
    }
  }

  if (to === "toml") {
    const dropped: string[] = [];
    const cleaned = stripNulls(value, "", dropped);
    if (cleaned === undefined) return fail("TOML needs a table at the top level, and this document was null.");
    const written = stringifyToml(cleaned);
    return written.ok ? ok({ output: written.value, droppedNulls: dropped }) : written;
  }

  if (to === "yaml") {
    try {
      const output = dumpYaml(value, { lineWidth: -1, noRefs: true, sortKeys: false });
      return ok({ output: output.endsWith("\n") ? output : `${output}\n`, droppedNulls: [] });
    } catch (error) {
      return fail(`Cannot write YAML: ${(error as Error).message}`);
    }
  }

  const lines = toJsonl(value);
  return lines.ok ? ok({ output: lines.value, droppedNulls: [] }) : lines;
}

export function convertData(from: DataFormat, to: DataFormat, text: string): ToolOutcome<ConvertResult> {
  if (from === to) return fail(`Pick two different formats: this is already ${FORMAT_LABELS[from]}.`);
  const parsed = parseData(from, text);
  if (!parsed.ok) return parsed;
  return serializeData(to, parsed.value);
}

export const DATA_CONVERT_NOTES = [
  "Everything runs in the page: no upload, no server-side parse.",
  "Key order is kept where the target format allows it; TOML always groups scalars before tables.",
  "TOML has no null, so JSON nulls are dropped and the paths are listed.",
];
