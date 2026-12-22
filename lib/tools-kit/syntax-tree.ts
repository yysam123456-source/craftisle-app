/**
 * Expression syntax tree — a real Pratt parser for the arithmetic, comparison
 * and boolean expression language people actually type in spreadsheets, config
 * files and formulas.
 *
 * Precedence (low → high): || , && , == != , < <= > >= , + - , * / % , ^ , unary ! - + ,
 * then call and grouping. `^` is right-associative, the rest are left.
 *
 * Out of scope: assignment, ternaries, member access and string interpolation.
 * Those produce a named error instead of a surprising tree.
 */

import { escapeXml, lineNode, n2, rectNode, svgDoc, textNode, textWidth } from "./diagram-kit";
import { fail, ok, type ToolOutcome } from "./types";

export type AstNode =
  | { kind: "number"; value: string }
  | { kind: "string"; value: string }
  | { kind: "boolean"; value: string }
  | { kind: "identifier"; name: string }
  | { kind: "unary"; op: string; operand: AstNode }
  | { kind: "binary"; op: string; left: AstNode; right: AstNode }
  | { kind: "call"; callee: string; args: AstNode[] };

export const AST_SAMPLE = `(price * qty - discount) > 100 && tier != "free" || round(total, 2) >= limit`;

type Token = { type: "number" | "string" | "boolean" | "ident" | "op" | "punct"; value: string; at: number };

const OPERATORS = ["||", "&&", "==", "!=", "<=", ">=", "<", ">", "+", "-", "*", "/", "%", "^", "!", "=", "?", "&", "|"];

function tokenize(source: string): ToolOutcome<Token[]> {
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (/\d/.test(ch) || (ch === "." && /\d/.test(source[i + 1] ?? ""))) {
      let j = i;
      while (j < source.length && /[\d._]/.test(source[j])) j += 1;
      if (source[j] === "e" || source[j] === "E") {
        j += 1;
        if (source[j] === "+" || source[j] === "-") j += 1;
        while (j < source.length && /\d/.test(source[j])) j += 1;
      }
      tokens.push({ type: "number", value: source.slice(i, j), at: i });
      i = j;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let j = i + 1;
      let value = "";
      while (j < source.length && source[j] !== quote) {
        if (source[j] === "\\" && j + 1 < source.length) {
          value += source[j + 1];
          j += 2;
          continue;
        }
        value += source[j];
        j += 1;
      }
      if (j >= source.length) return fail(`The string starting at position ${i + 1} is never closed.`);
      tokens.push({ type: "string", value, at: i });
      i = j + 1;
      continue;
    }
    if (/[A-Za-z_$]/.test(ch)) {
      let j = i;
      while (j < source.length && /[A-Za-z0-9_$.]/.test(source[j])) j += 1;
      const word = source.slice(i, j);
      if (word === "true" || word === "false") tokens.push({ type: "boolean", value: word, at: i });
      else tokens.push({ type: "ident", value: word, at: i });
      i = j;
      continue;
    }
    if (ch === "(" || ch === ")" || ch === ",") {
      tokens.push({ type: "punct", value: ch, at: i });
      i += 1;
      continue;
    }
    const op = OPERATORS.find((candidate) => source.startsWith(candidate, i));
    if (op) {
      if (op === "=") return fail("Assignment is not supported — this page parses expressions only.", `position ${i + 1}`);
      if (op === "?") return fail("Ternaries are not supported; the tree would hide the branch structure.", `position ${i + 1}`);
      if (op === "&" || op === "|") return fail(`Use ${op}${op} for logical ${op === "&" ? "and" : "or"}.`, `position ${i + 1}`);
      tokens.push({ type: "op", value: op, at: i });
      i += op.length;
      continue;
    }
    return fail(`Unexpected character "${ch}".`, `position ${i + 1}`);
  }
  return ok(tokens);
}

const PRECEDENCE: Record<string, number> = {
  "||": 1,
  "&&": 2,
  "==": 3,
  "!=": 3,
  "<": 4,
  "<=": 4,
  ">": 4,
  ">=": 4,
  "+": 5,
  "-": 5,
  "*": 6,
  "/": 6,
  "%": 6,
  "^": 7,
};

const RIGHT_ASSOC = new Set(["^"]);

