/**
 * A small expression parser/evaluator for the Scientific Calculator.
 *
 * Why hand-written: mathjs is ~700 KB and would dominate this tool's chunk for
 * a feature set we can cover in ~300 lines. Supported grammar:
 *
 *   expression := term (('+' | '-') term)*
 *   term       := unary (('*' | '/' | '%' | implicit) unary)*
 *   unary      := ('-' | '+') unary | power
 *   power      := postfix ('^' unary)?            // right associative
 *   postfix    := primary ('!')*
 *   primary    := number | constant | func '(' expression ')' | '(' expression ')'
 *
 * Errors always carry a character position ("Unexpected ')' at 7") instead of
 * a generic "Error", because that is the difference between a usable
 * calculator and an annoying one.
 */

export type AngleMode = "deg" | "rad";

export interface ExprError {
  message: string;
  /** 1-based character position in the original input. */
  position: number;
}

export type ExprResult =
  | { ok: true; value: number; normalized: string }
  | { ok: false; error: ExprError };

type TokenKind = "num" | "ident" | "op" | "lparen" | "rparen";

interface Token {
  kind: TokenKind;
  value: string;
  pos: number;
}

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
};

const FUNCTIONS: Record<string, (x: number, mode: AngleMode) => number> = {
  sin: (x, mode) => Math.sin(mode === "deg" ? toRadians(x) : x),
  cos: (x, mode) => Math.cos(mode === "deg" ? toRadians(x) : x),
  tan: (x, mode) => Math.tan(mode === "deg" ? toRadians(x) : x),
  asin: (x, mode) => fromRadians(Math.asin(x), mode),
  acos: (x, mode) => fromRadians(Math.acos(x), mode),
  atan: (x, mode) => fromRadians(Math.atan(x), mode),
  sinh: (x) => Math.sinh(x),
  cosh: (x) => Math.cosh(x),
  tanh: (x) => Math.tanh(x),
  log: (x) => Math.log10(x),
  log10: (x) => Math.log10(x),
  ln: (x) => Math.log(x),
  sqrt: (x) => Math.sqrt(x),
  cbrt: (x) => Math.cbrt(x),
  abs: (x) => Math.abs(x),
  exp: (x) => Math.exp(x),
  floor: (x) => Math.floor(x),
  ceil: (x) => Math.ceil(x),
  round: (x) => Math.round(x),
  sign: (x) => Math.sign(x),
};

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function fromRadians(radians: number, mode: AngleMode): number {
  return mode === "deg" ? (radians * 180) / Math.PI : radians;
}

/** Thrown internally when the token stream cannot be parsed. */
class ParseFailure extends Error {
  position: number;
  constructor(message: string, position: number) {
    super(message);
    this.position = position;
  }
}

/** Split the input into numbers, identifiers, operators and parentheses. */
function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  while (index < input.length) {
    const ch = input[index];

    if (/\s/.test(ch)) {
      index += 1;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      const start = index;
      let seenDot = false;
      while (index < input.length && /[0-9.]/.test(input[index])) {
        if (input[index] === ".") {
          if (seenDot) {
            throw new ParseFailure(`Unexpected '.' at ${index + 1}`, index + 1);
          }
          seenDot = true;
        }
        index += 1;
      }
      // Scientific notation: 1e3, 2.5E-4
      if (index < input.length && /[eE]/.test(input[index]) && index + 1 < input.length) {
        let lookahead = index + 1;
        if (/[+-]/.test(input[lookahead])) lookahead += 1;
        if (/[0-9]/.test(input[lookahead] ?? "")) {
          index = lookahead;
          while (index < input.length && /[0-9]/.test(input[index])) index += 1;
        }
      }
      const value = input.slice(start, index);
      if (value === "." || Number.isNaN(Number(value))) {
        throw new ParseFailure(`Invalid number "${value}" at ${start + 1}`, start + 1);
      }
      tokens.push({ kind: "num", value, pos: start });
      continue;
    }

    if (/[A-Za-z_]/.test(ch)) {
      const start = index;
      while (index < input.length && /[A-Za-z0-9_]/.test(input[index])) index += 1;
      tokens.push({ kind: "ident", value: input.slice(start, index).toLowerCase(), pos: start });
      continue;
    }

    if ("+-*/^%!".includes(ch)) {
      tokens.push({ kind: "op", value: ch, pos: index });
      index += 1;
      continue;
    }

    if (ch === "(") {
      tokens.push({ kind: "lparen", value: ch, pos: index });
      index += 1;
      continue;
    }

    if (ch === ")") {
      tokens.push({ kind: "rparen", value: ch, pos: index });
      index += 1;
      continue;
    }

    if (ch === "×") {
      tokens.push({ kind: "op", value: "*", pos: index });
      index += 1;
      continue;
    }
    if (ch === "÷") {
      tokens.push({ kind: "op", value: "/", pos: index });
      index += 1;
      continue;
    }

    throw new ParseFailure(`Unexpected character "${ch}" at ${index + 1}`, index + 1);
  }
  return tokens;
}

