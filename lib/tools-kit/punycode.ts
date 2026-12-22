/**
 * Punycode (RFC 3492) encode/decode for internationalised domain names.
 *
 * The browser `URL` parser already converts Unicode hostnames to their
 * `xn--` form, but it never converts them back — and neither does it expose
 * the per-label mapping that a domain owner wants to inspect. Keeping a small
 * self-contained implementation here means both directions work identically in
 * the browser, in Node and in unit tests, with no dependency to ship.
 */

const BASE = 36;
const TMIN = 1;
const TMAX = 26;
const SKEW = 38;
const DAMP = 700;
const INITIAL_BIAS = 72;
const INITIAL_N = 128;
const DELIMITER = "-";

function adapt(delta: number, numPoints: number, firstTime: boolean): number {
  let d = firstTime ? Math.floor(delta / DAMP) : delta >> 1;
  d += Math.floor(d / numPoints);
  let k = 0;
  while (d > ((BASE - TMIN) * TMAX) >> 1) {
    d = Math.floor(d / (BASE - TMIN));
    k += BASE;
  }
  return Math.floor(k + ((BASE - TMIN + 1) * d) / (d + SKEW));
}

function digitToChar(digit: number): string {
  return String.fromCharCode(digit < 26 ? 97 + digit : 22 + digit);
}

function charToDigit(code: number): number {
  if (code >= 48 && code <= 57) return code - 22;
  if (code >= 65 && code <= 90) return code - 65;
  if (code >= 97 && code <= 122) return code - 97;
  return BASE;
}

/** Encode one label ("münchen" → "mnchen-3ya"). */
export function punycodeEncodeLabel(input: string): string {
  const codePoints = Array.from(input).map((char) => char.codePointAt(0)!);
  const output: string[] = [];
  const basic = codePoints.filter((cp) => cp < 0x80);
  let handled = basic.length;
  if (basic.length > 0) output.push(String.fromCodePoint(...basic));

  let n = INITIAL_N;
  let delta = 0;
  let bias = INITIAL_BIAS;

  if (basic.length > 0 && handled < codePoints.length) output.push(DELIMITER);

  while (handled < codePoints.length) {
    let m = Infinity;
    for (const cp of codePoints) {
      if (cp >= n && cp < m) m = cp;
    }
    delta += (m - n) * (handled + 1);
    n = m;
    for (const cp of codePoints) {
      if (cp < n) delta += 1;
      if (cp === n) {
        let q = delta;
        for (let k = BASE; ; k += BASE) {
          const t = k <= bias ? TMIN : k >= bias + TMAX ? TMAX : k - bias;
          if (q < t) break;
          output.push(digitToChar(t + ((q - t) % (BASE - t))));
          q = Math.floor((q - t) / (BASE - t));
        }
        output.push(digitToChar(q));
        bias = adapt(delta, handled + 1, handled === basic.length);
        delta = 0;
        handled += 1;
      }
    }
    delta += 1;
    n += 1;
  }
  return output.join("");
}

/** Decode one label ("mnchen-3ya" → "münchen"). */
export function punycodeDecodeLabel(input: string): string {
  const output: number[] = [];
  const delimiter = input.lastIndexOf(DELIMITER);
  let start = 0;
  if (delimiter > 0) {
    for (const char of input.slice(0, delimiter)) {
      const cp = char.codePointAt(0)!;
      if (cp >= 0x80) throw new Error(`Non-ASCII in basic part: "${char}"`);
      output.push(cp);
    }
    start = delimiter + 1;
  }

  let n = INITIAL_N;
  let i = 0;
  let bias = INITIAL_BIAS;
  let position = start;

  while (position < input.length) {
    const oldI = i;
    let w = 1;
    for (let k = BASE; ; k += BASE) {
      if (position >= input.length) throw new Error("Truncated punycode label.");
      const digit = charToDigit(input.charCodeAt(position));
      position += 1;
      if (digit >= BASE) throw new Error("Invalid punycode digit.");
      i += digit * w;
      const t = k <= bias ? TMIN : k >= bias + TMAX ? TMAX : k - bias;
      if (digit < t) break;
      w *= BASE - t;
    }
    bias = adapt(i - oldI, output.length + 1, oldI === 0);
    n += Math.floor(i / (output.length + 1));
    i %= output.length + 1;
    if (i > output.length) throw new Error("Punycode overflow.");
    if (n > 0x10ffff) throw new Error("Punycode result is not a valid code point.");
    output.splice(i, 0, n);
    i += 1;
  }
  return String.fromCodePoint(...output);
}

export type DomainMapping = { unicode: string; ascii: string };

/** Encode a full domain: each non-ASCII label becomes `xn--…`. */
export function domainToAscii(domain: string): string {
  return domain
    .trim()
    .replace(/\.$/, "")
    .split(".")
    .map((label) => {
      if (!label) return label;
      // eslint-disable-next-line no-control-regex
      if (/^[\x00-\x7f]+$/.test(label)) return label.toLowerCase();
      return `xn--${punycodeEncodeLabel(label)}`;
    })
    .join(".");
}

/** Decode a full domain: every `xn--` label is turned back into Unicode. */
export function domainToUnicode(domain: string): string {
  return domain
    .trim()
    .replace(/\.$/, "")
    .split(".")
    .map((label) => {
      const lower = label.toLowerCase();
      if (!lower.startsWith("xn--")) return lower;
      return punycodeDecodeLabel(lower.slice(4));
    })
    .join(".");
}

/** Encode and decode at once so a page can show both directions. */
export function mapDomain(domain: string): DomainMapping {
  return { unicode: domainToUnicode(domain), ascii: domainToAscii(domain) };
}
