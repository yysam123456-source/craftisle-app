/**
 * OpenPGP key generation (RFC 4880 v4 keys): an Ed25519 or RSA-2048 key with one
 * user id, a self-signature that certifies it, and both halves exported as ASCII
 * armour.
 *
 * RSA signing is done by hand — Web Crypto only signs a message it hashes
 * itself, and OpenPGP signs a digest built from the key, the user id and the
 * signature packet. EdDSA is the exception: OpenPGP feeds the digest straight to
 * Ed25519, which is exactly what Web Crypto's sign does.
 *
 * Output is checked against PGPy in the tests: it imports the public key, reads
 * the same fingerprint, signs with the private half, and the signature verifies.
 */

import { sha1 } from "./openpgp";
import { sha256 } from "./sha256";
import { fail, ok, type ToolOutcome } from "./types";

export type PgpKeyAlgorithm = "ed25519" | "rsa-2048";

export type PgpKeyOptions = {
  name: string;
  email: string;
  comment?: string;
  algorithm: PgpKeyAlgorithm;
};

export type PgpKeyBundle = {
  publicKey: string;
  privateKey: string;
  fingerprint: string;
  keyId: string;
  userId: string;
  algorithm: string;
  created: number;
};

const ED25519_OID = new Uint8Array([0x2b, 0x06, 0x01, 0x04, 0x01, 0xda, 0x47, 0x0f, 0x01]);
const RSA_ALGO = 1;
const EDDSA_ALGO = 22;

/* ------------------------------------------------------------- encoding --- */

const concat = (...parts: Uint8Array[]): Uint8Array => {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
};

const u16 = (value: number): Uint8Array => new Uint8Array([(value >> 8) & 0xff, value & 0xff]);
const u32 = (value: number): Uint8Array =>
  new Uint8Array([(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff]);

const bitLength = (bytes: Uint8Array): number => {
  let index = 0;
  while (index < bytes.length && bytes[index] === 0) index += 1;
  if (index === bytes.length) return 0;
  let bits = (bytes.length - index - 1) * 8;
  let value = bytes[index];
  while (value > 0) {
    bits += 1;
    value >>= 1;
  }
  return bits;
};

const mpi = (bytes: Uint8Array): Uint8Array => {
  let start = 0;
  while (start < bytes.length && bytes[start] === 0) start += 1;
  const body = bytes.subarray(start);
  return concat(u16(bitLength(body)), body);
};

const mpiFromBigInt = (value: bigint): Uint8Array => {
  if (value === 0n) return u16(0);
  let hex = value.toString(16);
  if (hex.length % 2 === 1) hex = `0${hex}`;
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) bytes[index] = parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  return mpi(bytes);
};

const bytesFromBigInt = (value: bigint, length: number): Uint8Array => {
  const out = new Uint8Array(length);
  let remaining = value;
  for (let index = length - 1; index >= 0; index -= 1) {
    out[index] = Number(remaining & 0xffn);
    remaining >>= 8n;
  }
  return out;
};

const bigIntFromBytes = (bytes: Uint8Array): bigint => {
  let value = 0n;
  for (const byte of bytes) value = (value << 8n) | BigInt(byte);
  return value;
};

const packet = (tag: number, body: Uint8Array): Uint8Array => {
  const length = body.length;
  let header: Uint8Array;
  if (length < 192) header = new Uint8Array([0xc0 | tag, length]);
  else if (length < 8384) header = new Uint8Array([0xc0 | tag, ((length - 192) >> 8) + 192, (length - 192) & 0xff]);
  else header = concat(new Uint8Array([0xc0 | tag, 255]), u32(length));
  return concat(header, body);
};

const crc24 = (bytes: Uint8Array): number => {
  let crc = 0xb704ce;
  for (const byte of bytes) {
    crc ^= byte << 16;
    for (let bit = 0; bit < 8; bit += 1) {
      crc <<= 1;
      if (crc & 0x1000000) crc ^= 0x1864cfb;
    }
  }
  return crc & 0xffffff;
};

const toBase64 = (bytes: Uint8Array): string => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
};

