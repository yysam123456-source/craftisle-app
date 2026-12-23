/**
 * Shared types for the in-browser tool kits (lib/tools-kit/*) and the five
 * UI shells (components/tools/shells/*).
 *
 * Design rules:
 *  - Everything here is plain TypeScript: no React, no DOM, no JSX, so the
 *    kits stay importable from unit tests and from node-side audit scripts.
 *  - Every user-visible failure travels through `ToolIssue.message` as a
 *    short, readable English sentence. We never use `console.error` as UI and
 *    we never render an empty result area.
 */

/** One row of a result table — `label` + `value`, optional `hint` for context. */
export type ResultRow = {
  label: string;
  value: string;
  hint?: string;
};

/** A single, human-readable problem. `path` points at the offending position. */
export type ToolIssue = {
  message: string;
  path?: string;
};

/** Result of a pure computation: either a value or a list of readable issues. */
export type ToolOutcome<T> = { ok: true; value: T } | { ok: false; issues: ToolIssue[] };

/** Field description consumed by `FieldCalcShell`. */
export type FieldSpec =
  | {
      kind: "number" | "date" | "text";
      key: string;
      label: string;
      placeholder?: string;
      min?: number;
      max?: number;
      step?: number;
      /** Optional helper text rendered under the input. */
      hint?: string;
    }
  | {
      kind: "select";
      key: string;
      label: string;
      options: { value: string; label: string }[];
      hint?: string;
    };

/**
 * Upload ceilings. These are local read limits, not server limits — a file is
 * only ever decoded with `File.arrayBuffer()` / `File.text()` in the browser.
 */
export const MAX_BYTES = {
  /** PDF inputs (pdf.js parsing). */
  pdf: 100 * 1024 * 1024,
  /** CSV / JSON / text inputs. */
  csv: 50 * 1024 * 1024,
  /** Images (canvas work). */
  image: 30 * 1024 * 1024,
  /** Plain text pasted or dropped into a textarea. */
  text: 10 * 1024 * 1024,
  /**
   * Audio inputs. Web Audio decodes to float32 stereo in memory, i.e. ~10 MB per
   * minute at 44.1 kHz, so 150 MB of MP3 is already close to a gigabyte decoded.
   */
  audio: 150 * 1024 * 1024,
} as const;

/** Build a successful outcome. */
export function ok<T>(value: T): ToolOutcome<T> {
  return { ok: true, value };
}

/** Build a failed outcome from a single message. */
export function fail<T = never>(message: string, path?: string): ToolOutcome<T> {
  const issue: ToolIssue = path ? { message, path } : { message };
  return { ok: false, issues: [issue] };
}

/** Build a failed outcome from many issues. */
export function failMany<T = never>(issues: ToolIssue[]): ToolOutcome<T> {
  if (issues.length === 0) {
    return { ok: false, issues: [{ message: "Something went wrong." }] };
  }
  return { ok: false, issues };
}

/** Type guard for the success branch. */
export function isOk<T>(outcome: ToolOutcome<T>): outcome is { ok: true; value: T } {
  return outcome.ok === true;
}