/** Parse an expression into an AST; every failure names a position. */
export function parseExpression(source: string): ToolOutcome<AstNode> {
  if (!source.trim()) return fail("Type an expression first.");
  const lexed = tokenize(source);
  if (!lexed.ok) return lexed;
  const tokens = lexed.value;
  let index = 0;

  const peek = (): Token | undefined => tokens[index];

  const parsePrimary = (): ToolOutcome<AstNode> => {
    const token = peek();
    if (!token) return fail("The expression ends early — an operand is missing.");
    if (token.type === "number") {
      index += 1;
      return ok({ kind: "number", value: token.value });
    }
    if (token.type === "string") {
      index += 1;
      return ok({ kind: "string", value: token.value });
    }
    if (token.type === "boolean") {
      index += 1;
      return ok({ kind: "boolean", value: token.value });
    }
    if (token.type === "ident") {
      index += 1;
      if (peek()?.value === "(") {
        index += 1;
        const args: AstNode[] = [];
        if (peek()?.value !== ")") {
          for (;;) {
            const arg = parseExpressionAt(0);
            if (!arg.ok) return arg;
            args.push(arg.value);
            if (peek()?.value === ",") {
              index += 1;
              continue;
            }
            break;
          }
        }
        if (peek()?.value !== ")") return fail(`The call to ${token.value} is missing a closing parenthesis.`);
        index += 1;
        return ok({ kind: "call", callee: token.value, args });
      }
      return ok({ kind: "identifier", name: token.value });
    }
    if (token.value === "(") {
      index += 1;
      const inner = parseExpressionAt(0);
      if (!inner.ok) return inner;
      if (peek()?.value !== ")") return fail("A parenthesis is never closed.", `position ${(peek()?.at ?? source.length) + 1}`);
      index += 1;
      return inner;
    }
    if (token.type === "op" && ["!", "-", "+"].includes(token.value)) {
      index += 1;
      const operand = parseExpressionAt(8);
      if (!operand.ok) return operand;
      return ok({ kind: "unary", op: token.value, operand: operand.value });
    }
    return fail(`Expected a value but found "${token.value}".`, `position ${token.at + 1}`);
  };

  const parseExpressionAt = (minPrecedence: number): ToolOutcome<AstNode> => {
    const leftResult = parsePrimary();
    if (!leftResult.ok) return leftResult;
    let left = leftResult.value;
    for (;;) {
      const token = peek();
      if (!token || token.type !== "op") break;
      const precedence = PRECEDENCE[token.value];
      if (precedence === undefined || precedence < minPrecedence) break;
      index += 1;
      const nextMin = RIGHT_ASSOC.has(token.value) ? precedence : precedence + 1;
      const rightResult = parseExpressionAt(nextMin);
      if (!rightResult.ok) return rightResult;
      left = { kind: "binary", op: token.value, left, right: rightResult.value };
    }
    return ok(left);
  };

  const result = parseExpressionAt(0);
  if (!result.ok) return result;
  if (index < tokens.length) {
    const token = tokens[index];
    return fail(`Unexpected "${token.value}" after a complete expression.`, `position ${token.at + 1}`);
  }
  return result;
}

/** Indented text rendering — the accessible equivalent of the picture. */
export function formatAst(node: AstNode, indent = 0): string {
  const pad = "  ".repeat(indent);
  switch (node.kind) {
    case "number":
      return `${pad}number ${node.value}`;
    case "string":
      return `${pad}string "${node.value}"`;
    case "boolean":
      return `${pad}boolean ${node.value}`;
    case "identifier":
      return `${pad}identifier ${node.name}`;
    case "unary":
      return [`${pad}unary ${node.op}`, formatAst(node.operand, indent + 1)].join("\n");
    case "binary":
      return [
        `${pad}binary ${node.op}`,
        formatAst(node.left, indent + 1),
        formatAst(node.right, indent + 1),
      ].join("\n");
    case "call":
      return [
        `${pad}call ${node.callee}(${node.args.length} args)`,
        ...node.args.map((arg) => formatAst(arg, indent + 1)),
      ].join("\n");
    default:
      return pad;
  }
}

export function astLabel(node: AstNode): string {
  switch (node.kind) {
    case "number":
    case "boolean":
      return node.value;
    case "string":
      return `"${node.value}"`;
    case "identifier":
      return node.name;
    case "unary":
      return `unary ${node.op}`;
    case "binary":
      return node.op;
    case "call":
      return `${node.callee}()`;
    default:
      return "?";
  }
}

export function astChildren(node: AstNode): AstNode[] {
  if (node.kind === "unary") return [node.operand];
  if (node.kind === "binary") return [node.left, node.right];
  if (node.kind === "call") return node.args;
  return [];
}

