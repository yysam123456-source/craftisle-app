/**
 * Small analogue electronics maths: op-amp gain stages and first-order /
 * resonant filter response. Pure functions so the plot tool can sample them.
 */

export type AmpConfig = "non-inverting" | "inverting" | "buffer" | "difference";

export interface AmpInput {
  config: AmpConfig;
  /** Input resistor (Ω); ignored for a buffer. */
  r1: number;
  /** Feedback resistor (Ω); ignored for a buffer. */
  r2: number;
  /** Input voltage (V). For `difference`, the second input sits at 0 V. */
  vin: number;
}

export interface AmpResult {
  gain: number;
  vout: number;
  note: string;
}

/** Solve an ideal op-amp stage (infinite open-loop gain, no bandwidth limit). */
export function opAmpSolve(input: AmpInput): AmpResult {
  const { config, r1, r2, vin } = input;
  if (config === "buffer") {
    return { gain: 1, vout: vin, note: "电压跟随器：输出等于输入，用来隔离阻抗。" };
  }
  if (!(r1 > 0)) {
    return { gain: Number.NaN, vout: Number.NaN, note: "R1 必须大于 0。" };
  }
  if (config === "non-inverting") {
    const gain = 1 + r2 / r1;
    return { gain, vout: gain * vin, note: "同相放大：增益 = 1 + R2/R1，输入阻抗高。" };
  }
  if (config === "inverting") {
    const gain = -r2 / r1;
    return { gain, vout: gain * vin, note: "反相放大：增益 = −R2/R1，输出与输入反相。" };
  }
  const gain = r2 / r1;
  return { gain, vout: gain * vin, note: "差分放大（另一输入接地）：增益 = R2/R1。" };
}

/** −3 dB corner of a first-order RC / RL network, in Hz. */
export function cutoffHz(kind: FilterKind, parts: FilterParts): number {
  if (kind === "rc-low" || kind === "rc-high") {
    const { r, c } = parts;
    if (!(r > 0) || !(c > 0)) return Number.NaN;
    return 1 / (2 * Math.PI * r * c);
  }
  const { r, l } = parts;
  if (!(r > 0) || !(l > 0)) return Number.NaN;
  return r / (2 * Math.PI * l);
}

/** Resonant frequency of a series RLC network, in Hz. */
export function resonantHz(parts: FilterParts): number {
  const { l, c } = parts;
  if (!(l > 0) || !(c > 0)) return Number.NaN;
  return 1 / (2 * Math.PI * Math.sqrt(l * c));
}

export type FilterKind = "rc-low" | "rc-high" | "rl-low" | "rl-high" | "rlc-band";

export interface FilterParts {
  /** Resistance (Ω). */
  r: number;
  /** Capacitance (F). */
  c: number;
  /** Inductance (H). */
  l: number;
}

export interface Point {
  hz: number;
  /** Magnitude in dB. */
  db: number;
  /** Phase in degrees. */
  deg: number;
}

/** Transfer function H(jω) for the supported networks. */
export function response(kind: FilterKind, parts: FilterParts, hz: number): { re: number; im: number } {
  const w = 2 * Math.PI * hz;
  const { r, c, l } = parts;

  if (kind === "rc-low") {
    const d = 1 + (w * r * c) ** 2;
    return { re: 1 / d, im: -(w * r * c) / d };
  }
  if (kind === "rc-high") {
    const x = w * r * c;
    const d = 1 + x * x;
    return { re: (x * x) / d, im: x / d };
  }
  if (kind === "rl-low") {
    const x = w * l;
    const d = r * r + x * x;
    return { re: (r * r) / d, im: (-x * r) / d };
  }
  if (kind === "rl-high") {
    const x = w * l;
    const d = r * r + x * x;
    return { re: (x * x) / d, im: (x * r) / d };
  }
  // Series RLC, output across R: H = jωRC / (1 − ω²LC + jωRC)
  const a = w * r * c;
  const b = 1 - w * w * l * c;
  const den = b * b + a * a;
  if (den === 0) return { re: 0, im: 0 };
  return { re: (a * a) / den, im: (a * b) / den };
}

/** Sample a network logarithmically between two frequencies. */
export function sampleResponse(kind: FilterKind, parts: FilterParts, fMin: number, fMax: number, count = 240): Point[] {
  const points: Point[] = [];
  if (!(fMin > 0) || !(fMax > fMin) || count < 2) return points;
  const decades = Math.log10(fMax / fMin);

  for (let index = 0; index < count; index += 1) {
    const hz = fMin * 10 ** ((decades * index) / (count - 1));
    const { re, im } = response(kind, parts, hz);
    const magnitude = Math.hypot(re, im);
    points.push({
      hz,
      db: magnitude > 0 ? 20 * Math.log10(magnitude) : -240,
      deg: (Math.atan2(im, re) * 180) / Math.PI,
    });
  }
  return points;
}

/** Default span: a little over a decade either side of the interesting corner. */
export function defaultSpan(kind: FilterKind, parts: FilterParts): { fMin: number; fMax: number } {
  const centre = kind === "rlc-band" ? resonantHz(parts) : cutoffHz(kind, parts);
  if (!Number.isFinite(centre) || centre <= 0) return { fMin: 1, fMax: 1e6 };
  return { fMin: centre / 100, fMax: centre * 100 };
}

/** Decade gridlines inside a span, for the plot. */
export function decadeTicks(fMin: number, fMax: number): number[] {
  const ticks: number[] = [];
  if (!(fMin > 0) || !(fMax > fMin)) return ticks;
  const start = Math.ceil(Math.log10(fMin));
  const end = Math.floor(Math.log10(fMax));
  for (let exp = start; exp <= end; exp += 1) ticks.push(10 ** exp);
  return ticks;
}

/** Compact engineering notation: 1.2 kΩ, 4.7 µF, 3.3 mH, 12 kHz. */
export function eng(value: number, unit: string, digits = 3): string {
  if (!Number.isFinite(value)) return "—";
  if (value === 0) return `0 ${unit}`;
  const prefixes = [
    { exp: 9, symbol: "G" }, { exp: 6, symbol: "M" }, { exp: 3, symbol: "k" },
    { exp: 0, symbol: "" }, { exp: -3, symbol: "m" }, { exp: -6, symbol: "µ" },
    { exp: -9, symbol: "n" }, { exp: -12, symbol: "p" },
  ];
  const magnitude = Math.abs(value);
  const pick = prefixes.find((prefix) => magnitude >= 10 ** prefix.exp) ?? prefixes[prefixes.length - 1];
  const scaled = value / 10 ** pick.exp;
  const text = String(Number(scaled.toPrecision(digits)));
  return `${text} ${pick.symbol}${unit}`;
}
