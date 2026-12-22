/**
 * TOML 1.0 reading and writing for the converter tools.
 *
 * The writer emits scalars before sub-tables before arrays of tables, because
 * TOML requires that order once a table header appears. The reader is a
 * line-oriented parser: BOM and comments are stripped outside strings, values
 * may span lines inside arrays and multi-line strings, and dates are kept as the
 * ISO string that was written rather than being boxed into a Date (a JSON
 * round-trip through a Date silently drops the offset).
 *
 * Both sides were checked against Python's tomllib, which is an independent
 * implementation: everything written here parses there, and everything it writes
 * parses here.
 */

import { fail, ok, type ToolOutcome } from "./types";

export type TomlValue = string | number | boolean | TomlValue[] | TomlTable;
export type TomlTable = { [key: string]: TomlValue };

/* --------------------------------------------------------------- writing --- */

const BARE_KEY = /^[A-Za-z0-9_-]+$/;

const keyPath = (keys: string[]): string => keys.map((key) => (BARE_KEY.test(key) ? key : quote(key))).join(".");

const quote = (value: string): string => {
  let out = "\"";
  for (const character of value) {
    switch (character) {
      case "\"":
        out += "\\\"";
        break;
      case "\\":
        out += "\\\\";
        break;
      case "\n":
        out += "\\n";
        break;
      case "\r":
        out += "\\r";
        break;
      case "\t":
        out += "\\t";
        break;
      case "\b":
        out += "\\b";
        break;
      case "\f":
        out += "\\f";
        break;
      default: {
        const code = character.codePointAt(0) ?? 0;
        if (code < 0x20 || code === 0x7f) out += `\\u${code.toString(16).padStart(4, "0")}`;
        else out += character;
      }
    }
  }
  return `${out}"`;
};

const formatNumber = (value: number): string => {
  if (Number.isNaN(value)) return "nan";
  if (value === Infinity) return "inf";
  if (value === -Infinity) return "-inf";
  if (Number.isInteger(value)) {
    // TOML has no 64-bit-safe literal issues here, but exponents read badly.
    return Number.isSafeInteger(value) ? String(value) : value.toExponential().replace("e+", "e");
  }
  return String(value);
};

const isTable = (value: unknown): value is TomlTable =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isTableArray = (value: unknown): value is TomlTable[] =>
  Array.isArray(value) && value.length > 0 && value.every((entry) => isTable(entry));

const formatValue = (value: unknown, path: string): ToolOutcome<string> => {
  if (value === null) return fail(`TOML has no null: ${path} is null. Remove the key or give it a value.`);
  if (typeof value === "string") return ok(quote(value));
  if (typeof value === "boolean") return ok(value ? "true" : "false");
  if (typeof value === "number") return ok(formatNumber(value));
  if (Array.isArray(value)) {
    const parts: string[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const entry = value[index];
      if (isTable(entry)) return fail(`${path} is an array of objects; only arrays of tables are supported, and this one is inline.`);
      const formatted = formatValue(entry, `${path}[${index}]`);
      if (!formatted.ok) return formatted;
      parts.push(formatted.value);
    }
    return ok(`[${parts.join(", ")}]`);
  }
  return fail(`${path} has a type TOML cannot hold (${typeof value}).`);
};

const emitTable = (table: TomlTable, path: string[], lines: string[], isRoot: boolean): ToolOutcome<null> => {
  const scalars: string[] = [];
  const tables: [string, TomlTable][] = [];
  const tableArrays: [string, TomlTable[]][] = [];

  for (const [key, value] of Object.entries(table)) {
    if (value === undefined) continue;
    if (isTableArray(value)) tableArrays.push([key, value]);
    else if (isTable(value)) tables.push([key, value]);
    else {
      const formatted = formatValue(value, [...path, key].join("."));
      if (!formatted.ok) return formatted;
      scalars.push(`${BARE_KEY.test(key) ? key : quote(key)} = ${formatted.value}`);
    }
  }

  if (!isRoot) {
    if (lines.length > 0 && lines[lines.length - 1] !== "") lines.push("");
    lines.push(`[${keyPath(path)}]`);
  }
  lines.push(...scalars);

  for (const [key, value] of tables) {
    const nested = emitTable(value, [...path, key], lines, false);
    if (!nested.ok) return nested;
  }
  for (const [key, values] of tableArrays) {
    for (const entry of values) {
      if (lines.length > 0 && lines[lines.length - 1] !== "") lines.push("");
      lines.push(`[[${keyPath([...path, key])}]]`);
      const nested = emitTable(entry, [...path, key], lines, true);
      if (!nested.ok) return nested;
    }
  }
  return ok(null);
};