export function astDepth(node: AstNode): number {
  const children = astChildren(node);
  return children.length === 0 ? 1 : 1 + Math.max(...children.map(astDepth));
}

export function astNodeCount(node: AstNode): number {
  return 1 + astChildren(node).reduce((sum, child) => sum + astNodeCount(child), 0);
}

type Placed = { node: AstNode; x: number; y: number; w: number; depth: number };

export function layoutAst(root: AstNode): { placed: Placed[]; width: number; height: number } {
  const placed: Placed[] = [];
  const LEVEL = 62;
  let cursor = 26;

  const visit = (node: AstNode, depth: number): Placed => {
    const w = Math.max(58, textWidth(astLabel(node), 12) + 20);
    const children = astChildren(node);
    if (children.length === 0) {
      const box: Placed = { node, x: cursor, y: 26 + depth * LEVEL, w, depth };
      cursor += w + 12;
      placed.push(box);
      return box;
    }
    const kids = children.map((child) => visit(child, depth + 1));
    const left = Math.min(...kids.map((kid) => kid.x));
    const right = Math.max(...kids.map((kid) => kid.x + kid.w));
    const box: Placed = { node, x: Math.max(left, (left + right) / 2 - w / 2), y: 26 + depth * LEVEL, w, depth };
    placed.push(box);
    return box;
  };

  const rootBox = visit(root, 0);
  const width = Math.max(...placed.map((box) => box.x + box.w), rootBox.x + rootBox.w) + 30;
  const height = Math.max(...placed.map((box) => box.y)) + 60;
  return { placed, width, height };
}

export function renderAstSvg(root: AstNode, options: { title?: string } = {}): string {
  const { placed, width, height } = layoutAst(root);
  const byNode = new Map(placed.map((box) => [box.node, box]));
  const parts: string[] = [];

  for (const box of placed) {
    for (const child of astChildren(box.node)) {
      const target = byNode.get(child);
      if (!target) continue;
      const sx = box.x + box.w / 2;
      const sy = box.y + 22;
      const ex = target.x + target.w / 2;
      const ey = target.y;
      parts.push(
        `<path d="M ${n2(sx)} ${n2(sy)} L ${n2(sx)} ${n2((sy + ey) / 2)} L ${n2(ex)} ${n2((sy + ey) / 2)} L ${n2(ex)} ${n2(ey)}" fill="none" stroke="#94a3b8" stroke-width="1.2"/>`,
      );
    }
  }

  for (const box of placed) {
    const operator = box.node.kind === "binary" || box.node.kind === "unary";
    parts.push(
      rectNode(box.x, box.y, box.w, 24, {
        fill: operator ? "#e0e7ff" : box.node.kind === "call" ? "#dcfce7" : "#f8fafc",
        stroke: operator ? "#4338ca" : "#94a3b8",
        radius: 5,
      }),
    );
    parts.push(
      textNode(box.x + box.w / 2, box.y + 16, astLabel(box.node), {
        size: 12,
        anchor: "middle",
        weight: operator ? 600 : 400,
        family: operator ? "ui-monospace, SFMono-Regular, Menlo, monospace" : undefined,
      }),
    );
  }

  parts.push(
    textNode(16, height - 12, `${astNodeCount(root)} nodes · depth ${astDepth(root)} · operator precedence applied`, {
      size: 10,
      fill: "#6b7280",
    }),
  );

  return svgDoc(parts.join(""), {
    width: Math.round(width),
    height: Math.round(height),
    title: options.title ?? "Expression syntax tree",
  });
}

export const AST_NOTES =
  "The tree is built with a Pratt parser, so precedence is applied by the grammar rather than by guessing from " +
  "the text: `a + b * c` puts `*` below `+`, and `^` binds to the right.";

export const astEscape = (value: string) => escapeXml(value);

/** Count of each operator, used by the footnote. */
export function operatorCounts(root: AstNode): { op: string; count: number }[] {
  const counts = new Map<string, number>();
  const walk = (node: AstNode) => {
    if (node.kind === "binary" || node.kind === "unary") counts.set(node.op, (counts.get(node.op) ?? 0) + 1);
    astChildren(node).forEach(walk);
  };
  walk(root);
  return [...counts.entries()].map(([op, count]) => ({ op, count })).sort((a, b) => b.count - a.count);
}

export { lineNode };
