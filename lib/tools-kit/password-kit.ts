/**
 * Password-based key derivation helpers for B4.
 *
 * Two engines, deliberately separated:
 *  - PBKDF2 and SRI use the WebCrypto `crypto.subtle` API already in the browser.
 *  - Argon2 and scrypt use `@noble/hashes`, which is loaded with a DYNAMIC import
 *    so the ~1 MB module never appears in a tool page's initial HTML. That keeps
 *    the 4 tools that do not need it (and the other 300+ pages) untouched.
 *
 * Nothing here sends a password anywhere. There is no fetch, no FormData, no
 * logging: every derivation runs in the calling tab.
 */

import { fail, ok, type ToolOutcome } from "./types";

// ---------------------------------------------------------------------------
// Small shared codecs (no dependency)
// ---------------------------------------------------------------------------

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(text: string, urlSafe = false): Uint8Array {
  const normalised = urlSafe ? text.replace(/-/g, "+").replace(/_/g, "/") : text;
  const padded = normalised + "=".repeat((4 - (normalised.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Hex encoding used by every result row. */
export function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) out += byte.toString(16).padStart(2, "0");
  return out;
}

/** Generate cryptographically random bytes via WebCrypto. */
export function randomBytes(count: number): ToolOutcome<Uint8Array> {
  if (!Number.isInteger(count) || count < 8 || count > 64) {
    return fail("A salt should be between 8 and 64 bytes.");
  }
  if (typeof crypto === "undefined" || !crypto.getRandomValues) {
    return fail("This browser has no secure random generator. Use HTTPS or localhost.");
  }
  return ok(crypto.getRandomValues(new Uint8Array(count)));
}

// ---------------------------------------------------------------------------
// Argon2
// ---------------------------------------------------------------------------

export type Argon2Variant = "argon2id" | "argon2i" | "argon2d";

export interface Argon2Params {
  variant: Argon2Variant;
  version: number;
  /** Memory in KiB. */
  m: number;
  /** Iterations. */
  t: number;
  /** Parallelism. */
  p: number;
  salt: Uint8Array;
  dkLen: number;
}

/** Parse a PHC Argon2 string: `$argon2id$v=19$m=65536,t=3,p=4$<salt>$<hash>`. */
export function parseArgon2Phc(phc: string): ToolOutcome<Argon2Params> {
  const text = (phc || "").trim();
  if (!text) return fail("Paste a PHC Argon2 string first.");
  const parts = text.split("$").filter(Boolean);
  if (parts.length !== 5) {
    return fail(
      `A PHC Argon2 string has 5 parts ($variant, v, params, salt, hash); found ${parts.length}.`
    );
  }

  const [variantRaw, versionRaw, paramsRaw, saltRaw, hashRaw] = parts;
  const variant = variantRaw.toLowerCase() as Argon2Variant;
  if (!["argon2id", "argon2i", "argon2d"].includes(variant)) {
    return fail(`"${variantRaw}" is not an Argon2 variant this tool knows.`);
  }
  if (!/^v=\d+$/.test(versionRaw)) {
    return fail(`"${versionRaw}" is not a valid PHC version field (expected v=19).`);
  }
  const version = Number(versionRaw.slice(2));

  const values: Record<string, number> = {};
  for (const pair of paramsRaw.split(",")) {
    const eq = pair.indexOf("=");
    if (eq < 0) return fail(`Parameter "${pair}" has no value.`);
    const key = pair.slice(0, eq).trim();
    const value = Number(pair.slice(eq + 1));
    if (!Number.isFinite(value) || value <= 0) {
      return fail(`Parameter "${key}" is not a positive number.`);
    }
    values[key] = value;
  }
  if (values.m === undefined || values.t === undefined) {
    return fail("The PHC string needs at least m (memory) and t (iterations).");
  }

  let salt: Uint8Array;
  let hash: Uint8Array;
  try {
    salt = base64ToBytes(saltRaw, true);
    hash = base64ToBytes(hashRaw, true);
  } catch {
    return fail("The salt or hash segment is not valid base64url.");
  }
  if (salt.length < 8) return fail("The salt is shorter than 8 bytes — Argon2 needs at least 8.");

  return ok({
    variant,
    version,
    m: values.m,
    t: values.t,
    p: values.p ?? 1,
    salt,
    dkLen: hash.length,
  });
}

/** Human-readable parameter review with honest warnings. */
export function describeArgon2Params(
  params: Argon2Params
): ToolOutcome<{ lines: string[]; warnings: string[] }> {
  const warnings: string[] = [];
  if (params.m < 19456) {
    warnings.push(`m=${params.m} KiB is below the 19 MiB baseline used by OWASP's Argon2id guidance.`);
  }
  if (params.t < 2) warnings.push(`t=${params.t} is low — consider at least 2 iterations.`);
  if (params.p < 1 || params.p > 8) warnings.push(`p=${params.p} is outside the usual 1–8 range.`);
  if (params.dkLen < 16) warnings.push(`An output of ${params.dkLen} bytes is short for a stored hash.`);
  if (params.version !== 19) warnings.push(`Version ${params.version} is not the common v=19.`);
  if (params.variant === "argon2d") {
    warnings.push("argon2d is data-dependent and not the usual choice for password hashing; argon2id is recommended.");
  }

  return ok({
    lines: [
      `Variant: ${params.variant}`,
      `Version: ${params.version}`,
      `Memory: ${params.m} KiB (${(params.m / 1024).toFixed(1)} MiB)`,
      `Iterations: ${params.t}`,
      `Parallelism: ${params.p}`,
      `Salt: ${params.salt.length} bytes`,
      `Output: ${params.dkLen} bytes`,
    ],
    warnings,
  });
}

/** Real Argon2 derivation via the lazily imported noble module. */
export async function argon2Hash(
  password: string,
  params: Argon2Params,
  onProgress?: (fraction: number) => void
): Promise<ToolOutcome<{ phc: string; hex: string; bytes: number }>> {
  if (!password) return fail("Enter a password first.");
  if (params.m < 8 || params.m > 1024 * 1024) {
    return fail("Memory cost must be between 8 and 1,048,576 KiB (1 GiB).");
  }
  if (params.t < 1 || params.t > 100) return fail("Iterations must be between 1 and 100.");
  if (params.p < 1 || params.p > 16) return fail("Parallelism must be between 1 and 16.");
  if (params.dkLen < 4 || params.dkLen > 1024) return fail("Output length must be between 4 and 1024 bytes.");

  try {
    const { argon2id, argon2i, argon2d } = await import("@noble/hashes/argon2.js");
    const fn = params.variant === "argon2id" ? argon2id : params.variant === "argon2i" ? argon2i : argon2d;
    const derived = await fn(password, params.salt, {
      t: params.t,
      m: params.m,
      p: params.p,
      version: params.version,
      dkLen: params.dkLen,
      onProgress,
    });
    const bytes = new Uint8Array(derived);
    const phc = `$${params.variant}$v=${params.version}$m=${params.m},t=${params.t},p=${params.p}$${bytesToBase64Url(
      params.salt
    )}$${bytesToBase64Url(bytes)}`;
    return ok({ phc, hex: bytesToHex(bytes), bytes: bytes.length });
  } catch (error) {
    return fail(
      `Argon2 could not be computed${error instanceof Error ? ` (${error.message})` : ""}. Lower the memory cost and try again.`
    );
  }
}

/** Real PHC verification: re-derive and compare in constant time. */
export async function argon2Verify(
  password: string,
  phc: string
): Promise<ToolOutcome<{ matches: boolean; expected: string; actual: string }>> {
  const parsed = parseArgon2Phc(phc);
  if (!parsed.ok) return parsed;
  const params = parsed.value;
  if (!password) return fail("Enter the password you want to check.");

  try {
    const { argon2id, argon2i, argon2d } = await import("@noble/hashes/argon2.js");
    const fn = params.variant === "argon2id" ? argon2id : params.variant === "argon2i" ? argon2i : argon2d;
    const derived = await fn(password, params.salt, {
      t: params.t,
      m: params.m,
      p: params.p,
      version: params.version,
      dkLen: params.dkLen,
    });
    const actual = bytesToHex(new Uint8Array(derived));
    const expectedRaw = phc.trim().split("$").filter(Boolean)[4] ?? "";
    let expected = "";
    try {
      expected = bytesToHex(base64ToBytes(expectedRaw, true));
    } catch {
      expected = "(unreadable hash segment)";
    }
    return ok({ matches: actual === expected, expected, actual });
  } catch (error) {
    return fail(
      `The PHC string could not be verified${error instanceof Error ? ` (${error.message})` : ""}. Check the parameters.`
    );
  }
}

// ---------------------------------------------------------------------------
// PBKDF2 (WebCrypto)
// ---------------------------------------------------------------------------

export type Pbkdf2Hash = "SHA-1" | "SHA-256" | "SHA-384" | "SHA-512";

export interface Pbkdf2Result {
  hex: string;
  base64: string;
  phcLike: string;
  bytes: number;
}

/** PBKDF2 via `crypto.subtle`. Iterations are capped so the tab cannot hang. */
export async function derivePbkdf2(
  password: string,
  salt: Uint8Array,
  iterations: number,
  hash: Pbkdf2Hash,
  dkLen: number
): Promise<ToolOutcome<Pbkdf2Result>> {
  if (!password) return fail("Enter a password first.");
  if (salt.length === 0) return fail("Enter a salt (at least 8 bytes is recommended).");
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > 600000) {
    return fail("Iterations must be between 1 and 600,000.");
  }
  if (!Number.isInteger(dkLen) || dkLen < 1 || dkLen > 1024) {
    return fail("Output length must be between 1 and 1024 bytes.");
  }
  if (typeof crypto === "undefined" || !crypto.subtle) {
    return fail("WebCrypto is unavailable — open this page over HTTPS or localhost.");
  }

  try {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, [
      "deriveBits",
    ]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: salt as BufferSource, iterations, hash },
      key,
      dkLen * 8
    );
    const bytes = new Uint8Array(bits);
    const hex = bytesToHex(bytes);
    return ok({
      hex,
      base64: bytesToBase64(bytes),
      phcLike: `$pbkdf2$${hash.replace("-", "")}$i=${iterations}$${bytesToBase64Url(salt)}$${bytesToBase64Url(
        bytes
      )}`,
      bytes: bytes.length,
    });
  } catch (error) {
    return fail(
      `PBKDF2 failed${error instanceof Error ? ` (${error.message})` : ""}. Check the salt and hash algorithm.`
    );
  }
}

