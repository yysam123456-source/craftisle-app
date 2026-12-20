/**
 * Small, dependency-free formatting helpers shared by every tool kit.
 *
 * No locale tables, no Intl caching, no date-fns: everything is plain
 * arithmetic so the helpers stay tiny and deterministic across time zones.
 */

/** Parse a user string as a finite number. Empty / invalid input yields `NaN`. */
export function num(value: string | number | null | undefined, fallback = Number.NaN): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : fallback;
  if (value === null || value === undefined) return fallback;
  const trimmed = String(value).trim().replace(/,/g, "");
  if (trimmed === "") return fallback;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** Round to `digits` decimals and drop trailing zeros ("1.50" → "1.5"). */
export function fmt(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return "—";
  const fixed = n.toFixed(digits);
  if (!fixed.includes(".")) return fixed;
  return fixed.replace(/\.?0+$/, "");
}

/** Thousands-separated fixed decimals ("1234.5" → "1,234.50"). */
export function fmtGrouped(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return "—";
  const fixed = Math.abs(n).toFixed(digits);
  const [intPart, decPart] = fixed.split(".");
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const sign = n < 0 ? "-" : "";
  return decPart ? `${sign}${grouped}.${decPart}` : `${sign}${grouped}`;
}

/** Zero-pad a number to `width` characters. */
export function pad(n: number, width = 2): string {
  return String(Math.abs(Math.trunc(n))).padStart(width, "0");
}

/** Human-readable byte size ("1.5 MB"). Uses 1024-based units. */
export function fmtBytes(bytes: number, digits = 1): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${fmt(value, digits)} ${units[unit]}`;
}

/** Format a Date as an ISO calendar day using UTC (never the local time zone). */
export function toIsoDate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** Pluralise a simple English noun ("1 day" / "3 days"). */
export function plural(count: number, singular: string, pluralForm?: string): string {
  const word = Math.abs(count) === 1 ? singular : pluralForm ?? `${singular}s`;
  return `${count} ${word}`;
}

/** Truncate a long string for display, keeping the total length bounded. */
export function ellipsis(text: string, max = 80): string {
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1))}…`;
}

/** Clamp a number into [min, max]. */
export function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}