/** Recursive-descent parser that evaluates as it goes. */
class Parser {
  private tokens: Token[];
  private index = 0;
  constructor(tokens: Token[], private mode: AngleMode) {
    this.tokens = tokens;
  }

  private peek(): Token | undefined {
    return this.tokens[this.index];
  }

  private next(): Token {
    const token = this.tokens[this.index];
    if (!token) {
      throw new ParseFailure(
        `Unexpected end of expression at ${this.lastPosition() + 1}`,
        this.lastPosition() + 1
      );
    }
    this.index += 1;
    return token;
  }

  private lastPosition(): number {
    const previous = this.tokens[this.index - 1];
    return previous ? previous.pos + previous.value.length : 0;
  }

  parse(): number {
    const value = this.parseExpression();
    const leftover = this.peek();
    if (leftover) {
      throw new ParseFailure(
        `Unexpected "${leftover.value}" at ${leftover.pos + 1}`,
        leftover.pos + 1
      );
    }
    return value;
  }

  private parseExpression(): number {
    let left = this.parseTerm();
    for (;;) {
      const token = this.peek();
      if (!token || token.kind !== "op" || (token.value !== "+" && token.value !== "-")) break;
      this.next();
      const right = this.parseTerm();
      left = token.value === "+" ? left + right : left - right;
    }
    return left;
  }

  private parseTerm(): number {
    let left = this.parseUnary();
    for (;;) {
      const token = this.peek();
      if (token && token.kind === "op" && ["*", "/", "%"].includes(token.value)) {
        this.next();
        const right = this.parseUnary();
        if (token.value === "*") left *= right;
        else if (token.value === "/") {
          if (right === 0) {
            throw new ParseFailure(`Division by zero at ${token.pos + 1}`, token.pos + 1);
          }
          left /= right;
        } else {
          if (right === 0) {
            throw new ParseFailure(`Modulo by zero at ${token.pos + 1}`, token.pos + 1);
          }
          left %= right;
        }
        continue;
      }
      // Implicit multiplication: 2(3+4), 3pi, 2sin(30)
      if (token && (token.kind === "num" || token.kind === "ident" || token.kind === "lparen")) {
        const right = this.parseUnary();
        left *= right;
        continue;
      }
      break;
    }
    return left;
  }

  private parseUnary(): number {
    const token = this.peek();
    if (token && token.kind === "op" && (token.value === "-" || token.value === "+")) {
      this.next();
      const value = this.parseUnary();
      return token.value === "-" ? -value : value;
    }
    return this.parsePower();
  }

  private parsePower(): number {
    const base = this.parsePostfix();
    const token = this.peek();
    if (token && token.kind === "op" && token.value === "^") {
      this.next();
      const exponent = this.parseUnary(); // right associative, allows 2^-1
      return Math.pow(base, exponent);
    }
    return base;
  }

  private parsePostfix(): number {
    let value = this.parsePrimary();
    for (;;) {
      const token = this.peek();
      if (token && token.kind === "op" && token.value === "!") {
        this.next();
        value = factorial(value, token.pos + 1);
        continue;
      }
      break;
    }
    return value;
  }

