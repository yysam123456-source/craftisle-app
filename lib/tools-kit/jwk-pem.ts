/**
 * JWK ↔ PEM conversion with the browser's WebCrypto implementation.
 *
 * Only bare RSA and EC keys are handled. OKP (Ed25519/X25519) support varies
 * by browser and is reported as an error instead of a silent wrong result.
 * No key ever leaves the tab: import/export happens entirely in WebCrypto.
 */

import { fail, ok, type ToolOutcome } from "./types";

export type PemKind = "public" | "private";

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(text: string): Uint8Array {
  const binary = atob(text.replace(/\s/g, ""));
  const out = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) out[index] = binary.charCodeAt(index);
  return out;
}

function wrap64(text: string): string {
  return text.match(/.{1,64}/g)?.join("\n") ?? "";
}

function algorithmFor(jwk: JsonWebKey): ToolOutcome<AlgorithmIdentifier> {
  if (jwk.kty === "RSA") return ok({ name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" } as AlgorithmIdentifier);
  if (jwk.kty === "EC" && jwk.crv) {
    return ok({ name: "ECDSA", namedCurve: jwk.crv } as AlgorithmIdentifier);
  }
  if (jwk.kty === "EC") return fail("The EC JWK has no crv field — the curve is required.");
  if (jwk.kty === "OKP") return fail("OKP keys (Ed25519/X25519) depend on browser WebCrypto support and are not converted here.");
  return fail(`Unsupported key type "${jwk.kty ?? "unknown"}" — this tool handles RSA and EC keys only.`);
}

/** WebCrypto requires namedCurve for EC imports; try the common NIST curves. */
async function importPemKey(bytes: Uint8Array, kind: PemKind): Promise<CryptoKey> {
  const usages: KeyUsage[] = kind === "public" ? ["verify"] : ["sign"];
  if (kind === "private") {
    try {
      return await crypto.subtle.importKey("pkcs8", bytes as BufferSource, { name: "ECDSA", namedCurve: "P-256" }, true, usages);
    } catch {
      // RSA keys are accepted without a curve argument.
      return await crypto.subtle.importKey("pkcs8", bytes as BufferSource, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, true, usages);
    }
  }
  for (const namedCurve of ["P-256", "P-384", "P-521"]) {
    try {
      return await crypto.subtle.importKey("spki", bytes as BufferSource, { name: "ECDSA", namedCurve }, true, usages);
    } catch {
      // Try the next curve.
    }
  }
  return await crypto.subtle.importKey(
    "spki",
    bytes as BufferSource,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    true,
    usages
  );
}

/** Export a JWK as a PEM SPKI (public) or PKCS8 (private) block. */
export async function jwkToPem(jwk: JsonWebKey, kind: PemKind): Promise<ToolOutcome<string>> {
  if (typeof crypto === "undefined" || !crypto.subtle) {
    return fail("WebCrypto is unavailable — open this page over HTTPS or localhost.");
  }
  const algorithm = algorithmFor(jwk);
  if (!algorithm.ok) return algorithm;
  try {
    const key = await crypto.subtle.importKey(
      "jwk",
      jwk,
      algorithm.value,
      true,
      kind === "public" ? ["verify"] : ["sign"]
    );
    const format = kind === "public" ? "spki" : "pkcs8";
    const exported = await crypto.subtle.exportKey(format, key);
    const label = kind === "public" ? "PUBLIC KEY" : "PRIVATE KEY";
    return ok(`-----BEGIN ${label}-----\n${wrap64(bytesToBase64(new Uint8Array(exported)))}\n-----END ${label}-----`);
  } catch (error) {
    return fail(
      `The JWK could not be converted${error instanceof Error ? ` (${error.message})` : ""}. Check that it is a complete RSA or EC key.`
    );
  }
}

/** Import a PEM SPKI/PKCS8 block and export it as JWK. */
export async function pemToJwk(
  pem: string
): Promise<ToolOutcome<{ jwk: JsonWebKey; kind: PemKind; keyType: string }>> {
  if (typeof crypto === "undefined" || !crypto.subtle) {
    return fail("WebCrypto is unavailable — open this page over HTTPS or localhost.");
  }
  const match = /-----BEGIN (PUBLIC|PRIVATE) KEY-----([\s\S]*?)-----END \1 KEY-----/.exec(pem.trim());
  if (!match) return fail("Paste a PEM block beginning with BEGIN PUBLIC KEY or BEGIN PRIVATE KEY.");
  const kind: PemKind = match[1] === "PUBLIC" ? "public" : "private";
  let bytes: Uint8Array;
  try {
    bytes = base64ToBytes(match[2]);
  } catch {
    return fail("The PEM body is not valid base64.");
  }
  try {
    const key = await importPemKey(bytes, kind);
    const jwk = await crypto.subtle.exportKey("jwk", key);
    return ok({ jwk, kind, keyType: jwk.kty ?? "unknown" });
  } catch (error) {
    return fail(
      `The PEM could not be read${error instanceof Error ? ` (${error.message})` : ""}. Encrypted private keys and X.509 certificates are not supported.`
    );
  }
}