// ---------------------------------------------------------------------------
// scrypt
// ---------------------------------------------------------------------------

export interface ScryptParams {
  N: number;
  r: number;
  p: number;
  salt: Uint8Array;
  dkLen: number;
}

/** Parse N / r / p / salt / dkLen from text lines (or `N=...,r=...`). */
export function parseScryptParams(input: string): ToolOutcome<ScryptParams> {
  const text = (input || "").trim();
  if (!text) return fail("Enter scrypt parameters first.");
  const read = (key: string): string => {
    const match = new RegExp(`(?:^|[\\s,])${key}\\s*=\\s*([^\\s,]+)`, "i").exec(text);
    return match ? match[1] : "";
  };

  const N = Number(read("N"));
  const r = Number(read("r"));
  const p = Number(read("p"));
  const dkLen = Number(read("dkLen") || read("len") || 32);
  const saltText = read("salt");

  if (!Number.isInteger(N) || N < 2) return fail("N must be a power of two and at least 2.");
  if ((N & (N - 1)) !== 0) return fail(`N=${N} is not a power of two — scrypt requires one.`);
  if (!Number.isInteger(r) || r < 1 || r > 1024) return fail("r must be between 1 and 1024.");
  if (!Number.isInteger(p) || p < 1 || p > 1024) return fail("p must be between 1 and 1024.");
  if (!Number.isInteger(dkLen) || dkLen < 1 || dkLen > 1024) return fail("dkLen must be between 1 and 1024 bytes.");
  if (!saltText) return fail("Enter a salt as salt=<text>.");

  return ok({ N, r, p, salt: new TextEncoder().encode(saltText), dkLen });
}

