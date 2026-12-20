/**
 * A deliberately small LaTeX → MathML converter.
 *
 * Scope is published as `LATEX_SUBSET` and repeated on the pages: fractions,
 * roots, super/subscripts, the Greek alphabet, the common operators, function
 * names, `\text{}`, delimiters and the `cases` / `pmatrix` / `bmatrix` /
 * `matrix` environments. There is no `\usepackage`, no macro definition and no
 * package dependency — anything unrecognised is emitted as visible text and
 * pushed onto `warnings` so the user can see exactly what was not converted.
 */

import { fail, ok, type ToolOutcome } from "./types";

/** Human-readable list shown on both LaTeX pages. */
export const LATEX_SUBSET: string[] = [
  "\\frac{}{}, \\dfrac{}{}, \\tfrac{}{}",
  "\\sqrt{}, \\sqrt[n]{}",
  "^ superscript, _ subscript (with or without braces)",
  "\\alpha … \\omega, \\Gamma … \\Omega, \\pi, \\theta, \\lambda, \\mu, \\sigma, \\phi",
  "\\cdot \\times \\div \\pm \\mp \\le \\ge \\ne \\approx \\equiv \\propto \\infty",
  "\\sum \\prod \\int \\oint \\partial \\nabla \\to \\Rightarrow \\leftrightarrow",
  "\\sin \\cos \\tan \\log \\ln \\exp \\lim \\max \\min \\det",
  "\\text{} \\mathrm{} \\mathbf{} \\operatorname{}",
  "\\left( \\right) \\left[ \\right] \\left\\{ \\right\\} \\left| \\right|",
  "\\begin{cases} \\begin{pmatrix} \\begin{bmatrix} \\begin{matrix} \\begin{aligned}",
];

const GREEK: Record<string, string> = {
  alpha: "α",
  beta: "β",
  gamma: "γ",
  delta: "δ",
  epsilon: "ϵ",
  varepsilon: "ε",
  zeta: "ζ",
  eta: "η",
  theta: "θ",
  vartheta: "ϑ",
  iota: "ι",
  kappa: "κ",
  lambda: "λ",
  mu: "μ",
  nu: "ν",
  xi: "ξ",
  omicron: "ο",
  pi: "π",
  varpi: "ϖ",
  rho: "ρ",
  sigma: "σ",
  tau: "τ",
  upsilon: "υ",
  phi: "ϕ",
  varphi: "φ",
  chi: "χ",
  psi: "ψ",
  omega: "ω",
  Gamma: "Γ",
  Delta: "Δ",
  Theta: "Θ",
  Lambda: "Λ",
  Xi: "Ξ",
  Pi: "Π",
  Sigma: "Σ",
  Phi: "Φ",
  Psi: "Ψ",
  Omega: "Ω",
};

const OPERATORS: Record<string, string> = {
  cdot: "⋅",
  times: "×",
  div: "÷",
  pm: "±",
  mp: "∓",
  le: "≤",
  leq: "≤",
  ge: "≥",
  geq: "≥",
  ne: "≠",
  neq: "≠",
  approx: "≈",
  equiv: "≡",
  propto: "∝",
  in: "∈",
  notin: "∉",
  subset: "⊂",
  subseteq: "⊆",
  cup: "∪",
  cap: "∩",
  forall: "∀",
  exists: "∃",
  to: "→",
  rightarrow: "→",
  leftarrow: "←",
  leftrightarrow: "↔",
  Rightarrow: "⇒",
  Leftarrow: "⇐",
  Leftrightarrow: "⇔",
  infty: "∞",
  partial: "∂",
  nabla: "∇",
  sum: "∑",
  prod: "∏",
  int: "∫",
  oint: "∮",
  ldots: "…",
  cdots: "⋯",
  degrees: "°",
  angle: "∠",
  perp: "⊥",
  parallel: "∥",
};

const FUNCTIONS = [
  "sin",
  "cos",
  "tan",
  "cot",
  "sec",
  "csc",
  "arcsin",
  "arccos",
  "arctan",
  "sinh",
  "cosh",
  "tanh",
  "log",
  "ln",
  "exp",
  "lim",
  "max",
  "min",
  "sup",
  "inf",
  "det",
  "gcd",
  "mod",
];

const ENVIRONMENTS = ["cases", "pmatrix", "bmatrix", "matrix", "vmatrix", "aligned"];

