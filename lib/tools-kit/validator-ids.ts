/**
 * Identifier checksums — pure structural validation, no database lookups.
 *
 * 🔴 Every function here checks FORMAT and CHECK DIGITS only. A valid checksum
 * does not mean the IMEI is real, the book exists, the person is who they say
 * they are, or the VIN belongs to an actual car. Those pages say so in the FAQ
 * and the result itself.
 */

import { fail, ok, type ToolOutcome } from "./types";

/** Luhn (mod 10) over a digit string. */
export function luhnCheck(digits: string): boolean {
  const values = digits.replace(/\s/g, "");
  if (!/^\d+$/.test(values) || values.length < 2) return false;
  let sum = 0;
  let double = false;
  for (let i = values.length - 1; i >= 0; i -= 1) {
    let digit = values.charCodeAt(i) - 48;
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

/** Compute the Luhn check digit for a payload (without the check digit). */
export function luhnCheckDigit(payload: string): number {
  const sum = luhnSumWithCheck(payload, 0);
  return (10 - (sum % 10)) % 10;
}

function luhnSumWithCheck(payload: string, check: number): number {
  const digits = payload.replace(/\s/g, "");
  let sum = 0;
  // The check digit is doubled when the payload length is odd.
  let double = digits.length % 2 === 1;
  for (let i = 0; i < digits.length; i += 1) {
    let digit = digits.charCodeAt(i) - 48;
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  sum += check;
  return sum;
}

// ---------------------------------------------------------------------------
// IMEI
// ---------------------------------------------------------------------------

export interface ImeiResult {
  value: string;
  valid: boolean;
  reason: string;
  checkDigit: number;
  expected: number;
}

export function validateImei(input: string): ToolOutcome<ImeiResult> {
  const value = (input || "").replace(/[\s-]/g, "");
  if (!value) return fail("Enter an IMEI first.");
  if (!/^\d{15}$/.test(value)) {
    return fail(`"${input}" is not 15 digits after removing spaces and dashes.`);
  }
  if (/^0{14}/.test(value)) {
    return ok({ value, valid: false, reason: "An all-zero IMEI is not a real identifier.", checkDigit: Number(value[14]), expected: luhnCheckDigit(value.slice(0, 14)) });
  }
  const expected = luhnCheckDigit(value.slice(0, 14));
  const checkDigit = Number(value[14]);
  const valid = expected === checkDigit;
  return ok({
    value,
    valid,
    reason: valid
      ? "15 digits and the Luhn check digit match."
      : `Luhn check digit should be ${expected}, found ${checkDigit}.`,
    checkDigit,
    expected,
  });
}

// ---------------------------------------------------------------------------
// ISBN
// ---------------------------------------------------------------------------

export interface IsbnResult {
  value: string;
  kind: "10" | "13" | null;
  valid: boolean;
  reason: string;
  converted?: string;
}

function isbn10CheckDigit(payload9: string): string {
  let sum = 0;
  for (let i = 0; i < 9; i += 1) sum += (Number(payload9[i]) || 0) * (10 - i);
  const remainder = (11 - (sum % 11)) % 11;
  return remainder === 10 ? "X" : String(remainder);
}

function isbn13CheckDigit(payload12: string): number {
  let sum = 0;
  for (let i = 0; i < 12; i += 1) sum += (Number(payload12[i]) || 0) * (i % 2 === 0 ? 1 : 3);
  return (10 - (sum % 10)) % 10;
}

export function validateIsbn(input: string): ToolOutcome<IsbnResult> {
  const value = (input || "").replace(/[\s-]/g, "").toUpperCase();
  if (!value) return fail("Enter an ISBN first.");

  if (/^\d{9}[\dX]$/.test(value)) {
    const payload = value.slice(0, 9);
    const expected = isbn10CheckDigit(payload);
    const valid = expected === value[9];
    const converted = `978${payload}${isbn13CheckDigit(`978${payload}`)}`;
    return ok({
      value,
      kind: "10",
      valid,
      reason: valid ? "ISBN-10 check digit matches." : `ISBN-10 check digit should be ${expected}.`,
      converted,
    });
  }

  if (/^\d{13}$/.test(value)) {
    const payload = value.slice(0, 12);
    const expected = isbn13CheckDigit(payload);
    const valid = expected === Number(value[12]);
    const converted = value.startsWith("978")
      ? `${value.slice(3, 12)}${isbn10CheckDigit(value.slice(3, 12))}`
      : undefined;
    return ok({
      value,
      kind: "13",
      valid,
      reason: valid ? "ISBN-13 check digit matches." : `ISBN-13 check digit should be ${expected}.`,
      converted,
    });
  }

  return fail("An ISBN must be 10 digits (last may be X) or 13 digits after removing spaces and dashes.");
}

// ---------------------------------------------------------------------------
// PRC resident ID (GB 11643)
// ---------------------------------------------------------------------------

const PRC_PROVINCES: Record<string, string> = {
  "11": "Beijing", "12": "Tianjin", "13": "Hebei", "14": "Shanxi", "15": "Inner Mongolia",
  "21": "Liaoning", "22": "Jilin", "23": "Heilongjiang",
  "31": "Shanghai", "32": "Jiangsu", "33": "Zhejiang", "34": "Anhui", "35": "Fujian",
  "36": "Jiangxi", "37": "Shandong",
  "41": "Henan", "42": "Hubei", "43": "Hunan", "44": "Guangdong", "45": "Guangxi", "46": "Hainan",
  "50": "Chongqing", "51": "Sichuan", "52": "Guizhou", "53": "Yunnan", "54": "Tibet",
  "61": "Shaanxi", "62": "Gansu", "63": "Qinghai", "64": "Ningxia", "65": "Xinjiang",
  "71": "Taiwan", "81": "Hong Kong", "82": "Macao", "91": "Foreign",
};

const PRC_WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
const PRC_CHECK = "10X98765432";

function validDate(yyyy: number, mm: number, dd: number): boolean {
  if (yyyy < 1900 || yyyy > new Date().getFullYear()) return false;
  if (mm < 1 || mm > 12) return false;
  const days = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mm - 1];
  const leap = (yyyy % 4 === 0 && yyyy % 100 !== 0) || yyyy % 400 === 0;
  return dd >= 1 && dd <= (mm === 2 && leap ? 29 : days);
}

export interface PrcIdResult {
  value: string;
  valid: boolean;
  reason: string;
  province?: string;
  birthDate?: string;
  sequence?: string;
  checkChar: string;
  expected: string;
  upgradedFrom15?: string;
}

export function validatePrcId(input: string): ToolOutcome<PrcIdResult> {
  const raw = (input || "").trim().toUpperCase();
  if (!raw) return fail("Enter a resident ID number first.");

  let value = raw;
  let upgradedFrom15: string | undefined;

  if (/^\d{15}$/.test(raw)) {
    const yy = Number(raw.slice(6, 8));
    const yyyy = 1900 + yy;
    const payload = `${raw.slice(0, 6)}${yyyy}${raw.slice(8)}`;
    value = `${payload}${PRC_CHECK[prcCheckIndex(payload)]}`;
    upgradedFrom15 = value;
  }

  if (!/^\d{17}[\dX]$/.test(value)) {
    return fail("A resident ID must be 15 digits (old format) or 18 characters (17 digits + check).");
  }

  const payload = value.slice(0, 17);
  const expected = PRC_CHECK[prcCheckIndex(payload)];
  const checkChar = value[17];
  const province = PRC_PROVINCES[value.slice(0, 2)] ?? "Unknown area code";
  const yyyy = Number(value.slice(6, 10));
  const mm = Number(value.slice(10, 12));
  const dd = Number(value.slice(12, 14));
  const birthDate = validDate(yyyy, mm, dd)
    ? `${value.slice(6, 10)}-${value.slice(10, 12)}-${value.slice(12, 14)}`
    : undefined;

  const reasons: string[] = [];
  if (province === "Unknown area code") reasons.push("the first two digits are not a known provincial code");
  if (!birthDate) reasons.push("the birth date is not a valid calendar date");
  const checksumOK = expected === checkChar;
  if (!checksumOK) reasons.push(`the MOD 11-2 check digit should be ${expected}`);

  return ok({
    value,
    valid: reasons.length === 0,
    reason: reasons.length === 0 ? "Format and MOD 11-2 check digit match." : reasons.join("; "),
    province,
    birthDate,
    sequence: value.slice(14, 17),
    checkChar,
    expected,
    ...(upgradedFrom15 ? { upgradedFrom15 } : {}),
  });
}

function prcCheckIndex(payload17: string): number {
  let sum = 0;
  for (let i = 0; i < 17; i += 1) sum += (Number(payload17[i]) || 0) * PRC_WEIGHTS[i];
  return sum % 11;
}

// ---------------------------------------------------------------------------
// VIN
// ---------------------------------------------------------------------------

const VIN_TRANSLITERATION: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9, S: 2,
  T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
};

const VIN_WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

const VIN_YEAR_CODES: Record<string, number> = {
  "1": 2001, "2": 2002, "3": 2003, "4": 2004, "5": 2005,
  "6": 2006, "7": 2007, "8": 2008, "9": 2009,
  A: 2010, B: 2011, C: 2012, D: 2013, E: 2014, F: 2015, G: 2016, H: 2017,
  J: 2018, K: 2019, L: 2020, M: 2021, N: 2022, P: 2023, R: 2024, S: 2025,
  T: 2026, V: 2027, W: 2028, X: 2029, Y: 2030,
};

export interface VinResult {
  value: string;
  valid: boolean;
  reason: string;
  checkChar: string;
  expected: string;
  year?: number;
}

export function validateVin(input: string): ToolOutcome<VinResult> {
  const value = (input || "").trim().toUpperCase();
  if (!value) return fail("Enter a VIN first.");
  if (value.length !== 17) return fail(`A VIN is exactly 17 characters; this one has ${value.length}.`);
  if (/[IOQ]/.test(value)) return fail("I, O and Q are never used in a VIN.");
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(value)) {
    return fail("The VIN contains a character outside the allowed alphabet (letters A–Z except I/O/Q, and digits).");
  }

  const checkChar = value[8];
  let sum = 0;
  const transliterated: string[] = [];
  for (let i = 0; i < 17; i += 1) {
    const ch = value[i];
    const numeric = VIN_TRANSLITERATION[ch] ?? Number(ch);
    transliterated.push(String(numeric));
    sum += numeric * VIN_WEIGHTS[i];
  }
  const remainder = sum % 11;
  const expected = remainder === 10 ? "X" : String(remainder);
  const year = VIN_YEAR_CODES[value[9]];

  return ok({
    value,
    valid: expected === checkChar,
    reason:
      expected === checkChar
        ? "The 9th-character check digit matches."
        : `The 9th character should be ${expected} for this VIN.`,
    checkChar,
    expected,
    ...(year ? { year } : {}),
  });
}

/** Shared batch helper used by all four validator pages. */
export function parseIdList(input: string): string[] {
  return input
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}