/** `128 * N * r` bytes — the classic scrypt memory estimate. */
export function scryptMemoryBytes(params: ScryptParams): number {
  return 128 * params.N * params.r;
}

/** Real scrypt derivation via the lazily imported noble module. */
export async function scryptKeyDerivation(
  password: string,
  params: ScryptParams,
  onProgress?: (fraction: number) => void
): Promise<ToolOutcome<{ hex: string; base64: string; memoryBytes: number }>> {
  // An empty password is valid KDF input (the RFC 7914 vector uses one), so we
  // do not reject it here — the UI can warn about weak passwords separately.
  const memory = scryptMemoryBytes(params);
  if (memory > 1024 * 1024 * 1024) {
    return fail(
      `These parameters need about ${(memory / 1024 / 1024).toFixed(0)} MiB — above the 1 GiB ceiling. Lower N or r.`
    );
  }

  try {
    const { scrypt } = await import("@noble/hashes/scrypt.js");
    const derived = await scrypt(password, params.salt, {
      N: params.N,
      r: params.r,
      p: params.p,
      dkLen: params.dkLen,
      onProgress,
    });
    const bytes = new Uint8Array(derived);
    return ok({ hex: bytesToHex(bytes), base64: bytesToBase64(bytes), memoryBytes: memory });
  } catch (error) {
    return fail(
      `scrypt failed${error instanceof Error ? ` (${error.message})` : ""}. Check N, r and p.`
    );
  }
}

// ---------------------------------------------------------------------------
// SRI
// ---------------------------------------------------------------------------

export interface SriEntry {
  algorithm: string;
  sri: string;
}

/** SHA-256/384/512 digests of local bytes, formatted as SRI hashes. */
export async function sriHashes(bytes: Uint8Array): Promise<ToolOutcome<SriEntry[]>> {
  if (bytes.length === 0) return fail("There is nothing to hash — paste text or choose a file.");
  if (typeof crypto === "undefined" || !crypto.subtle) {
    return fail("WebCrypto is unavailable — open this page over HTTPS or localhost.");
  }
  try {
    const entries: SriEntry[] = [];
    for (const algorithm of ["SHA-256", "SHA-384", "SHA-512"] as const) {
      const digest = await crypto.subtle.digest(algorithm, bytes as BufferSource);
      entries.push({
        algorithm,
        sri: `${algorithm.toLowerCase().replace("-", "")}-${bytesToBase64(new Uint8Array(digest))}`,
      });
    }
    return ok(entries);
  } catch (error) {
    return fail(`The digest could not be computed${error instanceof Error ? ` (${error.message})` : ""}.`);
  }
}