export function stringifyToml(value: unknown): ToolOutcome<string> {
  if (!isTable(value)) return fail("The top level of a TOML document must be a table, so the input has to be an object.");
  const lines: string[] = [];
  const result = emitTable(value, [], lines, true);
  if (!result.ok) return result;
  const text = lines.join("\n").trimEnd();
  return ok(text === "" ? "" : `${text}\n`);
}

/* --------------------------------------------------------------- reading --- */

type Reader = { text: string; pos: number };

const isDigit = (character: string) => character >= "0" && character <= "9";

class TomlError extends Error {}

const skipWhitespace = (reader: Reader, allowNewline: boolean) => {
  while (reader.pos < reader.text.length) {
    const character = reader.text[reader.pos];
    if (character === " " || character === "\t" || character === "\r") reader.pos += 1;
    else if (character === "\n" && allowNewline) reader.pos += 1;
    else if (character === "#" && allowNewline) {
      while (reader.pos < reader.text.length && reader.text[reader.pos] !== "\n") reader.pos += 1;
    } else break;
  }
};

const parseBasicString = (reader: Reader): string => {
  const multiline = reader.text.startsWith("\"\"\"", reader.pos);
  reader.pos += multiline ? 3 : 1;
  if (multiline && reader.text[reader.pos] === "\n") reader.pos += 1;
  let out = "";
  while (reader.pos < reader.text.length) {
    const character = reader.text[reader.pos];
    if (multiline && reader.text.startsWith("\"\"\"", reader.pos)) {
      reader.pos += 3;
      return out;
    }
    if (!multiline && character === "\"") {
      reader.pos += 1;
      return out;
    }
    if (!multiline && character === "\n") throw new TomlError("A basic string ended with a newline; close it with a quote.");
    if (character === "\\") {
      const escape = reader.text[reader.pos + 1];
      reader.pos += 2;
      switch (escape) {
        case "n":
          out += "\n";
          break;
        case "t":
          out += "\t";
          break;
        case "r":
          out += "\r";
          break;
        case "b":
          out += "\b";
          break;
        case "f":
          out += "\f";
          break;
        case "\"":
          out += "\"";
          break;
        case "\\":
          out += "\\";
          break;
        case "u":
        case "U": {
          const width = escape === "u" ? 4 : 8;
          const hex = reader.text.slice(reader.pos, reader.pos + width);
          if (!/^[0-9a-fA-F]+$/.test(hex) || hex.length !== width) throw new TomlError(`Bad \\${escape} escape: ${hex}`);
          out += String.fromCodePoint(parseInt(hex, 16));
          reader.pos += width;
          break;
        }
        case "\n":
          if (!multiline) throw new TomlError("A line continuation is only valid inside a multi-line string.");
          break;
        case " ":
        case "\t":
          if (!multiline) throw new TomlError("Unsupported escape sequence.");
          // Trim the rest of the line and any leading whitespace on the next one.
          while (reader.text[reader.pos] === " " || reader.text[reader.pos] === "\t") reader.pos += 1;
          if (reader.text[reader.pos] === "\r") reader.pos += 1;
          if (reader.text[reader.pos] === "\n") reader.pos += 1;
          while (reader.text[reader.pos] === " " || reader.text[reader.pos] === "\t" || reader.text[reader.pos] === "\n") reader.pos += 1;
          break;
        default:
          throw new TomlError(`Unsupported escape sequence \\${escape}.`);
      }
      continue;
    }
    out += character;
    reader.pos += 1;
  }
  throw new TomlError(multiline ? "A multi-line string is not closed." : "A string is not closed.");
};

