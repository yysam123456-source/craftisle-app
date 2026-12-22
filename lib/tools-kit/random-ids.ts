/**
 * Identifier generators with real check digits: ISBN-10/13, UPC-A, EAN-8,
 * EAN-13, GTIN-14 and VIN (17 characters with the ISO 3779 check digit).
 *
 * Everything is seeded so a seed reproduces a list exactly, which makes the
 * output testable and lets a user re-generate the same fake data set for a
 * fixture.
 */

import { seededRandom } from "./csv-table";

export type IdFormat = "isbn10" | "isbn13" | "upc-a" | "ean8" | "ean13" | "gtin14";

export const ID_FORMAT_LABELS: { value: IdFormat; label: string }[] = [
  { value: "isbn10", label: "ISBN-10 (books)" },
  { value: "isbn13", label: "ISBN-13 (books, 978/979)" },
  { value: "upc-a", label: "UPC-A (12 digits, retail)" },
  { value: "ean8", label: "EAN-8 (8 digits)" },
  { value: "ean13", label: "EAN-13 (13 digits)" },
  { value: "gtin14", label: "GTIN-14 (14 digits, cases)" },
];

/** ISBN-10 check digit for the first nine digits; "X" when the remainder is 10. */
export function isbn10CheckDigit(first9: string): string {
  let sum = 0;
  for (let i = 0; i < 9; i += 1) sum += (10 - i) * Number(first9[i]);
  const rest = (11 - (sum % 11)) % 11;
  return rest === 10 ? "X" : String(rest);
}

export function isbn10IsValid(isbn: string): boolean {
  const clean = isbn.replace(/[-\s]/g, "").toUpperCase();
  if (!/^\d{9}[\dX]$/.test(clean)) return false;
  let sum = 0;
  for (let i = 0; i < 10; i += 1) {
    const digit = clean[i] === "X" ? 10 : Number(clean[i]);
    sum += (10 - i) * digit;
  }
  return sum % 11 === 0;
}

/** GS1 mod-10 check digit: weights alternate 3,1 starting from the rightmost body digit. */
export function gs1CheckDigit(body: string): string {
  let sum = 0;
  for (let i = 0; i < body.length; i += 1) {
    const fromRight = body.length - 1 - i;
    const digit = Number(body[i]);
    sum += fromRight % 2 === 0 ? digit * 3 : digit;
  }
  return String((10 - (sum % 10)) % 10);
}

export function gs1IsValid(code: string): boolean {
  const clean = code.replace(/[-\s]/g, "");
  if (!/^\d{8}$|^\d{12}$|^\d{13}$|^\d{14}$/.test(clean)) return false;
  const body = clean.slice(0, -1);
  return gs1CheckDigit(body) === clean.slice(-1);
}

/** VIN transliteration table (I, O and Q are never used in a VIN). */
const VIN_VALUES: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
};
const VIN_WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];
export const VIN_ALPHABET = "ABCDEFGHJKLMNPRSTUVWXYZ0123456789";

export function vinCheckDigit(vin: string): string {
  let sum = 0;
  for (let i = 0; i < 17; i += 1) {
    const ch = vin[i].toUpperCase();
    const value = /\d/.test(ch) ? Number(ch) : VIN_VALUES[ch];
    sum += value * VIN_WEIGHTS[i];
  }
  const rest = sum % 11;
  return rest === 10 ? "X" : String(rest);
}

export function vinIsValid(vin: string): boolean {
  const clean = vin.replace(/[-\s]/g, "").toUpperCase();
  if (clean.length !== 17 || /[IOQ]/.test(clean)) return false;
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(clean)) return false;
  return vinCheckDigit(clean) === clean[8];
}

/** Model years are encoded in position 10; this map is the 2010–2039 unwind. */
const YEAR_CODES = "ABCDEFGHJKLMNPRSTVWXY123456789";

function digits(random: () => number, count: number, first: string = "0"): string {
  let out = first;
  for (let i = 1; i < count; i += 1) out += Math.floor(random() * 10);
  return out;
}

/** Generate one identifier in the requested format. */
export function generateId(format: IdFormat, random: () => number): string {
  switch (format) {
    case "isbn10": {
      const body = digits(random, 9, String(1 + Math.floor(random() * 9)));
      return body + isbn10CheckDigit(body);
    }
    case "isbn13": {
      const prefix = random() < 0.8 ? "978" : "979";
      const body = prefix + digits(random, 9);
      return body + gs1CheckDigit(body);
    }
    case "upc-a": {
      const body = digits(random, 11, String(1 + Math.floor(random() * 9)));
      return body + gs1CheckDigit(body);
    }
    case "ean8": {
      const body = digits(random, 7, String(1 + Math.floor(random() * 9)));
      return body + gs1CheckDigit(body);
    }
    case "ean13": {
      const body = "978" + digits(random, 9);
      return body + gs1CheckDigit(body);
    }
    case "gtin14": {
      const body = digits(random, 13, String(1 + Math.floor(random() * 9)));
      return body + gs1CheckDigit(body);
    }
    default:
      return "";
  }
}