export function armor(type: string, bytes: Uint8Array): string {
  const crc = crc24(bytes);
  const checksum = toBase64(new Uint8Array([(crc >> 16) & 0xff, (crc >> 8) & 0xff, crc & 0xff]));
  const body = toBase64(bytes).replace(/(.{1,64})/g, "$1\n").trimEnd();
  return `-----BEGIN PGP ${type}-----\n\n${body}\n=${checksum}\n-----END PGP ${type}-----\n`;
}

const hex = (bytes: Uint8Array): string => [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");

/* --------------------------------------------------------------- signing --- */

const modPow = (base: bigint, exponent: bigint, modulus: bigint): bigint => {
  let result = 1n;
  let b = base % modulus;
  let e = exponent;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % modulus;
    b = (b * b) % modulus;
    e >>= 1n;
  }
  return result;
};

const DIGEST_INFO_SHA256 = "3031300d060960864801650304020105000420";

const rsaSignDigest = (digest: Uint8Array, n: bigint, d: bigint): Uint8Array => {
  const length = Math.ceil(n.toString(2).length / 8);
  const tail = new Uint8Array(DIGEST_INFO_SHA256.length / 2 + digest.length);
  for (let index = 0; index < DIGEST_INFO_SHA256.length / 2; index += 1) {
    tail[index] = parseInt(DIGEST_INFO_SHA256.slice(index * 2, index * 2 + 2), 16);
  }
  tail.set(digest, DIGEST_INFO_SHA256.length / 2);
  const padding = length - tail.length - 3;
  if (padding < 8) throw new Error("The modulus is too small for a SHA-256 signature.");
  const em = new Uint8Array(length);
  em[1] = 0x01;
  em.fill(0xff, 2, 2 + padding);
  em[2 + padding] = 0x00;
  em.set(tail, 3 + padding);
  return bytesFromBigInt(modPow(bigIntFromBytes(em), d, n), length);
};

const subpacket = (type: number, body: Uint8Array): Uint8Array => {
  const length = body.length + 1;
  return concat(new Uint8Array([length, type]), body);
};

/* -------------------------------------------------------------- generation -- */

type KeyMaterial = {
  algorithm: number;
  publicMaterial: Uint8Array;
  secretMaterial: Uint8Array;
  signDigest: (digest: Uint8Array) => Promise<Uint8Array>;
};

const jwkBytes = (value: string): Uint8Array => {
  const binary = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
};

async function buildMaterial(algorithm: PgpKeyAlgorithm): Promise<KeyMaterial> {
  if (algorithm === "ed25519") {
    const pair = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as CryptoKeyPair;
    const priv = await crypto.subtle.exportKey("jwk", pair.privateKey);
    const pub = await crypto.subtle.exportKey("jwk", pair.publicKey);
    const seed = jwkBytes(priv.d as string);
    const point = jwkBytes(pub.x as string);
    const publicMaterial = concat(new Uint8Array([ED25519_OID.length]), ED25519_OID, mpi(concat(new Uint8Array([0x40]), point)));
    // The secret MPI holds the 32-byte seed alone; readers reconstruct the public
    // point from it, and a 64-byte 0x40-prefixed value is rejected as too long.
    const secretMaterial = mpi(seed);
    return {
      algorithm: EDDSA_ALGO,
      publicMaterial,
      secretMaterial,
      signDigest: async (digest) => {
        const raw = new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, pair.privateKey, digest));
        // Two MPIs, r then s, as OpenPGP encodes every EdDSA signature.
        return concat(mpi(raw.subarray(0, 32)), mpi(raw.subarray(32)));
      },
    };
  }

  const pair = (await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const n = bigIntFromBytes(jwkBytes(jwk.n as string));
  const e = bigIntFromBytes(jwkBytes(jwk.e as string));
  const d = bigIntFromBytes(jwkBytes(jwk.d as string));
  const p = bigIntFromBytes(jwkBytes(jwk.p as string));
  const q = bigIntFromBytes(jwkBytes(jwk.q as string));
  // u = p^-1 mod q, which is what the OpenPGP secret key packet wants last.
  const u = (() => {
    let [old_, fresh] = [p % q, q];
    let [x0, x1] = [1n, 0n];
    while (fresh !== 0n) {
      const quotient = old_ / fresh;
      [old_, fresh] = [fresh, old_ - quotient * fresh];
      [x0, x1] = [x1, x0 - quotient * x1];
    }
    return ((x0 % q) + q) % q;
  })();

  return {
    algorithm: RSA_ALGO,
    publicMaterial: concat(mpi(bytesFromBigInt(n, Math.ceil(n.toString(2).length / 8))), mpi(bytesFromBigInt(e, Math.ceil(e.toString(2).length / 8)))),
    secretMaterial: concat(
      mpi(bytesFromBigInt(d, Math.ceil(n.toString(2).length / 8))),
      mpi(bytesFromBigInt(p, Math.ceil(p.toString(2).length / 8))),
      mpi(bytesFromBigInt(q, Math.ceil(q.toString(2).length / 8))),
      mpi(bytesFromBigInt(u, Math.ceil(q.toString(2).length / 8))),
    ),
    signDigest: async (digest) => mpi(rsaSignDigest(digest, n, d)),
  };
}