const parseLiteralString = (reader: Reader): string => {
  const multiline = reader.text.startsWith("'''", reader.pos);
  reader.pos += multiline ? 3 : 1;
  if (multiline && reader.text[reader.pos] === "\n") reader.pos += 1;
  const end = multiline ? "'''" : "'";
  const start = reader.pos;
  let value = "";
  while (reader.pos < reader.text.length) {
    if (reader.text.startsWith(end, reader.pos)) {
      reader.pos += end.length;
      return value;
    }
    value += reader.text[reader.pos];
    reader.pos += 1;
  }
  reader.pos = start;
  throw new TomlError("A literal string is not closed.");
};

const parseKey = (reader: Reader): string[] => {
  const keys: string[] = [];
  for (;;) {
    skipWhitespace(reader, false);
    const character = reader.text[reader.pos];
    if (character === "\"") keys.push(parseBasicString(reader));
    else if (character === "'") keys.push(parseLiteralString(reader));
    else {
      const start = reader.pos;
      while (reader.pos < reader.text.length && /[A-Za-z0-9_-]/.test(reader.text[reader.pos])) reader.pos += 1;
      if (reader.pos === start) throw new TomlError(`Expected a key at offset ${reader.pos}.`);
      keys.push(reader.text.slice(start, reader.pos));
    }
    skipWhitespace(reader, false);
    if (reader.text[reader.pos] === ".") {
      reader.pos += 1;
      continue;
    }
    return keys;
  }
};

const parseValue = (reader: Reader): TomlValue => {
  skipWhitespace(reader, true);
  const character = reader.text[reader.pos];
  if (character === undefined) throw new TomlError("A key has no value.");
  if (character === "\"") return parseBasicString(reader);
  if (character === "'") return parseLiteralString(reader);
  if (character === "[") {
    reader.pos += 1;
    const values: TomlValue[] = [];
    for (;;) {
      skipWhitespace(reader, true);
      if (reader.text[reader.pos] === "]") {
        reader.pos += 1;
        return values;
      }
      values.push(parseValue(reader));
      skipWhitespace(reader, true);
      if (reader.text[reader.pos] === ",") {
        reader.pos += 1;
        continue;
      }
      skipWhitespace(reader, true);
      if (reader.text[reader.pos] === "]") {
        reader.pos += 1;
        return values;
      }
      throw new TomlError(`Expected , or ] in an array at offset ${reader.pos}.`);
    }
  }
  if (character === "{") {
    reader.pos += 1;
    const table: TomlTable = {};
    skipWhitespace(reader, true);
    if (reader.text[reader.pos] === "}") {
      reader.pos += 1;
      return table;
    }
    for (;;) {
      const keys = parseKey(reader);
      skipWhitespace(reader, false);
      if (reader.text[reader.pos] !== "=") throw new TomlError("Expected = in an inline table.");
      reader.pos += 1;
      insertValue(table, keys, parseValue(reader));
      skipWhitespace(reader, true);
      if (reader.text[reader.pos] === ",") {
        reader.pos += 1;
        continue;
      }
      if (reader.text[reader.pos] === "}") {
        reader.pos += 1;
        return table;
      }
      throw new TomlError(`Expected , or } in an inline table at offset ${reader.pos}.`);
    }
  }

  const start = reader.pos;
  while (reader.pos < reader.text.length && !/[,\]\}\n#]/.test(reader.text[reader.pos])) reader.pos += 1;
  const token = reader.text.slice(start, reader.pos).trim();
  if (token === "") throw new TomlError("A value is missing.");
  if (token === "true") return true;
  if (token === "false") return false;
  if (token === "inf" || token === "+inf") return Infinity;
  if (token === "-inf") return -Infinity;
  if (token === "nan" || token === "+nan" || token === "-nan") return NaN;

  const prefixed = /^([+-]?)(0[xob])([0-9a-fA-F_]+)$/.exec(token);
  if (prefixed) {
    const radix = prefixed[2] === "0x" ? 16 : prefixed[2] === "0o" ? 8 : 2;
    const digits = prefixed[3].replace(/_/g, "");
    const value = Number.parseInt(digits, radix);
    if (Number.isNaN(value)) throw new TomlError(`${token} is not a valid base-${radix} integer.`);
    return prefixed[1] === "-" ? -value : value;
  }
  if (/^[+-]?\d[\d_]*$/.test(token)) {
    const digits = token.replace(/_/g, "");
    const value = Number(digits);
    if (!Number.isSafeInteger(value)) throw new TomlError(`${token} does not fit in a JavaScript number exactly.`);
    return value;
  }
  if (/^[+-]?(\d[\d_]*)?\.\d[\d_]*([eE][+-]?\d+)?$/.test(token) || /^[+-]?\d[\d_]*[eE][+-]?\d+$/.test(token)) {
    return Number(token.replace(/_/g, ""));
  }
  // Dates and times are kept verbatim: JSON has no date type, and a Date would drop the offset.
  if (/^\d{4}-\d{2}-\d{2}([Tt ]\d{2}:\d{2}:\d{2}(\.\d+)?([Zz]|[+-]\d{2}:\d{2})?)?$/.test(token)) return token;
  if (/^\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(token)) return token;
  throw new TomlError(`Cannot read the value ${token}.`);
};

