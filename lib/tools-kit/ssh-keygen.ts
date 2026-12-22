/**
 * SSH key pair generation for the browser: the pair comes from Web Crypto, the
 * public half is written in the authorized_keys form, and the private half in
 * the openssh-key-v1 container that ssh-keygen reads.
 *
 * The container is written unencrypted (cipher "none"), which is what makes it
 * possible to build without a KDF: anyone holding the file has the key, so the
 * tool tells the user to move it under ~/.ssh with mode 600 and to add a
 * passphrase with ssh-keygen afterwards.
 */

import { base64, concat } from "./asn1";
import { sha256, toBase64 } from "./sha256";
import { fail, ok, type ToolOutcome } from "./types";

export type SshKeyType = "ed25519" | "ecdsa-p256" | "rsa-2048";

export type SshKeyBundle = {
  publicKey: string;
  privateKey: string;
  fingerprint: string;
  keyType: SshKeyType;
};

const MAGIC = "openssh-key-v1\0";

const u32 = (value: number): Uint8Array =>
  new Uint8Array([(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff]);

const str = (bytes: Uint8Array): Uint8Array => concat(u32(bytes.length), bytes);

const strText = (text: string): Uint8Array => str(new TextEncoder().encode(text));

/** Two's complement, minimal, with a leading zero when the top bit is set. */
const mpint = (bytes: Uint8Array): Uint8Array => {
  let start = 0;
  while (start < bytes.length - 1 && bytes[start] === 0) start += 1;
  const body = bytes.slice(start);
  if (body.length === 0) return str(new Uint8Array());
  return body[0] & 0x80 ? str(concat(new Uint8Array([0]), body)) : str(body);
};

const b64url = (value: string): Uint8Array => {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
};

const fingerprintOf = (blob: Uint8Array): string => `SHA256:${toBase64(sha256(blob)).replace(/=+$/, "")}`;

const wrapPrivate = (body: string, width = 70): string =>
  body
    .replace(/\s+/g, "")
    .match(new RegExp(`.{1,${width}}`, "g"))!
    .join("\n");

type Jwk = { kty: string; crv?: string; n?: string; e?: string; d?: string; p?: string; q?: string; dp?: string; dq?: string; qi?: string; x?: string; y?: string };

/**
 * Build the openssh-key-v1 container. The padding runs 1,2,3,… to the cipher
 * block size, which is 8 for the unencrypted case.
 */
function opensshPrivateKey(options: {
  blob: Uint8Array;
  keySpecific: Uint8Array;
  comment: string;
}): string {
  const check = crypto.getRandomValues(new Uint32Array(1))[0];
  const header = concat(u32(check), u32(check));
  const material = concat(header, options.keySpecific, strText(options.comment));
  const blockSize = 8;
  const padLength = blockSize - (material.length % blockSize);
  const padding = new Uint8Array(padLength);
  for (let index = 0; index < padLength; index += 1) padding[index] = index + 1;

  const privateSection = concat(material, padding);
  const body = concat(
    strText("none"),
    strText("none"),
    str(new Uint8Array()),
    u32(1),
    str(options.blob),
    str(privateSection),
  );
  const payload = concat(new TextEncoder().encode(MAGIC), body);
  return `-----BEGIN OPENSSH PRIVATE KEY-----\n${wrapPrivate(base64(payload))}\n-----END OPENSSH PRIVATE KEY-----\n`;
}

/** Read one TLV header at `offset`: returns the content start and end. */
function readTlv(buffer: Uint8Array, offset: number): { tag: number; start: number; end: number } {
  const tag = buffer[offset];
  let length = buffer[offset + 1];
  let header = 2;
  if (length & 0x80) {
    const count = length & 0x7f;
    length = 0;
    for (let index = 0; index < count; index += 1) length = (length << 8) | buffer[offset + 2 + index];
    header = 2 + count;
  }
  return { tag, start: offset + header, end: offset + header + length };
}

/**
 * The public key bytes inside an SPKI structure: SEQUENCE { AlgorithmIdentifier,
 * BIT STRING }, where the BIT STRING content starts with the unused-bit count.
 */
function spkiBits(spki: Uint8Array): Uint8Array {
  const outer = readTlv(spki, 0);
  if (outer.tag !== 0x30) throw new Error("The public key is not a SEQUENCE.");
  const algorithm = readTlv(spki, outer.start);
  const bitString = readTlv(spki, algorithm.end);
  if (bitString.tag !== 0x03) throw new Error("The public key has no BIT STRING.");
  return spki.subarray(bitString.start + 1, bitString.end);
}

export async function generateSshKey(options: {
  keyType: SshKeyType;
  comment: string;
}): Promise<ToolOutcome<SshKeyBundle>> {
  const algorithm =
    options.keyType === "ed25519"
      ? ({ name: "Ed25519" } as const)
      : options.keyType === "ecdsa-p256"
        ? ({ name: "ECDSA", namedCurve: "P-256" } as const)
        : ({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" } as const);

  let pair: CryptoKeyPair;
  try {
    pair = (await crypto.subtle.generateKey(algorithm, true, ["sign", "verify"])) as CryptoKeyPair;
  } catch (error) {
    return fail(
      `This browser cannot generate a ${options.keyType} key: ${(error as Error).message.slice(0, 60)}. Try a current Chrome, Edge or Safari.`,
    );
  }

  const jwk = (await crypto.subtle.exportKey("jwk", pair.privateKey)) as Jwk;
  const spki = new Uint8Array(await crypto.subtle.exportKey("spki", pair.publicKey));
  const bits = spkiBits(spki);

  let blob: Uint8Array;
  let keySpecific: Uint8Array;
  const typeText =
    options.keyType === "rsa-2048" ? "ssh-rsa" : options.keyType === "ecdsa-p256" ? "ecdsa-sha2-nistp256" : "ssh-ed25519";

  if (options.keyType === "rsa-2048") {
    if (!jwk.n || !jwk.e) return fail("The browser returned an RSA key without its modulus.");
    const n = b64url(jwk.n);
    const e = b64url(jwk.e);
    blob = concat(strText("ssh-rsa"), mpint(e), mpint(n));
    keySpecific = concat(
      strText("ssh-rsa"),
      mpint(n),
      mpint(e),
      mpint(b64url(jwk.d ?? "")),
      mpint(b64url(jwk.qi ?? "")),
      mpint(b64url(jwk.p ?? "")),
      mpint(b64url(jwk.q ?? "")),
    );
  } else if (options.keyType === "ecdsa-p256") {
    if (!jwk.x || !jwk.y) return fail("The browser returned an EC key without its coordinates.");
    const point = concat(new Uint8Array([0x04]), b64url(jwk.x), b64url(jwk.y));
    blob = concat(strText("ecdsa-sha2-nistp256"), strText("nistp256"), str(point));
    keySpecific = concat(strText("ecdsa-sha2-nistp256"), strText("nistp256"), str(point), mpint(b64url(jwk.d ?? "")));
  } else {
    if (bits.length !== 32) return fail("Unexpected Ed25519 key length from this browser.");
    const seed = b64url(jwk.d ?? "");
    if (seed.length !== 32) return fail("The browser did not expose the Ed25519 seed, which this format needs.");
    blob = concat(strText("ssh-ed25519"), str(bits));
    keySpecific = concat(strText("ssh-ed25519"), str(bits), str(concat(seed, bits)));
  }

  const publicKey = `${typeText} ${base64(blob)}${options.comment ? ` ${options.comment}` : ""}`;

  return ok({
    publicKey,
    privateKey: opensshPrivateKey({ blob, keySpecific, comment: options.comment }),
    fingerprint: fingerprintOf(blob),
    keyType: options.keyType,
  });
}

/** What the page tells the user about handling the generated file. */
export const SSH_KEY_NOTES = [
  "The private key file is unencrypted: chmod 600 it and set a passphrase with ssh-keygen -p before you deploy it.",
  "The public line is what goes into ~/.ssh/authorized_keys or your Git host.",
  "The fingerprint is the SHA-256 form ssh-keygen prints, so the two can be compared character for character.",
  "The key pair is generated in this page; the private half is never sent anywhere.",
];
