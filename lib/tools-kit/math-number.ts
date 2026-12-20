/**
 * Integer, fraction and numeral-format helpers for the B2 maths tools.
 *
 * Precision policy (repeated in the page copy):
 *  - Factorisation, GCD/LCM, fractions, factorials and long division use exact
 *    integer arithmetic (`bigint` where the value can leave safe-integer range).
 *  - Significant figures and scientific notation work on the INPUT STRING, not
 *    on a parsed double, because `Number("1.230")` throws the trailing zero away
 *    and trailing zeros are exactly what sig-fig counting is about.
 */

import { fail, ok, type ToolOutcome } from "./types";

/** Trial division stays fast below this; above it we refuse rather than hang. */
export const MAX_FACTOR_N = 1e12;

// ---------------------------------------------------------------------------
// Integers
// ---------------------------------------------------------------------------

/** Greatest common divisor of two non-negative integers. */
export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    [x, y] = [y, x % y];
  }
  return x;
}

/** BigInt gcd — used by the exact fraction code. */
export function gcdBig(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    [x, y] = [y, x % y];
  }
  return x;
}

/** Least common multiple, or null when it would exceed 1e15. */
export function lcm(a: number, b: number): number | null {
  const x = Math.abs(Math.trunc(a));
  const y = Math.abs(Math.trunc(b));
  if (x === 0 || y === 0) return 0;
  const result = (x / gcd(x, y)) * y;
  if (!Number.isFinite(result) || result > 1e15) return null;
  return result;
}

/** Prime factorisation by trial division (6k ± 1). Returns null above 1e12. */
export function factorize(n: number): { p: number; e: number }[] | null {
  let value = Math.abs(Math.trunc(n));
  if (value < 2) return [];
  if (value > MAX_FACTOR_N) return null;

  const factors: { p: number; e: number }[] = [];

  const divide = (prime: number) => {
    let exponent = 0;
    while (value % prime === 0) {
      value /= prime;
      exponent += 1;
    }
    if (exponent > 0) factors.push({ p: prime, e: exponent });
  };

  divide(2);
  divide(3);
  for (let candidate = 5; candidate * candidate <= value; candidate += 6) {
    divide(candidate);
    divide(candidate + 2);
  }
  if (value > 1) factors.push({ p: value, e: 1 });
  return factors;
}

/** Primality by trial division (same loop as `factorize`). */
export function isPrime(n: number): boolean {
  const value = Math.trunc(n);
  if (value < 2) return false;
  if (value % 2 === 0) return value === 2;
  if (value % 3 === 0) return value === 3;
  for (let candidate = 5; candidate * candidate <= value; candidate += 6) {
    if (value % candidate === 0 || value % (candidate + 2) === 0) return false;
  }
  return true;
}

/** n! as a BigInt (exact). Refuses above 1000 to stay instant. */
export function factorial(n: number): bigint | null {
  const value = Math.trunc(n);
  if (value < 0 || value > 1000) return null;
  let result = 1n;
  for (let i = 2n; i <= BigInt(value); i += 1n) result *= i;
  return result;
}

/** P(n, r) = n! / (n-r)! as a BigInt. */
export function permutations(n: number, r: number): bigint | null {
  const nn = Math.trunc(n);
  const rr = Math.trunc(r);
  if (rr < 0 || nn < 0 || rr > nn || nn > 1000) return null;
  let result = 1n;
  for (let i = 0; i < rr; i += 1) result *= BigInt(nn - i);
  return result;
}

/** C(n, r) as a BigInt, multiplied and divided step by step to stay exact. */
export function combinations(n: number, r: number): bigint | null {
  const nn = Math.trunc(n);
  let rr = Math.trunc(r);
  if (rr < 0 || nn < 0 || rr > nn || nn > 1000) return null;
  rr = Math.min(rr, nn - rr);
  let result = 1n;
  for (let i = 1; i <= rr; i += 1) {
    result = (result * BigInt(nn - rr + i)) / BigInt(i);
  }
  return result;
}

// ---------------------------------------------------------------------------
// Fractions
// ---------------------------------------------------------------------------

export interface Fraction {
  n: bigint;
  d: bigint;
}

