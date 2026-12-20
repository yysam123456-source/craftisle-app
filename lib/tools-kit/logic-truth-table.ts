/**
 * Boolean expression parser and truth-table builder.
 *
 * Grammar (lowest precedence first):
 *   iff < implies (right associative) < or / xor < and < not < atom
 *
 * Limits that the page states: at most 8 variables (256 rows), variables are
 * single letters, and there are no quantifiers, predicates or arithmetic
 * comparisons — this is propositional logic only.
 */

import { fail, ok, type ToolOutcome } from "./types";

export type BoolAst =
  | { kind: "const"; value: boolean }
  | { kind: "var"; name: string }
  | { kind: "not"; value: BoolAst }
  | { kind: "bin"; op: "and" | "or" | "xor" | "implies" | "iff"; left: BoolAst; right: BoolAst };

export const MAX_VARIABLES = 8;

type TokenKind = "not" | "and" | "or" | "xor" | "implies" | "iff" | "lparen" | "rparen" | "var" | "const";

interface Token {
  kind: TokenKind;
  value: string;
  pos: number;
}

/** Human-readable operator list for the page copy. */
export const TOKEN_FUNCTIONS: { symbol: string; aliases: string; label: string }[] = [
  { symbol: "¬", aliases: "not ! ~", label: "NOT" },
  { symbol: "∧", aliases: "and & &&", label: "AND" },
  { symbol: "∨", aliases: "or | ||", label: "OR" },
  { symbol: "⊕", aliases: "xor ^", label: "XOR" },
  { symbol: "→", aliases: "implies -> =>", label: "IMPLIES" },
  { symbol: "↔", aliases: "iff <-> <=>", label: "IFF" },
];

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < source.length) {
    const ch = source[i];

    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    const rest = source.slice(i);

    if (rest.startsWith("<->") || rest.startsWith("<=>")) {
      tokens.push({ kind: "iff", value: "↔", pos: i });
      i += 3;
      continue;
    }
    if (rest.startsWith("->") || rest.startsWith("=>")) {
      tokens.push({ kind: "implies", value: "→", pos: i });
      i += 2;
      continue;
    }
    if (rest.startsWith("&&")) {
      tokens.push({ kind: "and", value: "∧", pos: i });
      i += 2;
      continue;
    }
    if (rest.startsWith("||")) {
      tokens.push({ kind: "or", value: "∨", pos: i });
      i += 2;
      continue;
    }

    if (ch === "↔" || ch === "⇔") {
      tokens.push({ kind: "iff", value: "↔", pos: i });
      i += 1;
      continue;
    }
    if (ch === "→" || ch === "⇒") {
      tokens.push({ kind: "implies", value: "→", pos: i });
      i += 1;
      continue;
    }
    if (ch === "∧") {
      tokens.push({ kind: "and", value: "∧", pos: i });
      i += 1;
      continue;
    }
    if (ch === "∨") {
      tokens.push({ kind: "or", value: "∨", pos: i });
      i += 1;
      continue;
    }
    if (ch === "⊕" || ch === "⊻") {
      tokens.push({ kind: "xor", value: "⊕", pos: i });
      i += 1;
      continue;
    }
    if (ch === "¬") {
      tokens.push({ kind: "not", value: "¬", pos: i });
      i += 1;
      continue;
    }
    if (ch === "&") {
      tokens.push({ kind: "and", value: "∧", pos: i });
      i += 1;
      continue;
    }
    if (ch === "|") {
      tokens.push({ kind: "or", value: "∨", pos: i });
      i += 1;
      continue;
    }
    if (ch === "!" || ch === "~") {
      tokens.push({ kind: "not", value: "¬", pos: i });
      i += 1;
      continue;
    }
    if (ch === "^") {
      tokens.push({ kind: "xor", value: "⊕", pos: i });
      i += 1;
      continue;
    }
    if (ch === "(") {
      tokens.push({ kind: "lparen", value: "(", pos: i });
      i += 1;
      continue;
    }
    if (ch === ")") {
      tokens.push({ kind: "rparen", value: ")", pos: i });
      i += 1;
      continue;
    }

    if (/[A-Za-z]/.test(ch)) {
      // Read the whole word so "and"/"xor" are recognised, then split runs of
      // single-letter variables like "pq" into two atoms.
      let end = i;
      while (end < source.length && /[A-Za-z]/.test(source[end])) end += 1;
      const word = source.slice(i, end).toLowerCase();

      if (word === "true" || word === "false") {
        tokens.push({ kind: "const", value: word === "true" ? "1" : "0", pos: i });
        i = end;
        continue;
      }
      if (word === "not") {
        tokens.push({ kind: "not", value: "¬", pos: i });
        i = end;
        continue;
      }
      if (word === "and") {
        tokens.push({ kind: "and", value: "∧", pos: i });
        i = end;
        continue;
      }
      if (word === "or") {
        tokens.push({ kind: "or", value: "∨", pos: i });
        i = end;
        continue;
      }
      if (word === "xor") {
        tokens.push({ kind: "xor", value: "⊕", pos: i });
        i = end;
        continue;
      }
      if (word === "implies") {
        tokens.push({ kind: "implies", value: "→", pos: i });
        i = end;
        continue;
      }
      if (word === "iff") {
        tokens.push({ kind: "iff", value: "↔", pos: i });
        i = end;
        continue;
      }

      // Otherwise each letter is its own variable.
      for (let k = i; k < end; k += 1) {
        tokens.push({ kind: "var", value: source[k], pos: k });
      }
      i = end;
      continue;
    }

    if (ch === "0" || ch === "1") {
      tokens.push({ kind: "const", value: ch, pos: i });
      i += 1;
      continue;
    }

    return tokens.concat({ kind: "var", value: `\u0000${ch}`, pos: i });
  }

  return tokens;
}