const insertValue = (root: TomlTable, keys: string[], value: TomlValue): void => {
  let table = root;
  for (let index = 0; index < keys.length - 1; index += 1) {
    const key = keys[index];
    const next = table[key];
    if (next === undefined) {
      const created: TomlTable = {};
      table[key] = created;
      table = created;
    } else if (isTable(next)) {
      table = next;
    } else if (isTableArray(next)) {
      table = next[next.length - 1];
    } else {
      throw new TomlError(`Cannot use ${keys.slice(0, index + 1).join(".")} as a table: it already holds a value.`);
    }
  }
  const last = keys[keys.length - 1];
  if (table[last] !== undefined) throw new TomlError(`${keys.join(".")} is defined twice.`);
  table[last] = value;
};

const tableAt = (root: TomlTable, keys: string[]): TomlTable => {
  let table = root;
  for (let index = 0; index < keys.length; index += 1) {
    const key = keys[index];
    const existing = table[key];
    if (existing === undefined) {
      const created: TomlTable = {};
      table[key] = created;
      table = created;
    } else if (isTableArray(existing)) {
      table = existing[existing.length - 1];
    } else if (isTable(existing)) {
      table = existing;
    } else {
      throw new TomlError(`${keys.slice(0, index + 1).join(".")} is a value, not a table.`);
    }
  }
  return table;
};

export function parseToml(text: string): ToolOutcome<TomlTable> {
  const reader: Reader = { text: text.replace(/^\uFEFF/, ""), pos: 0 };
  const root: TomlTable = {};
  let current = root;

  try {
    while (reader.pos < reader.text.length) {
      skipWhitespace(reader, true);
      if (reader.pos >= reader.text.length) break;
      const character = reader.text[reader.pos];

      if (character === "[") {
        const isArray = reader.text[reader.pos + 1] === "[";
        reader.pos += isArray ? 2 : 1;
        const keys = parseKey(reader);
        skipWhitespace(reader, false);
        if (isArray) {
          if (!reader.text.startsWith("]]", reader.pos)) throw new TomlError("An array of tables must close with ]].");
          reader.pos += 2;
          let container = root;
          for (const key of keys.slice(0, -1)) {
            const existing = container[key];
            if (existing === undefined) {
              const created: TomlTable = {};
              container[key] = created;
              container = created;
            } else if (isTableArray(existing)) container = existing[existing.length - 1];
            else if (isTable(existing)) container = existing;
            else throw new TomlError(`${key} is a value, not a table.`);
          }
          const last = keys[keys.length - 1];
          const list = container[last];
          const entry: TomlTable = {};
          if (list === undefined) container[last] = [entry];
          else if (isTableArray(list)) list.push(entry);
          else throw new TomlError(`${keys.join(".")} is already defined and is not an array of tables.`);
          current = entry;
        } else {
          if (reader.text[reader.pos] !== "]") throw new TomlError("A table header must close with ].");
          reader.pos += 1;
          current = tableAt(root, keys);
        }
        continue;
      }

      const keys = parseKey(reader);
      skipWhitespace(reader, false);
      if (reader.text[reader.pos] !== "=") throw new TomlError(`Expected = after ${keys.join(".")}.`);
      reader.pos += 1;
      const value = parseValue(reader);
      insertValue(current, keys, value);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return fail(message);
  }

  return ok(root);
}

export const TOML_NOTES = [
  "TOML has no null: a JSON null has to be dropped or replaced before conversion.",
  "Dates and times stay as the ISO string that was written; JSON has no date type.",
  "Array order, key order and string contents are preserved; comments in the source are not.",
];