/** Reduce to lowest terms and keep the denominator positive. */
export function fractionReduce(f: Fraction): Fraction {
  let n = f.n;
  let d = f.d;
  if (d === 0n) return { n: 1n, d: 0n };
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  const divisor = gcdBig(n, d);
  if (divisor > 1n) {
    n /= divisor;
    d /= divisor;
  }
  return { n, d };
}

export type FractionOp = "+" | "-" | "*" | "/";

/** Exact fraction arithmetic. Division by zero returns { n: 1, d: 0 }. */
export function fractionOp(a: Fraction, b: Fraction, op: FractionOp): Fraction {
  switch (op) {
    case "+":
      return fractionReduce({ n: a.n * b.d + b.n * a.d, d: a.d * b.d });
    case "-":
      return fractionReduce({ n: a.n * b.d - b.n * a.d, d: a.d * b.d });
    case "*":
      return fractionReduce({ n: a.n * b.n, d: a.d * b.d });
    case "/":
      if (b.n === 0n) return { n: 1n, d: 0n };
      return fractionReduce({ n: a.n * b.d, d: a.d * b.n });
    default:
      return { n: 0n, d: 1n };
  }
}

/** Parse "3/4", "1.25", "-2 1/2" or "1 1/2" into an exact fraction. */
export function fractionFromText(text: string): ToolOutcome<Fraction> {
  const raw = (text || "").trim().replace(/\s+/g, " ");
  if (!raw) return fail("Enter a fraction or a decimal, for example 3/4 or 1.25.");

  const mixed = /^([+-]?\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(raw);
  if (mixed) {
    const whole = BigInt(mixed[1]);
    const numerator = BigInt(mixed[2]);
    const denominator = BigInt(mixed[3]);
    if (denominator === 0n) return fail("A fraction cannot have a zero denominator.");
    // One sign, applied once to the magnitude. `BigInt("-2")` is already -2, so
    // multiplying by a separate sign as well made "-2 1/2" come out as +3/2.
    const negative = mixed[1].startsWith("-");
    const magnitude = (negative ? -whole : whole) * denominator + numerator;
    return ok(fractionReduce({ n: negative ? -magnitude : magnitude, d: denominator }));
  }

  const slash = /^([+-]?\d+)\s*\/\s*([+-]?\d+)$/.exec(raw);
  if (slash) {
    const denominator = BigInt(slash[2]);
    if (denominator === 0n) return fail("A fraction cannot have a zero denominator.");
    return ok(fractionReduce({ n: BigInt(slash[1]), d: denominator }));
  }

  if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(raw)) {
    const negative = raw.startsWith("-");
    const unsigned = raw.replace(/^[+-]/, "");
    const [wholeText, fractionText = ""] = unsigned.split(".");
    const digits = fractionText.replace(/0+$/, "");
    const denominator = 10n ** BigInt(digits.length);
    const numerator = BigInt((wholeText || "0") + digits);
    return ok(fractionReduce({ n: negative ? -numerator : numerator, d: denominator }));
  }

  return fail(`"${raw}" is not a fraction or decimal. Use 3/4, 1.25 or 2 1/2.`);
}

/** Improper fraction → mixed number ("7/4" → 1 3/4). */
export function mixedFromImproper(f: Fraction): { whole: bigint; n: bigint; d: bigint } {
  const reduced = fractionReduce(f);
  const negative = reduced.n < 0n;
  const absN = negative ? -reduced.n : reduced.n;
  const whole = absN / reduced.d;
  const remainder = absN % reduced.d;
  return { whole: negative ? -whole : whole, n: remainder, d: reduced.d };
}

/** Decimal expansion of a fraction, truncated to `digits` places. */
export function fractionToDecimal(f: Fraction, digits = 10): string {
  if (f.d === 0n) return "undefined";
  const negative = f.n < 0n;
  const absN = negative ? -f.n : f.n;
  const whole = absN / f.d;
  let remainder = absN % f.d;

  if (remainder === 0n) return `${negative ? "-" : ""}${whole}`;

  let out = "";
  for (let i = 0; i < digits && remainder !== 0n; i += 1) {
    remainder *= 10n;
    out += (remainder / f.d).toString();
    remainder %= f.d;
  }
  if (out.length === 0) out = "0";
  return `${negative ? "-" : ""}${whole}.${out}`;
}