class ParseError extends Error {
  position: number;
  constructor(message: string, position: number) {
    super(message);
    this.position = position;
  }
}

/** Parse a Boolean expression into an AST plus the variables it mentions. */
export function parseBoolean(source: string): ToolOutcome<{ vars: string[]; ast: BoolAst }> {
  const text = (source || "").trim();
  if (!text) return fail("Enter a Boolean expression, for example p and (q or not r).");

  let tokens: Token[];
  try {
    tokens = tokenize(text);
  } catch {
    return fail("That expression could not be read.");
  }

  const bad = tokens.find((token) => token.kind === "var" && token.value.startsWith("\u0000"));
  if (bad) {
    return fail(`Unexpected character "${bad.value.slice(1)}" at position ${bad.pos + 1}.`);
  }
  if (tokens.length === 0) return fail("Enter a Boolean expression, for example p and (q or not r).");

  let index = 0;
  const variables: string[] = [];
  const remember = (name: string) => {
    if (!variables.includes(name)) variables.push(name);
  };

  const peek = () => tokens[index];

  const parseIff = (): BoolAst => {
    let left = parseImplies();
    while (peek()?.kind === "iff") {
      index += 1;
      left = { kind: "bin", op: "iff", left, right: parseImplies() };
    }
    return left;
  };

  const parseImplies = (): BoolAst => {
    const left = parseOr();
    if (peek()?.kind === "implies") {
      index += 1;
      return { kind: "bin", op: "implies", left, right: parseImplies() };
    }
    return left;
  };

  const parseOr = (): BoolAst => {
    let left = parseAnd();
    for (;;) {
      const token = peek();
      if (token?.kind === "or" || token?.kind === "xor") {
        index += 1;
        left = { kind: "bin", op: token.kind, left, right: parseAnd() };
        continue;
      }
      return left;
    }
  };

  const parseAnd = (): BoolAst => {
    let left = parseNot();
    while (peek()?.kind === "and") {
      index += 1;
      left = { kind: "bin", op: "and", left, right: parseNot() };
    }
    return left;
  };

  const parseNot = (): BoolAst => {
    if (peek()?.kind === "not") {
      index += 1;
      return { kind: "not", value: parseNot() };
    }
    return parseAtom();
  };

  const parseAtom = (): BoolAst => {
    const token = peek();
    if (!token) throw new ParseError("The expression ends unexpectedly.", text.length);
    if (token.kind === "lparen") {
      index += 1;
      const inner = parseIff();
      if (peek()?.kind !== "rparen") {
        throw new ParseError(`Missing ")" for the bracket opened at position ${token.pos + 1}.`, token.pos);
      }
      index += 1;
      return inner;
    }
    if (token.kind === "var") {
      index += 1;
      remember(token.value);
      return { kind: "var", name: token.value };
    }
    if (token.kind === "const") {
      index += 1;
      return { kind: "const", value: token.value === "1" };
    }
    throw new ParseError(`Unexpected "${token.value}" at position ${token.pos + 1}.`, token.pos);
  };

  try {
    const ast = parseIff();
    if (index < tokens.length) {
      const leftover = tokens[index];
      return fail(`Unexpected "${leftover.value}" at position ${leftover.pos + 1} — check the operator order.`);
    }
    if (variables.length > MAX_VARIABLES) {
      return fail(
        `That expression uses ${variables.length} variables. Truth tables here stop at ${MAX_VARIABLES} variables (256 rows).`
      );
    }
    return ok({ vars: variables, ast });
  } catch (error) {
    if (error instanceof ParseError) return fail(error.message);
    return fail("That expression could not be parsed.");
  }
}

