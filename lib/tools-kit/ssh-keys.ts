/**
 * OpenSSH public-key reading: split an authorized_keys line, walk the wire
 * format, and compute the SHA-256 fingerprint the way ssh-keygen prints it.
 * Private keys are refused rather than parsed — they have no business in a
 * web page.
 */

import { sha256, toBase64 } from "./sha256";
import { fail, ok, type ToolOutcome } from "./types";

export type SshKey = {
  type: string;
  bits: number | null;
  curve: string | null;
  fingerprint: string;
  commentary: string;
  blobBytes: number;
  warnings: string[];
};

class Reader {
  data: Uint8Array;
  pos = 0;

  constructor(data: Uint8Array) {
    this.data = data;
  }

  uint32(): number {
    if (this.pos + 4 > this.data.length) throw new Error("Truncated key blob.");
    const value =
      ((this.data[this.pos] << 24) | (this.data[this.pos + 1] << 16) | (this.data[this.pos + 2] << 8) | this.data[this.pos + 3]) >>> 0;
    this.pos += 4;
    return value;
  }

  string(): { text: string; bytes: Uint8Array } {
    const length = this.uint32();
    if (this.pos + length > this.data.length) throw new Error("Truncated key blob.");
    const bytes = this.data.subarray(this.pos, this.pos + length);
    this.pos += length;
    return { text: new TextDecoder("utf-8", { fatal: false }).decode(bytes), bytes };
  }
}

const base64ToBytes = (text: string): Uint8Array => {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

const mpintBits = (bytes: Uint8Array): number => {
  let start = 0;
  while (start < bytes.length && bytes[start] === 0) start += 1;
  const first = bytes[start] ?? 0;
  let bits = (bytes.length - start) * 8;
  // The leading byte may not use all eight bits.
  let mask = 0x80;
  let used = 8;
  while (used > 1 && (first & mask) === 0) {
    bits -= 1;
    mask >>= 1;
    used -= 1;
  }
  return bits;
};

/** Parse one authorized_keys line (or a bare "type base64" pair). */
export function parseSshPublicKey(input: string): ToolOutcome<SshKey> {
  const text = input.trim();
  if (text === "") return fail("Paste a public key line.");
  if (/PRIVATE KEY/.test(text)) {
    return fail("That is a private key. Do not paste private keys into any web page — this tool only reads public keys.");
  }

  const parts = text.split(/\s+/);
  let type = parts[0];
  let base64 = parts[1] ?? "";
  let commentary = parts.slice(2).join(" ");

  // Tolerate a line that starts with options, e.g. no-pty,command="…" ssh-ed25519 AAAA…
  if (!/^(ssh-|ecdsa-|sk-)/.test(type)) {
    const index = parts.findIndex((part) => /^(ssh-|ecdsa-|sk-)/.test(part));
    if (index === -1) return fail("No algorithm name found. A public key line starts with ssh-ed25519, ssh-rsa, ecdsa-sha2-… or sk-…");
    type = parts[index];
    base64 = parts[index + 1] ?? "";
    commentary = parts.slice(index + 2).join(" ");
  }

  if (!base64) return fail("No base64 key data on that line.");
  let bytes: Uint8Array;
  try {
    bytes = base64ToBytes(base64.replace(/\s+/g, ""));
  } catch {
    return fail("The base64 key data could not be decoded.");
  }
  if (bytes.length < 8) return fail("The key blob is too short to be a public key.");

  const warnings: string[] = [];
  let bits: number | null = null;
  let curve: string | null = null;

  try {
    const reader = new Reader(bytes);
    const declaredType = reader.string().text;
    if (declaredType !== type) {
      warnings.push(`The line says ${type} but the blob says ${declaredType}. The blob is what clients read.`);
      type = declaredType;
    }

    if (type === "ssh-rsa") {
      const exponent = reader.string();
      const modulus = reader.string();
      bits = mpintBits(modulus.bytes);
      if (mpintBits(exponent.bytes) > 32) warnings.push("That RSA exponent is unusually large; the default is 65537.");
    } else if (type === "ssh-ed25519") {
      const key = reader.string();
      bits = 256;
      if (key.bytes.length !== 32) warnings.push(`An Ed25519 public key is 32 bytes; this one holds ${key.bytes.length}.`);
    } else if (type.startsWith("ecdsa-sha2-")) {
      const curveName = reader.string().text;
      curve = curveName;
      const point = reader.string();
      bits = curveName.includes("256") ? 256 : curveName.includes("384") ? 384 : curveName.includes("521") ? 521 : null;
      if (point.bytes.length === 0 || point.bytes[0] !== 0x04) warnings.push("The EC point is not in uncompressed form.");
    } else if (type.startsWith("sk-")) {
      warnings.push("This is a FIDO/U2F security-key key; the fingerprint covers the key blob but not the credential id.");
    } else if (type.startsWith("ssh-dss")) {
      bits = 1024;
      warnings.push("ssh-dss (DSA) is disabled by default in current OpenSSH builds.");
    } else {
      warnings.push(`The algorithm ${type} is not one this reader models; the fingerprint is still correct.`);
    }
  } catch (error) {
    return fail(error instanceof Error ? error.message : "The key blob could not be read.");
  }

  if (type === "ssh-rsa" && bits !== null && bits < 2048) warnings.push(`An RSA key of ${bits} bits is below the 2048-bit minimum.`);

  const digest = sha256(bytes);
  return ok({
    type,
    bits,
    curve,
    fingerprint: `SHA256:${toBase64(digest).replace(/=+$/, "")}`,
    commentary,
    blobBytes: bytes.length,
    warnings,
  });
}

export function formatSshKey(key: SshKey): string {
  const out: string[] = [];
  out.push(`Type              ${key.type}`);
  out.push(`Size              ${key.bits ? `${key.bits} bit` : "—"}${key.curve ? ` (${key.curve})` : ""}`);
  out.push(`Fingerprint       ${key.fingerprint}`);
  out.push(`Blob              ${key.blobBytes} bytes`);
  if (key.commentary) out.push(`Comment           ${key.commentary}`);
  if (key.warnings.length) {
    out.push("");
    out.push("WARNINGS");
    for (const warning of key.warnings) out.push(`  ! ${warning}`);
  }
  return out.join("\n");
}

/** Parse several lines at once, keeping per-line failures visible. */
export function parseSshKeyList(text: string): ToolOutcome<string> {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line !== "" && !line.startsWith("#"));
  if (lines.length === 0) return fail("Paste at least one public key line.");

  const blocks: string[] = [];
  let failures = 0;
  lines.forEach((line, index) => {
    const key = parseSshPublicKey(line);
    if (!key.ok) {
      failures += 1;
      blocks.push(`# line ${index + 1}: ${key.issues[0].message}`);
      return;
    }
    blocks.push(formatSshKey(key.value));
  });
  if (failures === lines.length) return fail("None of those lines parsed as an OpenSSH public key.");
  return ok(blocks.join("\n\n"));
}