/** True when the fraction has a terminating decimal expansion. */
export function isTerminatingDecimal(f: Fraction): boolean {
  let d = fractionReduce(f).d;
  if (d === 0n) return false;
  while (d % 2n === 0n) d /= 2n;
  while (d % 5n === 0n) d /= 5n;
  return d === 1n;
}

// ---------------------------------------------------------------------------
// Significant figures
// ---------------------------------------------------------------------------

interface ParsedDecimal {
  negative: boolean;
  /** All digits with the decimal point removed, no leading zeros stripped. */
  digits: string;
  /** Power of ten applied to the integer formed by `digits`. */
  exponent: number;
}

/** Split a decimal / scientific string into an exact digit string. */
export function parseDecimalString(text: string): ParsedDecimal | null {
  const raw = (text || "").trim().replace(/,/g, "");
  const match = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(raw);
  if (!match) return null;
  const [, sign, intPart = "", fracPart = "", expPart] = match;
  if (!intPart && !fracPart) return null;
  const digits = `${intPart}${fracPart}`;
  if (!/^\d+$/.test(digits)) return null;
  const exponent = (expPart ? Number(expPart) : 0) - fracPart.length;
  return { negative: sign === "-", digits, exponent };
}

/**
 * Count significant figures.
 *
 * Rule (stated on the page): when a decimal point is present every digit from
 * the first non-zero onwards counts, including trailing zeros. Without a
 * decimal point, trailing zeros are not significant. Zero itself counts as 1.
 */
export function countSigFigs(text: string): number | null {
  const parsed = parseDecimalString(text);
  if (!parsed) return null;
  const hasPoint = (text || "").includes(".");
  const digits = parsed.digits;

  if (hasPoint) {
    const stripped = digits.replace(/^0+/, "");
    return stripped.length === 0 ? 1 : stripped.length;
  }
  const stripped = digits.replace(/^0+/, "").replace(/0+$/, "");
  return stripped.length === 0 ? 1 : stripped.length;
}

/** Round a value to `n` significant figures, keeping the trailing zeros. */
export function roundToSigFigs(text: string, n: number): string | null {
  if (!Number.isInteger(n) || n < 1 || n > 15) return null;
  const parsed = parseDecimalString(text);
  if (!parsed) return null;

  const digits = parsed.digits.replace(/^0+/, "");
  if (digits.length === 0) return "0";

  // Value = digits[0].digits[1..] x 10^(exponent + digits.length - 1)
  let sigDigits = digits;
  let exponentOfFirst = parsed.exponent + digits.length - 1;

  if (sigDigits.length > n) {
    const keep = sigDigits.slice(0, n);
    const nextDigit = sigDigits.charCodeAt(n) - 48;
    let rounded = BigInt(keep);
    if (nextDigit >= 5) rounded += 1n;
    sigDigits = rounded.toString();
    if (sigDigits.length > n) {
      // 999 -> 1000: drop the extra digit and shift the exponent.
      sigDigits = sigDigits.slice(0, n);
      exponentOfFirst += 1;
    }
  } else {
    sigDigits = sigDigits.padEnd(n, "0");
  }

  return `${parsed.negative ? "-" : ""}${formatSigDigits(sigDigits, exponentOfFirst)}`;
}

/** Render `sigDigits x 10^(exponentOfFirst - sigDigits.length + 1)` as a plain decimal. */
function formatSigDigits(sigDigits: string, exponentOfFirst: number): string {
  if (exponentOfFirst >= 0) {
    if (sigDigits.length <= exponentOfFirst + 1) {
      return sigDigits + "0".repeat(exponentOfFirst + 1 - sigDigits.length);
    }
    return `${sigDigits.slice(0, exponentOfFirst + 1)}.${sigDigits.slice(exponentOfFirst + 1)}`;
  }
  return `0.${"0".repeat(-exponentOfFirst - 1)}${sigDigits}`;
}

// ---------------------------------------------------------------------------
// Scientific notation
// ---------------------------------------------------------------------------

export interface ScientificForm {
  mantissa: string;
  exponent: number;
  /** "1.23 × 10^4" */
  display: string;
  /** "1.23e+4" */
  eNotation: string;
}