interface Token {
  kind: "cmd" | "char" | "lbrace" | "rbrace" | "sup" | "sub" | "amp" | "row" | "space";
  value: string;
}

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];

    if (/\s/.test(ch)) {
      // Whitespace is kept as a token rather than dropped, because \text{…}
      // must preserve it verbatim. Math mode skips space tokens (see
      // `skipSpaces`), so \frac {a} {b} still parses and x y still has no gap.
      let end = i;
      while (end < source.length && /\s/.test(source[end])) end += 1;
      tokens.push({ kind: "space", value: source.slice(i, end) });
      i = end;
      continue;
    }
    if (ch === "\\") {
      if (source[i + 1] === "\\") {
        tokens.push({ kind: "row", value: "\\\\" });
        i += 2;
        continue;
      }
      let end = i + 1;
      while (end < source.length && /[A-Za-z]/.test(source[end])) end += 1;
      const name = source.slice(i + 1, end);
      if (name.length === 0) {
        // Escaped single character: \{ \} \, \% etc.
        tokens.push({ kind: "cmd", value: source[end] ?? "" });
        i = end + 1;
        continue;
      }
      tokens.push({ kind: "cmd", value: name });
      i = end;
      continue;
    }
    if (ch === "{") {
      tokens.push({ kind: "lbrace", value: "{" });
      i += 1;
      continue;
    }
    if (ch === "}") {
      tokens.push({ kind: "rbrace", value: "}" });
      i += 1;
      continue;
    }
    if (ch === "^") {
      tokens.push({ kind: "sup", value: "^" });
      i += 1;
      continue;
    }
    if (ch === "_") {
      tokens.push({ kind: "sub", value: "_" });
      i += 1;
      continue;
    }
    if (ch === "&") {
      tokens.push({ kind: "amp", value: "&" });
      i += 1;
      continue;
    }
    tokens.push({ kind: "char", value: ch });
    i += 1;
  }
  return tokens;
}

function escapeMathml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Classify a plain character into the MathML token element it belongs to. */
function charElement(ch: string): string {
  if (/[0-9]/.test(ch)) return `<mn>${ch}</mn>`;
  if (/[A-Za-z]/.test(ch)) return `<mi>${ch}</mi>`;
  if (/[=+\-−<>×÷≤≥]/.test(ch)) return `<mo>${escapeMathml(ch)}</mo>`;
  if (/[,.;:!?]/.test(ch)) return `<mo>${escapeMathml(ch)}</mo>`;
  return `<mo>${escapeMathml(ch)}</mo>`;
}

interface RenderState {
  tokens: Token[];
  index: number;
  warnings: string[];
}

/** Advance past whitespace tokens. Math mode never renders a gap. */
function skipSpaces(state: RenderState): void {
  while (state.tokens[state.index]?.kind === "space") state.index += 1;
}

/** Render the tokens until one of the stop conditions is met. */
function renderSequence(state: RenderState, stopAtRbrace: boolean): string {
  const parts: string[] = [];

  while (state.index < state.tokens.length) {
    const token = state.tokens[state.index];

    if (token.kind === "space") {
      state.index += 1;
      continue;
    }
    if (token.kind === "rbrace") {
      if (stopAtRbrace) break;
      state.index += 1;
      continue;
    }
    if (token.kind === "amp" || token.kind === "row") break;

    const node = renderAtom(state);
    if (node) parts.push(node);
  }

  return parts.join("");
}

/** Render one atom, attaching any superscript / subscript that follows it. */
function renderAtom(state: RenderState): string {
  skipSpaces(state);
  const token = state.tokens[state.index];
  if (!token) return "";

  if (token.kind === "cmd" && (token.value === "begin" || token.value === "end")) {
    return renderEnvironment(state);
  }

  let base = renderBase(state);

  // Attach superscripts and subscripts (either order, or both).
  let sup: string | null = null;
  let sub: string | null = null;

  for (;;) {
    skipSpaces(state);
    const next = state.tokens[state.index];
    if (next?.kind === "sup") {
      state.index += 1;
      sup = renderScriptOperand(state);
      continue;
    }
    if (next?.kind === "sub") {
      state.index += 1;
      sub = renderScriptOperand(state);
      continue;
    }
    break;
  }

  if (sup !== null && sub !== null) {
    return `<msubsup><mrow>${base}</mrow><mrow>${sub}</mrow><mrow>${sup}</mrow></msubsup>`;
  }
  if (sup !== null) return `<msup><mrow>${base}</mrow><mrow>${sup}</mrow></msup>`;
  if (sub !== null) return `<msub><mrow>${base}</mrow><mrow>${sub}</mrow></msub>`;
  return base;
}

