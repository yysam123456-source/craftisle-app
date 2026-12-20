/**
 * Heuristic JSON repair.
 *
 * Every repair is recorded with the line it happened on, so the tool is a
 * transparent fixer rather than a black box — you can see exactly what was
 * changed and undo it by editing the input.
 *
 * What it fixes: comments (// and /* *\/), single-quoted strings, unquoted or
 * smart-quoted object keys, trailing commas, Python literals (True/False/None),
 * raw newlines inside strings, a JSONP wrapper, and a truncated tail (missing
 * closing brackets / quote).
 *
 * What it does NOT do: reorder keys, change values, or guess missing fields.
 */

import { fail, ok, type ToolOutcome } from "./types";

export interface RepairResult {
  text: string;
  fixes: string[];
  /** True when the result parses as JSON. */
  valid: boolean;
  /** Parse error message when `valid` is false. */
  error?: string;
}

/** Unwrap `callback({...});` style JSONP. */
function unwrapJsonp(input: string): { text: string; unwrapped: boolean } {
  const match = /^\s*[\w$.]+\s*\(([\s\S]*)\)\s*;?\s*$/.exec(input);
  if (!match) return { text: input, unwrapped: false };
  const inner = match[1].trim();
  if (!inner.startsWith("{") && !inner.startsWith("[")) return { text: input, unwrapped: false };
  return { text: inner, unwrapped: true };
}

/** Count newlines in a string (used to report the line of a fix). */
function lineOf(source: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < source.length; i += 1) {
    if (source[i] === "\n") line += 1;
  }
  return line;
}

/**
 * Walk the text once, emitting repaired JSON and recording each change.
 * A single pass is enough because string state must be tracked anyway — a
 * regex cannot tell a comment marker inside a string from a real comment.
 */