/** Format a number as m × 10^n with `digits` significant digits. */
export function toScientific(value: number, digits = 6): ScientificForm {
  const safeDigits = Math.max(1, Math.min(15, Math.trunc(digits)));
  if (!Number.isFinite(value)) {
    return { mantissa: "—", exponent: 0, display: "—", eNotation: "—" };
  }
  if (value === 0) {
    const mantissa = (0).toFixed(Math.max(0, safeDigits - 1));
    return { mantissa, exponent: 0, display: `${mantissa} × 10^0`, eNotation: `${mantissa}e+0` };
  }

  const exponential = value.toExponential(safeDigits - 1);
  const [mantissaRaw, expRaw] = exponential.split("e");
  const exponent = Number(expRaw);
  const sign = exponent < 0 ? "-" : "+";
  return {
    mantissa: mantissaRaw,
    exponent,
    display: `${mantissaRaw} × 10^${exponent}`,
    eNotation: `${mantissaRaw}e${sign}${Math.abs(exponent)}`,
  };
}

/** Parse a scientific / E-notation string without going through Number(). */
export function parseScientific(text: string): ToolOutcome<{ value: number; mantissa: string; exponent: number }> {
  const raw = (text || "").trim().replace(/\s|x|×/g, "");
  if (!raw) return fail("Enter a number in decimal or scientific notation.");
  const parsed = parseDecimalString(raw);
  if (!parsed) {
    return fail(`"${text}" is not a number. Use forms like 6.02e23, 6.02E+23 or 602000000000000000000000.`);
  }
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    return fail(`"${text}" is out of range for a double-precision number.`);
  }
  const digits = parsed.digits.replace(/^0+/, "") || "0";
  const exponent = parsed.exponent + digits.length - 1;
  const mantissa = digits.length > 1 ? `${digits[0]}.${digits.slice(1)}` : digits;
  return ok({ value, mantissa: parsed.negative ? `-${mantissa}` : mantissa, exponent });
}

// ---------------------------------------------------------------------------
// Chinese financial uppercase
// ---------------------------------------------------------------------------

const CN_DIGITS = ["零", "壹", "贰", "叁", "肆", "伍", "陆", "柒", "捌", "玖"];
const CN_UNITS = ["", "拾", "佰", "仟"];
const CN_SECTIONS = ["", "万", "亿"];

/** One 4-digit section ("1005" → "壹仟零伍"). */
function sectionToChinese(section: string): string {
  const digits = section.replace(/^0+/, "");
  if (!digits) return "";
  let out = "";
  let pendingZero = false;
  for (let i = 0; i < digits.length; i += 1) {
    const digit = digits.charCodeAt(i) - 48;
    const unit = CN_UNITS[digits.length - 1 - i];
    if (digit === 0) {
      pendingZero = true;
      continue;
    }
    if (pendingZero && out) out += CN_DIGITS[0];
    pendingZero = false;
    out += CN_DIGITS[digit] + unit;
  }
  return out;
}

/** Integer part in financial uppercase ("1234567" → "壹佰贰拾叁万肆仟伍佰陆拾柒"). */
function integerToChinese(intPart: string): string {
  const trimmed = intPart.replace(/^0+/, "");
  if (!trimmed) return CN_DIGITS[0];

  const sections: string[] = [];
  let rest = trimmed;
  while (rest.length > 0) {
    sections.unshift(rest.slice(-4));
    rest = rest.slice(0, -4);
  }

  let out = "";
  sections.forEach((section, index) => {
    const value = Number(section);
    if (value === 0) return;
    if (out && value < 1000) out += CN_DIGITS[0];
    out += sectionToChinese(section) + CN_SECTIONS[sections.length - 1 - index];
  });
  return out;
}

/**
 * Turn a CNY amount into the uppercase form used on Chinese invoices.
 *
 * Rules implemented (stated in the FAQ): continuous zeros collapse to one 零,
 * a zero section is skipped but forces a 零 in the next section when needed,
 * 元 is dropped when the whole part is zero, and 整 is appended when both 角 and
 * 分 are zero.
 */