/** Evaluate an AST against an assignment. */
export function evalAst(ast: BoolAst, env: Record<string, boolean>): boolean {
  switch (ast.kind) {
    case "const":
      return ast.value;
    case "var":
      return Boolean(env[ast.name]);
    case "not":
      return !evalAst(ast.value, env);
    case "bin": {
      const left = evalAst(ast.left, env);
      const right = evalAst(ast.right, env);
      switch (ast.op) {
        case "and":
          return left && right;
        case "or":
          return left || right;
        case "xor":
          return left !== right;
        case "implies":
          return !left || right;
        case "iff":
          return left === right;
        default:
          return false;
      }
    }
    default:
      return false;
  }
}

export interface TruthTableRow {
  assignment: boolean[];
  result: boolean;
}

/** Every combination, ordered like a binary counter (first variable slowest). */
export function buildTable(vars: string[], ast: BoolAst): TruthTableRow[] {
  const rows: TruthTableRow[] = [];
  const total = 1 << vars.length;
  for (let mask = total - 1; mask >= 0; mask -= 1) {
    const assignment = vars.map((_, bit) => Boolean((mask >> (vars.length - 1 - bit)) & 1));
    const env: Record<string, boolean> = {};
    vars.forEach((name, bit) => {
      env[name] = assignment[bit];
    });
    rows.push({ assignment, result: evalAst(ast, env) });
  }
  return rows;
}

/** Render the table as aligned plain text. */
export function renderTable(vars: string[], rows: TruthTableRow[], expression = "f"): string {
  const header = [...vars, expression];
  const cells = rows.map((row) => [...row.assignment.map((value) => (value ? "T" : "F")), row.result ? "T" : "F"]);
  const widths = header.map((title, index) => Math.max(title.length, ...cells.map((row) => row[index].length)));
  const line = (values: string[]) => values.map((value, index) => value.padEnd(widths[index])).join(" | ");
  const divider = widths.map((width) => "-".repeat(width)).join("-+-");
  return [line(header), divider, ...cells.map(line)].join("\n");
}

export type TableClassification = "tautology" | "contradiction" | "satisfiable";

/** Classify a finished table. */
export function classify(rows: TruthTableRow[]): TableClassification {
  if (rows.length === 0) return "satisfiable";
  const allTrue = rows.every((row) => row.result);
  if (allTrue) return "tautology";
  const allFalse = rows.every((row) => !row.result);
  if (allFalse) return "contradiction";
  return "satisfiable";
}