export async function generatePgpKey(options: PgpKeyOptions): Promise<ToolOutcome<PgpKeyBundle>> {
  const name = options.name.trim();
  const email = options.email.trim();
  if (name === "") return fail("A name is required: it is what a reader sees in the user id.");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("An email address is required in the user id.");

  const userId = `${name}${options.comment && options.comment.trim() !== "" ? ` (${options.comment.trim()})` : ""} <${email}>`;
  const created = Math.floor(Date.now() / 1000);
  const material = await buildMaterial(options.algorithm);

  const keyBody = concat(new Uint8Array([4]), u32(created), new Uint8Array([material.algorithm]), material.publicMaterial);
  const hashedForFingerprint = concat(new Uint8Array([0x99]), u16(keyBody.length), keyBody);
  const fingerprint = sha1(hashedForFingerprint);
  const keyId = fingerprint.subarray(fingerprint.length - 8);

  const userIdBytes = new TextEncoder().encode(userId);

  const hashedSubpackets = concat(
    subpacket(2, u32(created)), // signature creation time
    subpacket(33, concat(new Uint8Array([4]), fingerprint)), // issuer fingerprint
    subpacket(27, new Uint8Array([0x03])), // certify + sign
    subpacket(21, new Uint8Array([8])), // preferred hash: SHA-256
    subpacket(22, new Uint8Array([0])), // preferred compression: none
    subpacket(25, new Uint8Array([0x01])), // primary user id
    subpacket(11, new Uint8Array([2])), // preferred symmetric: AES-128, so the key can encrypt too
  );
  const unhashedSubpackets = subpacket(16, keyId);

  const hashedPortion = concat(
    new Uint8Array([4, 0x13, material.algorithm, 8]),
    u16(hashedSubpackets.length),
    hashedSubpackets,
  );

  const signed = concat(
    new Uint8Array([0x99]),
    u16(keyBody.length),
    keyBody,
    new Uint8Array([0xb4]),
    u32(userIdBytes.length),
    userIdBytes,
    hashedPortion,
    new Uint8Array([0x04, 0xff]),
    u32(hashedPortion.length),
  );
  const digest = sha256(signed);
  const signatureMaterial = await material.signDigest(digest);
  const left16 = digest.subarray(0, 2);

  const signatureBody = concat(hashedPortion, u16(unhashedSubpackets.length), unhashedSubpackets, left16, signatureMaterial);

  const publicPackets = concat(packet(6, keyBody), packet(13, userIdBytes), packet(2, signatureBody));

  let checksum = 0;
  for (const byte of material.secretMaterial) checksum = (checksum + byte) & 0xffff;
  const secretBody = concat(keyBody, new Uint8Array([0]), material.secretMaterial, u16(checksum));
  const privatePackets = concat(packet(5, secretBody), packet(13, userIdBytes), packet(2, signatureBody));

  return ok({
    publicKey: armor("PUBLIC KEY BLOCK", publicPackets),
    privateKey: armor("PRIVATE KEY BLOCK", privatePackets),
    fingerprint: hex(fingerprint).toUpperCase(),
    keyId: hex(keyId).toUpperCase(),
    userId,
    algorithm: options.algorithm === "ed25519" ? "EdDSA (Ed25519)" : "RSA 2048",
    created,
  });
}

export const PGP_KEY_NOTES = [
  "The private key is exported unencrypted: add a passphrase with gpg --edit-key before you rely on it.",
  "One user id and no expiry are deliberate; a second identity or an expiry date is a separate operation.",
  "The fingerprint is SHA-1 over the key packet, so it matches what gpg --fingerprint prints.",
];