function repairPass(input: string): { text: string; fixes: string[] } {
  const fixes: string[] = [];
  const out: string[] = [];
  const stack: string[] = [];
  let inString = false;
  let quote = "";
  let i = 0;

  const record = (message: string) => {
    fixes.push(`Line ${lineOf(input, i)}: ${message}`);
  };

  while (i < input.length) {
    const ch = input[i];

    // ---- inside a string ------------------------------------------------
    if (inString) {
      if (ch === "\\") {
        out.push(ch, input[i + 1] ?? "");
        i += 2;
        continue;
      }
      if (ch === quote) {
        out.push('"');
        inString = false;
        i += 1;
        continue;
      }
      if (ch === '"' && quote === "'") {
        // A double quote inside a single-quoted string must be escaped.
        out.push('\\"');
        i += 1;
        continue;
      }
      if (ch === "\n") {
        out.push("\\n");
        record("raw newline inside a string escaped as \\n");
        i += 1;
        continue;
      }
      if (ch === "\r") {
        i += 1;
        continue;
      }
      if (ch === "\t") {
        out.push("\\t");
        record("raw tab inside a string escaped as \\t");
        i += 1;
        continue;
      }
      out.push(ch);
      i += 1;
      continue;
    }

    // ---- outside a string ----------------------------------------------
    if (ch === "/" && input[i + 1] === "/") {
      const end = input.indexOf("\n", i);
      i = end < 0 ? input.length : end;
      record("// comment removed");
      continue;
    }
    if (ch === "/" && input[i + 1] === "*") {
      const end = input.indexOf("*/", i + 2);
      i = end < 0 ? input.length : end + 2;
      record("/* */ comment removed");
      continue;
    }

    if (ch === '"') {
      inString = true;
      quote = '"';
      out.push('"');
      i += 1;
      continue;
    }
    if (ch === "'") {
      inString = true;
      quote = "'";
      out.push('"');
      record("single-quoted string converted to double quotes");
      i += 1;
      continue;
    }
    if (ch === "\u201c" || ch === "\u201d") {
      inString = true;
      quote = '"';
      out.push('"');
      record("smart quote converted to a plain double quote");
      i += 1;
      continue;
    }
    if (ch === "\u2018" || ch === "\u2019") {
      inString = true;
      quote = "'";
      out.push('"');
      record("smart quote converted to a plain double quote");
      i += 1;
      continue;
    }

    // Trailing comma before a closing bracket.
    if (ch === ",") {
      let lookahead = i + 1;
      while (lookahead < input.length && /\s/.test(input[lookahead])) lookahead += 1;
      const nextChar = input[lookahead];
      if (nextChar === "}" || nextChar === "]") {
        record("trailing comma removed");
        i += 1;
        continue;
      }
    }

    if (ch === "{" || ch === "[") {
      stack.push(ch === "{" ? "}" : "]");
      out.push(ch);
      i += 1;
      continue;
    }
    if (ch === "}" || ch === "]") {
      if (stack.length > 0 && stack[stack.length - 1] === ch) stack.pop();
      out.push(ch);
      i += 1;
      continue;
    }

    // Identifiers: unquoted keys and Python literals.
    if (/[A-Za-z_$]/.test(ch)) {
      let end = i;
      while (end < input.length && /[\w$]/.test(input[end])) end += 1;
      const word = input.slice(i, end);

      if (word === "True" || word === "False" || word === "None") {
        out.push(word === "True" ? "true" : word === "False" ? "false" : "null");
        record(`${word} converted to ${word === "True" ? "true" : word === "False" ? "false" : "null"}`);
        i = end;
        continue;
      }

      // Look ahead: is this an object key (identifier followed by a colon and
      // preceded by { or ,)?
      let lookahead = end;
      while (lookahead < input.length && /\s/.test(input[lookahead])) lookahead += 1;
      let previous = out.length - 1;
      while (previous >= 0 && /\s/.test(out[previous])) previous -= 1;
      const previousChar = previous >= 0 ? out[previous] : "";
      if (input[lookahead] === ":" && (previousChar === "{" || previousChar === ",")) {
        out.push(`"${word}"`);
        record(`unquoted key ${word} quoted`);
        i = end;
        continue;
      }

      out.push(word);
      i = end;
      continue;
    }

    out.push(ch);
    i += 1;
  }

  // ---- truncation --------------------------------------------------------
  if (inString) {
    out.push('"');
    fixes.push("An unterminated string at the end of the input was closed.");
  }
  if (stack.length > 0) {
    out.push(...stack.reverse());
    fixes.push(`Truncated input completed with ${stack.length} closing bracket(s).`);
  }

  return { text: out.join(""), fixes };
}

/** Repair a broken JSON document. */
export function repairJson(input: string): ToolOutcome<RepairResult> {
  const source = (input ?? "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (!source.trim()) {
    return fail("Paste the broken JSON first.");
  }

  const fixes: string[] = [];
  let working = source;

  const jsonp = unwrapJsonp(working);
  if (jsonp.unwrapped) {
    working = jsonp.text;
    fixes.push("JSONP wrapper (callback(...)) removed.");
  }

  const cleaned = working.replace(/^\s*while\s*\(\s*1\s*\)\s*;?\s*/i, "");
  if (cleaned !== working) {
    working = cleaned;
    fixes.push("Facebook-style `while(1);` prefix removed.");
  }

  const pass = repairPass(working);
  fixes.push(...pass.fixes);
  const text = pass.text.trim();

  if (!text) {
    return fail("Nothing was left after removing comments — there is no JSON in this input.");
  }

  try {
    JSON.parse(text);
    return ok({ text, fixes, valid: true });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return ok({
      text,
      fixes,
      valid: false,
      error: `Still not valid JSON after repair — ${detail}`,
    });
  }
}

/** Pretty-print a repaired document (2-space indent) or return it unchanged. */
export function formatRepaired(result: RepairResult): string {
  try {
    return JSON.stringify(JSON.parse(result.text), null, 2);
  } catch {
    return result.text;
  }
}