/** Group a clean ISBN for display: ISBN-13 as 978-… , ISBN-10 as X-… . */
export function hyphenateIsbn(value: string): string {
  if (value.length === 10) return `${value.slice(0, 1)}-${value.slice(1, 5)}-${value.slice(5, 9)}-${value.slice(9)}`;
  if (value.length === 13) return `${value.slice(0, 3)}-${value.slice(3, 4)}-${value.slice(4, 7)}-${value.slice(7, 12)}-${value.slice(12)}`;
  if (value.length === 12) return `${value.slice(0, 1)}-${value.slice(1, 6)}-${value.slice(6, 11)}-${value.slice(11)}`;
  if (value.length === 8) return `${value.slice(0, 4)}-${value.slice(4)}`;
  return value;
}

export function generateIds(
  format: IdFormat,
  count: number,
  seed: number,
  hyphenate: boolean,
): { values: string[]; seed: number } | { error: string } {
  if (!Number.isFinite(count) || count < 1) return { error: "Count must be a whole number of at least 1." };
  if (count > 500) return { error: "Keep the list at 500 values or fewer." };
  const random = seededRandom(seed);
  const values: string[] = [];
  const seen = new Set<string>();
  let guard = 0;
  while (values.length < Math.floor(count) && guard < count * 20) {
    guard += 1;
    const id = generateId(format, random);
    if (seen.has(id)) continue;
    seen.add(id);
    values.push(hyphenate ? hyphenateIsbn(id) : id);
  }
  return { values, seed };
}

/** Build a VIN: WMI, attributes, check digit at position 9, year code, plant, serial. */
export function generateVin(seed: number, yearRange: [number, number] = [1990, 2026]): string {
  const random = seededRandom(seed);
  const pick = (alphabet: string) => alphabet[Math.floor(random() * alphabet.length)];
  const wmi = pick("123456789ABCDEFGHJKLMNPRSTUVWXYZ") + pick(VIN_ALPHABET) + pick(VIN_ALPHABET);
  const vds = "";
  let body = wmi + "0" + vds; // position 9 filled below
  // Positions 4–8 describe the vehicle; position 9 is the check digit.
  while (body.length < 8) body += pick(VIN_ALPHABET);
  const [from, to] = yearRange;
  const span = Math.max(0, to - from);
  const year = from + Math.floor(random() * (span + 1));
  const yearCode = YEAR_CODES[(year - 2010 + 30) % 30];
  const plant = pick("ABCDEFGHJKLMNPRSTUVWXYZ");
  let serial = "";
  while (serial.length < 6) serial += pick("0123456789");
  const draft = body.slice(0, 8) + "0" + yearCode + plant + serial;
  const check = vinCheckDigit(draft);
  return draft.slice(0, 8) + check + draft.slice(9);
}

export function generateVins(
  count: number,
  seed: number,
  yearRange: [number, number],
): { values: string[]; seed: number } | { error: string } {
  if (!Number.isFinite(count) || count < 1) return { error: "Count must be a whole number of at least 1." };
  if (count > 200) return { error: "Keep the list at 200 values or fewer." };
  const values: string[] = [];
  for (let i = 0; i < Math.floor(count); i += 1) values.push(generateVin(seed + i * 7919, yearRange));
  return { values, seed };
}

/** Postal-code shapes per country; `#` is a digit, `A` a letter. */
export const POSTAL_COUNTRIES: { value: string; label: string; pattern: string; note: string }[] = [
  { value: "us", label: "United States", pattern: "#####", note: "ZIP, 5 digits" },
  { value: "us9", label: "United States (ZIP+4)", pattern: "#####-####", note: "ZIP+4" },
  { value: "ca", label: "Canada", pattern: "A#A #A#", note: "A1A 1A1" },
  { value: "uk", label: "United Kingdom", pattern: "AA# #AA", note: "Outward + inward" },
  { value: "de", label: "Germany", pattern: "#####", note: "5 digits" },
  { value: "fr", label: "France", pattern: "#####", note: "5 digits" },
  { value: "jp", label: "Japan", pattern: "###-####", note: "3 + 4 digits" },
  { value: "au", label: "Australia", pattern: "####", note: "4 digits" },
  { value: "nl", label: "Netherlands", pattern: "#### AA", note: "4 digits + 2 letters" },
];

const CANADA_FIRST = "ABCEGHJKLMNPRSTVXY";

export function generatePostalCode(country: string, random: () => number): string {
  const spec = POSTAL_COUNTRIES.find((c) => c.value === country) ?? POSTAL_COUNTRIES[0];
  const letter = () => "ABCDEFGHJKLMNPRSTUVWXYZ"[Math.floor(random() * 22)];
  let out = "";
  for (const ch of spec.pattern) {
    if (ch === "#") out += Math.floor(random() * 10);
    else if (ch === "A") out += country === "ca" && out.length === 0 ? CANADA_FIRST[Math.floor(random() * CANADA_FIRST.length)] : letter();
    else out += ch;
  }
  return out;
}