export function chineseFinancialUppercase(text: string): ToolOutcome<string> {
  const raw = (text || "").trim().replace(/[,¥￥\s]/g, "");
  if (!raw) return fail("Enter an amount, for example 1234.56.");
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
    return fail(
      `"${text}" is not an amount with up to two decimals. Remove currency symbols, letters or extra decimal places.`
    );
  }

  const [intPart, fracPart = ""] = raw.split(".");
  if (intPart.replace(/^0+/, "").length > 12) {
    return fail("Amounts of 1 trillion (10^12) and above are out of range for this converter.");
  }

  const jiao = fracPart.length > 0 ? Number(fracPart[0]) : 0;
  const fen = fracPart.length > 1 ? Number(fracPart[1]) : 0;
  const hasIntegerPart = intPart.replace(/^0+/, "").length > 0;

  let out = "";
  if (hasIntegerPart) out += integerToChinese(intPart) + "元";

  if (jiao === 0 && fen === 0) {
    if (!hasIntegerPart) return fail("Zero has no uppercase form in this converter — enter an amount above 0.");
    return ok(`${out}整`);
  }

  if (jiao > 0) {
    out += `${CN_DIGITS[jiao]}角`;
  } else if (hasIntegerPart && fen > 0) {
    // 壹元零伍分 — the 角 digit is zero but something follows it.
    out += CN_DIGITS[0];
  }

  if (fen > 0) out += `${CN_DIGITS[fen]}分`;

  return ok(out);
}

// ---------------------------------------------------------------------------
// Long division
// ---------------------------------------------------------------------------

export interface DivisionStep {
  /** 1-based digit position being brought down. */
  position: number;
  /** The running value after bringing the next digit down. */
  current: bigint;
  quotientDigit: bigint;
  product: bigint;
  remainder: bigint;
}

export interface LongDivisionResult {
  dividend: bigint;
  divisor: bigint;
  quotient: bigint;
  remainder: bigint;
  steps: DivisionStep[];
  exact: boolean;
  /** Decimal expansion, at most `maxDecimals` digits. */
  decimal: string;
  decimalDigits: string;
}

/** Digit-by-digit long division with the running remainder recorded per step. */
export function longDivisionSteps(
  dividend: bigint,
  divisor: bigint,
  maxDecimals = 10
): ToolOutcome<LongDivisionResult> {
  if (divisor === 0n) return fail("Division by zero is undefined — pick a divisor above 0.");
  if (dividend < 0n || divisor < 0n) {
    return fail("This calculator takes non-negative whole numbers. Move the minus sign outside the division.");
  }

  const dividendDigits = dividend.toString();
  const steps: DivisionStep[] = [];
  let quotient = 0n;
  let remainder = 0n;

  for (let i = 0; i < dividendDigits.length; i += 1) {
    const current = remainder * 10n + BigInt(dividendDigits[i]);
    const quotientDigit = current / divisor;
    const product = quotientDigit * divisor;
    remainder = current - product;
    quotient = quotient * 10n + quotientDigit;
    steps.push({
      position: i + 1,
      current,
      quotientDigit,
      product,
      remainder,
    });
  }

  let decimal = "";
  let decimalRemainder = remainder;
  const digits: string[] = [];
  while (decimalRemainder !== 0n && digits.length < maxDecimals) {
    decimalRemainder *= 10n;
    const digit = decimalRemainder / divisor;
    decimalRemainder %= divisor;
    digits.push(digit.toString());
  }
  if (digits.length > 0) decimal = digits.join("");

  return ok({
    dividend,
    divisor,
    quotient,
    remainder,
    steps,
    exact: remainder === 0n,
    decimal,
    decimalDigits: digits.join(""),
  });
}

/** Pad a BigInt's digit count for display ("7" → "007" with width 3). */
export function padBigInt(value: bigint, width: number): string {
  return value.toString().padStart(width, "0");
}

/** Human-readable approximation of a huge BigInt ("123456... 400 digits"). */
export function bigIntSummary(value: bigint): { digits: number; scientific: string; full: string } {
  const full = value.toString();
  const digits = full.replace(/^-/, "").length;
  const head = full.replace(/^-/, "").slice(0, 6);
  const mantissa = head.length > 1 ? `${head[0]}.${head.slice(1)}` : head;
  const exponent = digits - 1;
  return {
    digits,
    scientific: `${full.startsWith("-") ? "-" : ""}${mantissa} × 10^${exponent}`,
    full,
  };
}