/** A script operand is either a braced group or a single token. */
function renderScriptOperand(state: RenderState): string {
  skipSpaces(state);
  const token = state.tokens[state.index];
  if (!token) return "";
  if (token.kind === "lbrace") {
    state.index += 1;
    const inner = renderSequence(state, true);
    if (state.tokens[state.index]?.kind === "rbrace") state.index += 1;
    return inner;
  }
  return renderAtom(state);
}

/** Render one braced argument (or the next atom when braces are omitted). */
function renderArgument(state: RenderState): string {
  skipSpaces(state);
  const token = state.tokens[state.index];
  if (!token) return "";
  if (token.kind === "lbrace") {
    state.index += 1;
    const inner = renderSequence(state, true);
    if (state.tokens[state.index]?.kind === "rbrace") state.index += 1;
    return inner;
  }
  return renderAtom(state);
}

function renderBase(state: RenderState): string {
  skipSpaces(state);
  const token = state.tokens[state.index];

  if (!token) return "";

  if (token.kind === "lbrace") {
    state.index += 1;
    const inner = renderSequence(state, true);
    if (state.tokens[state.index]?.kind === "rbrace") state.index += 1;
    return `<mrow>${inner}</mrow>`;
  }

  if (token.kind === "char") {
    state.index += 1;
    return charElement(token.value);
  }

  if (token.kind === "sup" || token.kind === "sub") {
    // A script with no base — render an empty base so the MathML stays valid.
    return "<mrow></mrow>";
  }

  if (token.kind === "cmd") {
    const name = token.value;
    state.index += 1;

    // Fractions
    if (name === "frac" || name === "dfrac" || name === "tfrac") {
      const numerator = renderArgument(state);
      const denominator = renderArgument(state);
      return `<mfrac><mrow>${numerator}</mrow><mrow>${denominator}</mrow></mfrac>`;
    }

    // Roots
    if (name === "sqrt") {
      skipSpaces(state);
      if (state.tokens[state.index]?.kind === "char" && state.tokens[state.index].value === "[") {
        state.index += 1;
        const indexParts: string[] = [];
        while (state.index < state.tokens.length) {
          skipSpaces(state);
          const current = state.tokens[state.index];
          if (!current) break;
          if (current.kind === "char" && current.value === "]") break;
          indexParts.push(renderAtom(state));
        }
        state.index += 1; // consume ]
        const radicand = renderArgument(state);
        return `<mroot><mrow>${radicand}</mrow><mrow>${indexParts.join("")}</mrow></mroot>`;
      }
      const radicand = renderArgument(state);
      return `<msqrt>${radicand}</msqrt>`;
    }

    // Text and font variants
    if (name === "text" || name === "textrm" || name === "mbox") {
      const inner = readRawGroup(state);
      return `<mtext>${escapeMathml(inner)}</mtext>`;
    }
    if (name === "mathrm" || name === "operatorname") {
      const inner = readRawGroup(state);
      return `<mi mathvariant="normal">${escapeMathml(inner)}</mi>`;
    }
    if (name === "mathbf" || name === "boldsymbol") {
      const inner = renderArgument(state);
      return `<mrow mathvariant="bold">${inner}</mrow>`;
    }

    // Delimiters
    if (name === "left" || name === "right") {
      skipSpaces(state);
      const next = state.tokens[state.index];
      if (!next) return "";
      state.index += 1;
      if (next.kind === "cmd" && next.value === "") {
        return "<mo>.</mo>";
      }
      if (next.kind === "cmd") {
        // \left\{ or \right\}
        return `<mo>${escapeMathml(next.value === "{" ? "{" : next.value === "}" ? "}" : next.value)}</mo>`;
      }
      const value = next.value === "." ? "" : next.value;
      return value ? `<mo stretchy="true">${escapeMathml(value)}</mo>` : "";
    }

    // Spacing commands are simply dropped.
    if (name === "," || name === ";" || name === ":" || name === "!" || name === "quad" || name === "qquad") {
      return "<mspace width=\"0.2em\"></mspace>";
    }

    if (GREEK[name]) return `<mi>${GREEK[name]}</mi>`;
    if (OPERATORS[name]) return `<mo>${OPERATORS[name]}</mo>`;
    if (FUNCTIONS.includes(name)) return `<mi>${name}</mi>`;

    // Unknown command — show it and tell the user.
    state.warnings.push(`\\${name}`);
    return `<mtext>\\${escapeMathml(name)}</mtext>`;
  }

  // Should not happen, but never loop forever.
  state.index += 1;
  return "";
}