export function generatePostalCodes(country: string, count: number, seed: number): { values: string[]; note: string } | { error: string } {
  if (!Number.isFinite(count) || count < 1) return { error: "Count must be a whole number of at least 1." };
  if (count > 500) return { error: "Keep the list at 500 values or fewer." };
  const random = seededRandom(seed);
  const values: string[] = [];
  for (let i = 0; i < Math.floor(count); i += 1) values.push(generatePostalCode(country, random));
  const spec = POSTAL_COUNTRIES.find((c) => c.value === country) ?? POSTAL_COUNTRIES[0];
  return { values, note: `${spec.label} — ${spec.note}` };
}

/** Decimal degrees → `12°34'56.70"N` (seconds keep `precision` decimals). */
export function toDms(value: number, axis: "lat" | "lon", precision = 2): string {
  const hemisphere = axis === "lat" ? (value >= 0 ? "N" : "S") : value >= 0 ? "E" : "W";
  const abs = Math.abs(value);
  const degrees = Math.floor(abs);
  const minutesFloat = (abs - degrees) * 60;
  const minutes = Math.floor(minutesFloat);
  const seconds = (minutesFloat - minutes) * 60;
  return `${degrees}°${String(minutes).padStart(2, "0")}'${seconds.toFixed(precision).padStart(precision + 3, "0")}"${hemisphere}`;
}

export type LatRange = { min: number; max: number };
export type LonRange = { min: number; max: number };

export function generateCoordinates(
  count: number,
  seed: number,
  lat: LatRange,
  lon: LonRange,
  precision: number,
  dms: boolean,
): { values: string[] } | { error: string } {
  if (!Number.isFinite(count) || count < 1) return { error: "Count must be a whole number of at least 1." };
  if (count > 500) return { error: "Keep the list at 500 values or fewer." };
  if (!(lat.min >= -90 && lat.max <= 90 && lat.min <= lat.max)) {
    return { error: "Latitude bounds must sit between -90 and 90 with min no greater than max." };
  }
  if (!(lon.min >= -180 && lon.max <= 180 && lon.min <= lon.max)) {
    return { error: "Longitude bounds must sit between -180 and 180 with min no greater than max." };
  }
  const digitsCount = Math.min(Math.max(Math.floor(precision), 1), 8);
  const random = seededRandom(seed);
  const values: string[] = [];
  for (let i = 0; i < Math.floor(count); i += 1) {
    const la = lat.min + random() * (lat.max - lat.min);
    const lo = lon.min + random() * (lon.max - lon.min);
    if (dms) {
      values.push(`${toDms(la, "lat", 2)}, ${toDms(lo, "lon", 2)}`);
    } else {
      values.push(`${la.toFixed(digitsCount)}, ${lo.toFixed(digitsCount)}`);
    }
  }
  return { values };
}

export type DateFormat = "iso" | "iso-datetime" | "us" | "eu";

export const DATE_FORMAT_LABELS: { value: DateFormat; label: string }[] = [
  { value: "iso", label: "ISO date (2026-12-22)" },
  { value: "iso-datetime", label: "ISO date and time" },
  { value: "us", label: "US (12/22/2026)" },
  { value: "eu", label: "European (22/12/2026)" },
];

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatDate(date: Date, format: DateFormat): string {
  const y = date.getUTCFullYear();
  const m = pad(date.getUTCMonth() + 1);
  const d = pad(date.getUTCDate());
  const hh = pad(date.getUTCHours());
  const mm = pad(date.getUTCMinutes());
  switch (format) {
    case "iso-datetime":
      return `${y}-${m}-${d}T${hh}:${mm}`;
    case "us":
      return `${m}/${d}/${y}`;
    case "eu":
      return `${d}/${m}/${y}`;
    default:
      return `${y}-${m}-${d}`;
  }
}

export function generateDates(
  count: number,
  seed: number,
  from: string,
  to: string,
  format: DateFormat,
  withTime: boolean,
): { values: string[] } | { error: string } {
  if (!Number.isFinite(count) || count < 1) return { error: "Count must be a whole number of at least 1." };
  if (count > 500) return { error: "Keep the list at 500 values or fewer." };
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T23:59:59Z`);
  if (Number.isNaN(start)) return { error: `The start date "${from}" is not a valid date.` };
  if (Number.isNaN(end)) return { error: `The end date "${to}" is not a valid date.` };
  if (end < start) return { error: "The end date is before the start date." };
  const random = seededRandom(seed);
  const values: string[] = [];
  for (let i = 0; i < Math.floor(count); i += 1) {
    const span = withTime ? end - start : Math.floor((end - start) / 86_400_000) * 86_400_000;
    let stamp = start + Math.floor(random() * (span + 1));
    if (!withTime) stamp = Math.floor(stamp / 86_400_000) * 86_400_000;
    values.push(formatDate(new Date(stamp), withTime && format === "iso" ? "iso-datetime" : format));
  }
  values.sort();
  return { values };
}

export const ID_NOTES =
  "Check digits are computed, not random: every ISBN, GTIN and VIN this tool prints validates " +
  "against the same arithmetic a scanner uses. Values are fake but correctly formed.";