  private parsePrimary(): number {
    const token = this.next();

    if (token.kind === "num") {
      return Number(token.value);
    }

    if (token.kind === "lparen") {
      const value = this.parseExpression();
      const closing = this.peek();
      if (!closing || closing.kind !== "rparen") {
        throw new ParseFailure(`Missing ')' at ${token.pos + 1}`, token.pos + 1);
      }
      this.next();
      return value;
    }

    if (token.kind === "ident") {
      const name = token.value;
      if (name in CONSTANTS) return CONSTANTS[name];
      const fn = FUNCTIONS[name];
      if (!fn) {
        throw new ParseFailure(`Unknown function or constant "${name}" at ${token.pos + 1}`, token.pos + 1);
      }
      const open = this.peek();
      if (!open || open.kind !== "lparen") {
        throw new ParseFailure(
          `"${name}" needs parentheses, e.g. ${name}(30) at ${token.pos + 1}`,
          token.pos + 1
        );
      }
      this.next();
      const argument = this.parseExpression();
      const close = this.peek();
      if (!close || close.kind !== "rparen") {
        throw new ParseFailure(`Missing ')' after ${name}( at ${token.pos + 1}`, token.pos + 1);
      }
      this.next();
      const result = fn(argument, this.mode);
      if (Number.isNaN(result)) {
        throw new ParseFailure(
          `${name}(${formatValue(argument)}) is undefined at ${token.pos + 1}`,
          token.pos + 1
        );
      }
      return result;
    }

    throw new ParseFailure(`Unexpected "${token.value}" at ${token.pos + 1}`, token.pos + 1);
  }
}

/** Integer factorial with a readable failure for negative / huge inputs. */
function factorial(value: number, position: number): number {
  if (!Number.isInteger(value) || value < 0) {
    throw new ParseFailure(`Factorial needs a whole number that is not negative at ${position}`, position);
  }
  if (value > 170) {
    throw new ParseFailure(`Factorial above 170! overflows a double at ${position}`, position);
  }
  let result = 1;
  for (let i = 2; i <= value; i += 1) result *= i;
  return result;
}

/** Compact, readable number output (no floating-point noise). */
export function formatValue(value: number): string {
  if (!Number.isFinite(value)) return "not a number";
  if (Number.isInteger(value) && Math.abs(value) < 1e15) return String(value);
  const rounded = Number(value.toPrecision(12));
  if (Number.isInteger(rounded) && Math.abs(rounded) < 1e15) return String(rounded);
  return String(rounded);
}

/** Append the missing closing parentheses so "2*(3+4" still evaluates. */
export function autoCloseParens(input: string): string {
  let depth = 0;
  for (const ch of input) {
    if (ch === "(") depth += 1;
    else if (ch === ")") depth -= 1;
  }
  return depth > 0 ? input + ")".repeat(depth) : input;
}

/**
 * Evaluate an expression.
 *
 * @param input raw user input, e.g. `sqrt(16) + 3!`
 * @param options angle mode for the trig functions
 */
export function evaluate(input: string, options: { angleMode?: AngleMode } = {}): ExprResult {
  const mode: AngleMode = options.angleMode === "deg" ? "deg" : "rad";
  const raw = (input || "").trim();
  if (!raw) {
    return { ok: false, error: { message: "Enter an expression, e.g. 2 * (3 + 4)", position: 1 } };
  }

  const repaired = autoCloseParens(raw);

  try {
    const tokens = tokenize(repaired);
    if (tokens.length === 0) {
      return { ok: false, error: { message: "Enter an expression, e.g. 2 * (3 + 4)", position: 1 } };
    }
    const parser = new Parser(tokens, mode);
    const value = parser.parse();
    if (!Number.isFinite(value)) {
      return {
        ok: false,
        error: {
          message: "The result is not a finite number — check for overflow or a division by zero.",
          position: 1,
        },
      };
    }
    return { ok: true, value, normalized: repaired };
  } catch (error) {
    if (error instanceof ParseFailure) {
      return { ok: false, error: { message: error.message, position: error.position } };
    }
    return {
      ok: false,
      error: { message: "This expression could not be evaluated.", position: 1 },
    };
  }
}