/** Read the raw text of a braced group without interpreting it. */
function readRawGroup(state: RenderState): string {
  const token = state.tokens[state.index];
  if (!token || token.kind !== "lbrace") return "";
  state.index += 1;
  let depth = 1;
  let out = "";
  while (state.index < state.tokens.length) {
    const current = state.tokens[state.index];
    if (current.kind === "lbrace") depth += 1;
    if (current.kind === "rbrace") {
      depth -= 1;
      if (depth === 0) {
        state.index += 1;
        break;
      }
    }
    out += current.kind === "cmd" ? `\\${current.value}` : current.value;
    state.index += 1;
  }
  return out;
}

/** Render \begin{env} … \end{env} as an mtable with the right fences. */
function renderEnvironment(state: RenderState): string {
  const startToken = state.tokens[state.index];
  const isBegin = startToken.kind === "cmd" && startToken.value === "begin";
  state.index += 1;

  const nameRaw = readRawGroup(state);
  const name = nameRaw.trim();

  if (!isBegin) {
    state.warnings.push(`\\end{${name}}`);
    return "";
  }
  if (!ENVIRONMENTS.includes(name)) {
    state.warnings.push(`\\begin{${name}}`);
  }

  // Seed with one empty cell: the first & would otherwise "append" to index -1,
  // which sets a property instead of an element and silently drops the content.
  const rows: string[][] = [[""]];

  while (state.index < state.tokens.length) {
    skipSpaces(state);
    const token = state.tokens[state.index];
    if (!token) break;
    if (token.kind === "cmd" && token.value === "end") {
      state.index += 1;
      readRawGroup(state);
      break;
    }
    if (token.kind === "amp") {
      state.index += 1;
      rows[rows.length - 1].push("");
      continue;
    }
    if (token.kind === "row") {
      state.index += 1;
      rows.push([""]);
      continue;
    }
    const cell = renderAtom(state);
    const current = rows[rows.length - 1];
    current[current.length - 1] = (current[current.length - 1] ?? "") + cell;
  }

  const body = rows
    .filter((row) => row.some((cell) => cell !== ""))
    .map((row) => `<mtr>${row.map((cell) => `<mtd>${cell}</mtd>`).join("")}</mtr>`)
    .join("");

  const table = `<mtable>${body}</mtable>`;

  if (name === "pmatrix") return `<mrow><mo stretchy="true">(</mo>${table}<mo stretchy="true">)</mo></mrow>`;
  if (name === "bmatrix") return `<mrow><mo stretchy="true">[</mo>${table}<mo stretchy="true">]</mo></mrow>`;
  if (name === "vmatrix") return `<mrow><mo stretchy="true">|</mo>${table}<mo stretchy="true">|</mo></mrow>`;
  if (name === "cases") return `<mrow><mo stretchy="true">{</mo>${table}</mrow>`;
  return table;
}

export interface LatexResult {
  /** The inner MathML (the content of <math>). */
  mathml: string;
  /** Full element ready to paste into a page. */
  element: string;
  warnings: string[];
}

/** Convert a LaTeX snippet into MathML. */
export function latexToMathml(source: string): ToolOutcome<LatexResult> {
  const text = (source || "").trim();
  if (!text) return fail("Enter some LaTeX first, for example \\frac{a}{b}.");

  const state: RenderState = { tokens: tokenize(text), index: 0, warnings: [] };
  const mathml = renderSequence(state, false);

  const element =
    `<math xmlns="http://www.w3.org/1998/Math/MathML" display="block">` +
    `<mrow>${mathml}</mrow></math>`;

  return ok({ mathml, element, warnings: state.warnings });
}

/** Templates offered as one-click buttons in the Equation Editor. */
export const EQUATION_TEMPLATES: { id: string; label: string; latex: string }[] = [
  { id: "fraction", label: "Fraction", latex: "\\frac{a}{b}" },
  { id: "root", label: "Square root", latex: "\\sqrt{x}" },
  { id: "nth-root", label: "nth root", latex: "\\sqrt[n]{x}" },
  { id: "power", label: "Power", latex: "x^{2} + y^{2} = z^{2}" },
  { id: "subscript", label: "Subscript", latex: "a_{1} + a_{2} + \\ldots + a_{n}" },
  { id: "quadratic", label: "Quadratic formula", latex: "x = \\frac{-b \\pm \\sqrt{b^{2} - 4ac}}{2a}" },
  { id: "integral", label: "Integral", latex: "\\int_{a}^{b} f(x) \\, dx" },
  { id: "sum", label: "Summation", latex: "\\sum_{i=1}^{n} i^{2} = \\frac{n(n+1)(2n+1)}{6}" },
  { id: "matrix", label: "2 × 2 matrix", latex: "\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}" },
  { id: "cases", label: "Cases", latex: "|x| = \\begin{cases} x & x \\ge 0 \\\\ -x & x < 0 \\end{cases}" },
];
