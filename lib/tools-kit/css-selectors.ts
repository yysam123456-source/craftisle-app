/**
 * Simplified CSS specificity scoring.
 *
 * Follows the familiar (ID, CLASS, TYPE) triple and the modern rules for
 * :where() (zero), :is() and :has() (maximum of their arguments). It is not a
 * full CSS parser: nesting, @scope and complex pseudo-class arguments are out
 * of scope and are reported rather than guessed.
 */

import { fail, ok, type ToolOutcome } from "./types";

export interface Specificity {
  selector: string;
  id: number;
  class: number;
  type: number;
  /** Human-readable tuple, e.g. (0, 1, 1). */
  tuple: string;
}

function topLevelCommas(input: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of input) {
    if (char === "(" || char === "[") depth += 1;
    if (char === ")" || char === "]") depth -= 1;
    if (char === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  parts.push(current.trim());
  return parts.filter(Boolean);
}

/** Score a single selector (a comma list takes the maximum of its branches). */
export function specificity(selector: string): ToolOutcome<Specificity> {
  const text = selector.trim();
  if (!text) return fail("Paste at least one CSS selector.");
  if (/@scope|:nth-child\s*\([^)]*\bof\b/i.test(text)) {
    return fail("Nested @scope and :nth-child(… of …) are not supported by this simplified scorer.");
  }
  const branches = topLevelCommas(text);
  let best = { id: 0, class: 0, type: 0 };
  for (const branch of branches) {
    const score = scoreBranch(branch);
    if (
      score.id > best.id ||
      (score.id === best.id && score.class > best.class) ||
      (score.id === best.id && score.class === best.class && score.type > best.type)
    ) {
      best = score;
    }
  }
  return ok({
    selector: text,
    ...best,
    tuple: `(${best.id}, ${best.class}, ${best.type})`,
  });
}

interface FunctionalPseudo {
  name: string;
  args: string;
  start: number;
  end: number;
}

/** Find functional pseudos with balanced parentheses, including nesting. */
function findFunctionalPseudos(text: string): FunctionalPseudo[] {
  const found: FunctionalPseudo[] = [];
  const pattern = /:(is|where|has|not)\s*\(/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    let depth = 1;
    let end = pattern.lastIndex;
    while (end < text.length && depth > 0) {
      if (text[end] === "(") depth += 1;
      if (text[end] === ")") depth -= 1;
      end += 1;
    }
    if (depth !== 0) continue;
    found.push({
      name: match[1],
      args: text.slice(pattern.lastIndex, end - 1),
      start: match.index,
      end,
    });
    pattern.lastIndex = end;
  }
  return found;
}

function scoreBranch(branch: string): { id: number; class: number; type: number } {
  let id = 0;
  let className = 0;
  let type = 0;
  // Attribute contents are replaced first so `[id="x"]` scores as one class
  // and the `id=` text inside it cannot become a type token.
  let work = branch.replace(/\[[^\]]*\]/g, " [attr] ");
  const pseudos = findFunctionalPseudos(work);
  for (const pseudo of pseudos.slice().reverse()) {
    if (pseudo.name !== "where") {
      const nested = topLevelCommas(pseudo.args).map((arg) => scoreBranch(arg));
      // The spec takes the highest-scoring ARGUMENT, not the per-column max:
      // :has(div, .c) is (0,1,0), not (0,1,1).
      const max = nested.reduce((acc, item) =>
        item.id > acc.id ||
        (item.id === acc.id && item.class > acc.class) ||
        (item.id === acc.id && item.class === acc.class && item.type > acc.type)
          ? item
          : acc,
        { id: 0, class: 0, type: 0 }
      );
      id += max.id;
      className += max.class;
      type += max.type;
    }
    work = work.slice(0, pseudo.start) + " " + work.slice(pseudo.end);
  }

  id += (work.match(/#[\w-]+/g) ?? []).length;
  className += (work.match(/\.[\w-]+/g) ?? []).length;
  className += (work.match(/\[attr\]/g) ?? []).length;
  className += (work.match(/:(?!:)[\w-]+/g) ?? []).filter((pseudo) => !/^:(?:is|where|has|not|root|scope)$/.test(pseudo)).length;

  for (const token of work.split(/[\s>+~]+/).filter(Boolean)) {
    const beforeModifiers = token.split(/[#.:\[]/)[0];
    if (/^[a-zA-Z][\w-]*$/.test(beforeModifiers)) type += 1;
  }
  return { id, class: className, type };
}

/** Score a list and sort by descending specificity, preserving ties. */
export function compareSpecificities(list: string[]): ToolOutcome<Specificity[]> {
  const results: Specificity[] = [];
  for (const selector of list) {
    const outcome = specificity(selector);
    if (!outcome.ok) return outcome;
    results.push(outcome.value);
  }
  if (results.length === 0) return fail("Paste at least one selector.");
  return ok(
    results.sort((a, b) => b.id - a.id || b.class - a.class || b.type - a.type)
  );
}
