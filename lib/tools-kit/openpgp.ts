/**
 * OpenPGP verification of detached signatures (RFC 4880 / RFC 6637 / the EdDSA
 * convention GnuPG uses).
 *
 * Only what a verification needs: armor, the packet framing, the public-key and
 * signature packets, and the hash the signature commits to. RSA is checked with
 * PKCS#1 v1.5 padding by hand, because Web Crypto would hash the input again;
 * ECDSA is checked with the curve arithmetic for P-256 for the same reason;
 * EdDSA can go through Web Crypto because that is exactly how OpenPGP defines it
 * — the digest is the message Ed25519 signs.
 *
 * Test vectors in __tests__/b7-openpgp.test.ts were produced by an independent
 * OpenPGP implementation (PGPy), not by this code.
 */

import { sha256 } from "./sha256";
import { fail, ok, type ToolOutcome } from "./types";

export type OpenPgpKey = {
  keyId: string;
  fingerprint: string;
  algorithm: number;
  created: number;
  userIds: string[];
  material: Uint8Array;
  primary: boolean;
};

export type SignatureInfo = {
  version: number;
  sigType: number;
  pubAlgo: number;
  hashAlgo: number;
  hashedData: Uint8Array;
  issuerKeyId: string | null;
  created: number | null;
  signatureMpis: Uint8Array[];
};

export type VerifyResult = {
  valid: boolean;
  signer: string | null;
  keyId: string | null;
  algorithm: string;
  hash: string;
  created: number | null;
  reason: string | null;
};

const ALGO_NAMES: Record<number, string> = {
  1: "RSA",
  2: "RSA (encrypt-only)",
  3: "RSA (sign-only)",
  16: "Elgamal",
  17: "DSA",
  18: "ECDH",
  19: "ECDSA",
  22: "EdDSA",
};

const HASH_NAMES: Record<number, string> = { 1: "MD5", 2: "SHA-1", 8: "SHA-256", 9: "SHA-384", 10: "SHA-512", 11: "SHA-224" };

const SIG_TYPES: Record<number, string> = {
  0x00: "binary document",
  0x01: "canonical text",
  0x02: "standalone",
  0x13: "positive certification",
  0x18: "subkey binding",
};

/* ----------------------------------------------------------------- armor --- */

export type Armor = { type: string; bytes: Uint8Array };

export function dearmor(text: string): ToolOutcome<Armor> {
  const begin = /-----BEGIN PGP ([A-Z ]+)-----/.exec(text);
  if (!begin) return fail("No PGP armor found: expected a -----BEGIN PGP …----- block.");
  const body = text.slice(begin.index + begin[0].length);
  const end = body.indexOf("-----END PGP");
  if (end < 0) return fail("The armor block is not closed with -----END PGP …-----.");
  const lines = body.slice(0, end).split(/\r?\n/);
  const payload = lines
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.includes(":") && !line.startsWith("="))
    .join("");
  if (payload === "") return fail("The armor block is empty.");
  try {
    const binary = atob(payload);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return ok({ type: begin[1], bytes });
  } catch {
    return fail("The armor payload is not valid base64.");
  }
}

/* --------------------------------------------------------------- packets --- */

export type Packet = { tag: number; body: Uint8Array };

export function parsePackets(bytes: Uint8Array): ToolOutcome<Packet[]> {
  const packets: Packet[] = [];
  let offset = 0;
  while (offset < bytes.length) {
    const header = bytes[offset];
    if ((header & 0x80) === 0) return fail(`Packet header at byte ${offset} is not a PGP packet (bit 7 clear).`);
    let tag: number;
    let length = 0;
    let cursor: number;
    if (header & 0x40) {
      tag = header & 0x3f;
      const first = bytes[offset + 1];
      if (first === undefined) return fail("Packet length is truncated.");
      if (first < 192) {
        length = first;
        cursor = offset + 2;
      } else if (first < 224) {
        length = ((first - 192) << 8) + bytes[offset + 2] + 192;
        cursor = offset + 3;
      } else if (first === 255) {
        length = (bytes[offset + 2] << 24) | (bytes[offset + 3] << 16) | (bytes[offset + 4] << 8) | bytes[offset + 5];
        cursor = offset + 6;
      } else {
        return fail("Partial-length packets are not supported here; export the key or signature again.");
      }
    } else {
      tag = (header >> 2) & 0x0f;
      const lengthType = header & 0x03;
      if (lengthType === 3) {
        length = bytes.length - offset - 1;
        cursor = offset + 1;
      } else {
        const size = [1, 2, 4][lengthType];
        length = 0;
        for (let index = 0; index < size; index += 1) length = (length << 8) | bytes[offset + 1 + index];
        cursor = offset + 1 + size;
      }
    }
    if (cursor + length > bytes.length) return fail(`Packet ${tag} claims ${length} bytes but the file ends early.`);
    packets.push({ tag, body: bytes.subarray(cursor, cursor + length) });
    offset = cursor + length;
  }
  if (packets.length === 0) return fail("No packets found.");
  return ok(packets);
}

/* ------------------------------------------------------------- hashing ---- */

const rotl = (value: number, bits: number) => ((value << bits) | (value >>> (32 - bits))) >>> 0;

/** SHA-1, needed because older signatures still use it. */
export function sha1(bytes: Uint8Array): Uint8Array {
  const message = new Uint8Array(((bytes.length + 9 + 63) >> 6) << 6);
  message.set(bytes);
  message[bytes.length] = 0x80;
  const view = new DataView(message.buffer);
  view.setUint32(message.length - 4, (bytes.length * 8) >>> 0);
  view.setUint32(message.length - 8, Math.floor((bytes.length * 8) / 0x100000000));

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0;
  const w = new Uint32Array(80);

  for (let chunk = 0; chunk < message.length; chunk += 64) {
    for (let index = 0; index < 16; index += 1) w[index] = view.getUint32(chunk + index * 4);
    for (let index = 16; index < 80; index += 1) w[index] = rotl(w[index - 3] ^ w[index - 8] ^ w[index - 14] ^ w[index - 16], 1);
    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    for (let index = 0; index < 80; index += 1) {
      let f: number;
      let k: number;
      if (index < 20) {
        f = (b & c) | (~b & d);
        k = 0x5a827999;
      } else if (index < 40) {
        f = b ^ c ^ d;
        k = 0x6ed9eba1;
      } else if (index < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8f1bbcdc;
      } else {
        f = b ^ c ^ d;
        k = 0xca62c1d6;
      }
      const temp = (rotl(a, 5) + f + e + k + w[index]) >>> 0;
      e = d;
      d = c;
      c = rotl(b, 30);
      b = a;
      a = temp;
    }
    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
  }

  const out = new Uint8Array(20);
  [h0, h1, h2, h3, h4].forEach((word, index) => {
    out[index * 4] = (word >>> 24) & 0xff;
    out[index * 4 + 1] = (word >>> 16) & 0xff;
    out[index * 4 + 2] = (word >>> 8) & 0xff;
    out[index * 4 + 3] = word & 0xff;
  });
  return out;
}

const MASK64 = (1n << 64n) - 1n;
const rotr64 = (value: bigint, bits: bigint) => ((value >> bits) | (value << (64n - bits))) & MASK64;

const SHA512_K: bigint[] = [
  0x428a2f98d728ae22n, 0x7137449123ef65cdn, 0xb5c0fbcfec4d3b2fn, 0xe9b5dba58189dbbcn, 0x3956c25bf348b538n, 0x59f111f1b605d019n,
  0x923f82a4af194f9bn, 0xab1c5ed5da6d8118n, 0xd807aa98a3030242n, 0x12835b0145706fben, 0x243185be4ee4b28cn, 0x550c7dc3d5ffb4e2n,
  0x72be5d74f27b896fn, 0x80deb1fe3b1696b1n, 0x9bdc06a725c71235n, 0xc19bf174cf692694n, 0xe49b69c19ef14ad2n, 0xefbe4786384f25e3n,
  0x0fc19dc68b8cd5b5n, 0x240ca1cc77ac9c65n, 0x2de92c6f592b0275n, 0x4a7484aa6ea6e483n, 0x5cb0a9dcbd41fbd4n, 0x76f988da831153b5n,
  0x983e5152ee66dfabn, 0xa831c66d2db43210n, 0xb00327c898fb213fn, 0xbf597fc7beef0ee4n, 0xc6e00bf33da88fc2n, 0xd5a79147930aa725n,
  0x06ca6351e003826fn, 0x142929670a0e6e70n, 0x27b70a8546d22ffcn, 0x2e1b21385c26c926n, 0x4d2c6dfc5ac42aedn, 0x53380d139d95b3dfn,
  0x650a73548baf63den, 0x766a0abb3c77b2a8n, 0x81c2c92e47edaee6n, 0x92722c851482353bn, 0xa2bfe8a14cf10364n, 0xa81a664bbc423001n,
  0xc24b8b70d0f89791n, 0xc76c51a30654be30n, 0xd192e819d6ef5218n, 0xd69906245565a910n, 0xf40e35855771202an, 0x106aa07032bbd1b8n,
  0x19a4c116b8d2d0c8n, 0x1e376c085141ab53n, 0x2748774cdf8eeb99n, 0x34b0bcb5e19b48a8n, 0x391c0cb3c5c95a63n, 0x4ed8aa4ae3418acbn,
  0x5b9cca4f7763e373n, 0x682e6ff3d6b2b8a3n, 0x748f82ee5defb2fcn, 0x78a5636f43172f60n, 0x84c87814a1f0ab72n, 0x8cc702081a6439ecn,
  0x90befffa23631e28n, 0xa4506cebde82bde9n, 0xbef9a3f7b2c67915n, 0xc67178f2e372532bn, 0xca273eceea26619cn, 0xd186b8c721c0c207n,
  0xeada7dd6cde0eb1en, 0xf57d4f7fee6ed178n, 0x06f067aa72176fban, 0x0a637dc5a2c898a6n, 0x113f9804bef90daen, 0x1b710b35131c471bn,
  0x28db77f523047d84n, 0x32caab7b40c72493n, 0x3c9ebe0a15c9bebcn, 0x431d67c49c100d4cn, 0x4cc5d4becb3e42b6n, 0x597f299cfc657e2an,
  0x5fcb6fab3ad6faecn, 0x6c44198c4a475817n,
];

/** SHA-512, because GnuPG defaults to it for new keys. */
export function sha512(bytes: Uint8Array): Uint8Array {
  const blockSize = 128;
  const padded = (((bytes.length + 17 + blockSize - 1) / blockSize) | 0) * blockSize;
  const message = new Uint8Array(padded);
  message.set(bytes);
  message[bytes.length] = 0x80;
  const view = new DataView(message.buffer);
  const bits = BigInt(bytes.length) * 8n;
  view.setBigUint64(message.length - 8, bits & MASK64);
  view.setBigUint64(message.length - 16, bits >> 64n);

  const h = [
    0x6a09e667f3bcc908n, 0xbb67ae8584caa73bn, 0x3c6ef372fe94f82bn, 0xa54ff53a5f1d36f1n,
    0x510e527fade682d1n, 0x9b05688c2b3e6c1fn, 0x1f83d9abfb41bd6bn, 0x5be0cd19137e2179n,
  ];
  const w = new Array<bigint>(80);

  for (let chunk = 0; chunk < message.length; chunk += blockSize) {
    for (let index = 0; index < 16; index += 1) w[index] = view.getBigUint64(chunk + index * 8);
    for (let index = 16; index < 80; index += 1) {
      const s0 = rotr64(w[index - 15], 1n) ^ rotr64(w[index - 15], 8n) ^ (w[index - 15] >> 7n);
      const s1 = rotr64(w[index - 2], 19n) ^ rotr64(w[index - 2], 61n) ^ (w[index - 2] >> 6n);
      w[index] = (w[index - 16] + s0 + w[index - 7] + s1) & MASK64;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let index = 0; index < 80; index += 1) {
      const S1 = rotr64(e, 14n) ^ rotr64(e, 18n) ^ rotr64(e, 41n);
      const ch = (e & f) ^ (~e & MASK64 & g);
      const temp1 = (hh + S1 + ch + SHA512_K[index] + w[index]) & MASK64;
      const S0 = rotr64(a, 28n) ^ rotr64(a, 34n) ^ rotr64(a, 39n);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) & MASK64;
      hh = g;
      g = f;
      f = e;
      e = (d + temp1) & MASK64;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) & MASK64;
    }
    h[0] = (h[0] + a) & MASK64;
    h[1] = (h[1] + b) & MASK64;
    h[2] = (h[2] + c) & MASK64;
    h[3] = (h[3] + d) & MASK64;
    h[4] = (h[4] + e) & MASK64;
    h[5] = (h[5] + f) & MASK64;
    h[6] = (h[6] + g) & MASK64;
    h[7] = (h[7] + hh) & MASK64;
  }

  const out = new Uint8Array(64);
  h.forEach((word, index) => {
    for (let byte = 0; byte < 8; byte += 1) out[index * 8 + byte] = Number((word >> BigInt(56 - byte * 8)) & 0xffn);
  });
  return out;
}

const digest = (hashAlgo: number, bytes: Uint8Array): Uint8Array | null => {
  if (hashAlgo === 2) return sha1(bytes);
  if (hashAlgo === 8) return sha256(bytes);
  if (hashAlgo === 10) return sha512(bytes);
  return null;
};

/* ---------------------------------------------------------------- bigint --- */

const bytesToBigInt = (bytes: Uint8Array): bigint => {
  let value = 0n;
  for (const byte of bytes) value = (value << 8n) | BigInt(byte);
  return value;
};

const bigIntToBytes = (value: bigint, length: number): Uint8Array => {
  const out = new Uint8Array(length);
  let remaining = value;
  for (let index = length - 1; index >= 0; index -= 1) {
    out[index] = Number(remaining & 0xffn);
    remaining >>= 8n;
  }
  return out;
};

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

const modInv = (value: bigint, modulus: bigint): bigint => {
  let [old_, new_] = [((value % modulus) + modulus) % modulus, modulus];
  let [x0, x1] = [1n, 0n];
  while (new_ !== 0n) {
    const quotient = old_ / new_;
    [old_, new_] = [new_, old_ - quotient * new_];
    [x0, x1] = [x1, x0 - quotient * x1];
  }
  if (old_ !== 1n) throw new Error("Value has no inverse on this curve.");
  return ((x0 % modulus) + modulus) % modulus;
};

type Point = { x: bigint; y: bigint } | null;

const P256 = {
  p: 0xffffffff00000001000000000000000000000000ffffffffffffffffffffffffn,
  a: 0xffffffff00000001000000000000000000000000fffffffffffffffffffffffcn,
  b: 0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604bn,
  n: 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n,
  gx: 0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296n,
  gy: 0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5n,
};

const pointAdd = (left: Point, right: Point): Point => {
  if (!left) return right;
  if (!right) return left;
  const { p } = P256;
  if (left.x === right.x && (left.y + right.y) % p === 0n) return null;
  let lambda: bigint;
  if (left.x === right.x && left.y === right.y) {
    lambda = ((3n * left.x * left.x + P256.a) * modInv(2n * left.y, p)) % p;
  } else {
    lambda = ((right.y - left.y) * modInv(right.x - left.x, p)) % p;
  }
  const x = (lambda * lambda - left.x - right.x) % p;
  const y = (lambda * (left.x - x) - left.y) % p;
  return { x: (x + p) % p, y: (y + p) % p };
};

const pointMul = (point: Point, scalar: bigint): Point => {
  let result: Point = null;
  let addend = point;
  let k = scalar;
  while (k > 0n) {
    if (k & 1n) result = pointAdd(result, addend);
    addend = pointAdd(addend, addend);
    k >>= 1n;
  }
  return result;
};

/* ------------------------------------------------------------ key parsing -- */

type Cursor = { data: Uint8Array; pos: number };

const readUint = (cursor: Cursor, size: number): number => {
  let value = 0;
  for (let index = 0; index < size; index += 1) value = (value << 8) | cursor.data[cursor.pos + index];
  cursor.pos += size;
  return value >>> 0;
};

const readMpi = (cursor: Cursor): Uint8Array => {
  const bits = readUint(cursor, 2);
  const size = Math.ceil(bits / 8);
  const value = cursor.data.subarray(cursor.pos, cursor.pos + size);
  cursor.pos += size;
  return value;
};

const hex = (bytes: Uint8Array): string =>
  [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");

function parseKeyPacket(body: Uint8Array, primary: boolean): ToolOutcome<OpenPgpKey> {
  const cursor: Cursor = { data: body, pos: 0 };
  const version = readUint(cursor, 1);
  if (version !== 4) return fail(`Only version 4 keys are supported here (this one is version ${version}).`);
  const created = readUint(cursor, 4);
  const algorithm = readUint(cursor, 1);

  // The fingerprint covers 0x99, the two-byte length, then this body.
  const length = body.length;
  const hashInput = new Uint8Array(3 + length);
  hashInput[0] = 0x99;
  hashInput[1] = (length >> 8) & 0xff;
  hashInput[2] = length & 0xff;
  hashInput.set(body, 3);
  const fingerprint = hex(sha1(hashInput));
  const keyId = fingerprint.slice(-16).toUpperCase();

  // Material starts after version (1), creation time (4) and algorithm (1).
  const material = body.subarray(6);
  return ok({ keyId, fingerprint, algorithm, created, userIds: [], material, primary });
}

/** Collect keys and their user ids from an armored public key block. */
export function parsePublicKeys(text: string): ToolOutcome<OpenPgpKey[]> {
  const armored = dearmor(text);
  if (!armored.ok) return armored;
  if (!/PUBLIC KEY/.test(armored.value.type)) return fail(`That armor holds a ${armored.value.type}, not a public key.`);
  const packets = parsePackets(armored.value.bytes);
  if (!packets.ok) return packets;

  const keys: OpenPgpKey[] = [];
  let current: OpenPgpKey | null = null;
  for (const packet of packets.value) {
    if (packet.tag === 6) {
      const parsed = parseKeyPacket(packet.body, true);
      if (!parsed.ok) return parsed;
      current = parsed.value;
      keys.push(current);
    } else if (packet.tag === 14) {
      const parsed = parseKeyPacket(packet.body, false);
      if (parsed.ok) keys.push(parsed.value);
    } else if (packet.tag === 13 && current) {
      current.userIds.push(new TextDecoder().decode(packet.body));
    }
  }
  if (keys.length === 0) return fail("No public key packet was found in the armor.");
  return ok(keys);
}

/* -------------------------------------------------------- signature parse -- */

const KEY_ID_SUBPACKET = 16;
const CREATED_SUBPACKET = 2;
const ISSUER_FINGERPRINT_SUBPACKET = 33;

export function parseSignature(text: string): ToolOutcome<SignatureInfo> {
  const armored = dearmor(text);
  if (!armored.ok) return armored;
  if (!/SIGNATURE/.test(armored.value.type)) return fail(`That armor holds a ${armored.value.type}, not a signature.`);
  const packets = parsePackets(armored.value.bytes);
  if (!packets.ok) return packets;
  const packet = packets.value.find((entry) => entry.tag === 2);
  if (!packet) return fail("The armor contains no signature packet.");

  const cursor: Cursor = { data: packet.body, pos: 0 };
  const version = readUint(cursor, 1);
  if (version !== 4) return fail(`Only version 4 signatures are supported here (this one is version ${version}).`);
  const sigType = readUint(cursor, 1);
  const pubAlgo = readUint(cursor, 1);
  const hashAlgo = readUint(cursor, 1);
  const hashedLength = readUint(cursor, 2);
  const hashedStart = 6;
  const hashedData = packet.body.subarray(0, hashedStart + hashedLength);
  const hashedSubs = packet.body.subarray(hashedStart, hashedStart + hashedLength);
  cursor.pos = hashedStart + hashedLength;
  const unhashedLength = readUint(cursor, 2);
  const unhashedSubs = packet.body.subarray(cursor.pos, cursor.pos + unhashedLength);
  cursor.pos += unhashedLength;
  cursor.pos += 2; // left 16 bits of the digest, a hint only

  const mpiCount = pubAlgo === 1 || pubAlgo === 3 ? 1 : 2;
  const signatureMpis: Uint8Array[] = [];
  for (let index = 0; index < mpiCount; index += 1) signatureMpis.push(readMpi(cursor));

  const readSubpackets = (data: Uint8Array) => {
    const result: { type: number; body: Uint8Array }[] = [];
    let offset = 0;
    while (offset < data.length) {
      const first = data[offset];
      let length = 0;
      let header = 0;
      if (first < 192) {
        length = first;
        header = 1;
      } else if (first < 255) {
        length = ((first - 192) << 8) + data[offset + 1] + 192;
        header = 2;
      } else {
        length = (data[offset + 1] << 24) | (data[offset + 2] << 16) | (data[offset + 3] << 8) | data[offset + 4];
        header = 5;
      }
      const type = data[offset + header] & 0x7f;
      const body = data.subarray(offset + header + 1, offset + header + length);
      result.push({ type, body });
      offset += header + length;
    }
    return result;
  };

  const subs = [...readSubpackets(hashedSubs), ...readSubpackets(unhashedSubs)];
  const issuer = subs.find((sub) => sub.type === KEY_ID_SUBPACKET);
  const fingerprintSub = subs.find((sub) => sub.type === ISSUER_FINGERPRINT_SUBPACKET);
  const createdSub = subs.find((sub) => sub.type === CREATED_SUBPACKET);

  const issuerKeyId = issuer
    ? hex(issuer.body).toUpperCase()
    : fingerprintSub
      ? hex(fingerprintSub.body.subarray(fingerprintSub.body.length - 8)).toUpperCase()
      : null;
  const created = createdSub
    ? createdSub.body.reduce((value, byte) => (value << 8) | byte, 0) >>> 0
    : null;

  return ok({ version, sigType, pubAlgo, hashAlgo, hashedData, issuerKeyId, created, signatureMpis });
}

/* -------------------------------------------------------------- verifying -- */

const DIGEST_INFO: Record<number, string> = {
  2: "3021300906052b0e03021a05000414",
  8: "3031300d060960864801650304020105000420",
  10: "3051300d060960864801650304020305000440",
};

const mpiToBigInt = (mpi: Uint8Array) => bytesToBigInt(mpi);

function rsaVerify(body: Uint8Array, signature: Uint8Array, hash: Uint8Array, hashAlgo: number): boolean {
  const prefix = DIGEST_INFO[hashAlgo];
  if (!prefix) return false;
  // `material` starts at the n MPI: version, time and algorithm are already stripped.
  const cursor: Cursor = { data: body, pos: 0 };
  const n = mpiToBigInt(readMpi(cursor));
  const e = mpiToBigInt(readMpi(cursor));
  const k = Math.ceil(n.toString(2).length / 8);
  const s = mpiToBigInt(signature);
  if (s >= n) return false;

  // EM = 0x00 || 0x01 || 0xFF… || 0x00 || DigestInfo || H
  const em = bigIntToBytes(modPow(s, e, n), k);
  if (em[0] !== 0x00 || em[1] !== 0x01) return false;
  let index = 2;
  while (index < em.length && em[index] === 0xff) index += 1;
  if (index - 2 < 8 || em[index] !== 0x00) return false;
  return hex(em.subarray(index + 1)) === `${prefix}${hex(hash)}`;
}

function ecdsaVerify(body: Uint8Array, signatureR: Uint8Array, signatureS: Uint8Array, hash: Uint8Array): boolean {
  const cursor: Cursor = { data: body, pos: 0 };
  const oidLength = readUint(cursor, 1);
  const oid = body.subarray(cursor.pos, cursor.pos + oidLength);
  cursor.pos += oidLength;
  // P-256: 2A 86 48 CE 3D 03 01 07
  if (hex(oid) !== "2a8648ce3d030107") return false;
  const point = readMpi(cursor);
  if (point.length !== 65 || point[0] !== 0x04) return false;
  const q = { x: bytesToBigInt(point.subarray(1, 33)), y: bytesToBigInt(point.subarray(33, 65)) };

  const r = mpiToBigInt(signatureR);
  const s = mpiToBigInt(signatureS);
  const { n } = P256;
  if (r <= 0n || r >= n || s <= 0n || s >= n) return false;
  // The digest is the message; ECDSA truncates it to the curve size.
  const z = bytesToBigInt(hash);
  const w = modInv(s, n);
  const u1 = (z * w) % n;
  const u2 = (r * w) % n;
  const point1 = pointMul({ x: P256.gx, y: P256.gy }, u1);
  const point2 = pointMul(q, u2);
  const sum = pointAdd(point1, point2);
  if (!sum) return false;
  return sum.x % n === r;
}

async function eddsaVerify(body: Uint8Array, signature: Uint8Array, hash: Uint8Array): Promise<boolean | null> {
  const cursor: Cursor = { data: body, pos: 0 };
  const oidLength = readUint(cursor, 1);
  const oid = body.subarray(cursor.pos, cursor.pos + oidLength);
  cursor.pos += oidLength;
  // Ed25519: 2B 06 01 04 01 DA 47 0F 01
  if (hex(oid) !== "2b06010401da470f01") return false;
  const point = readMpi(cursor);
  const raw = point[0] === 0x40 ? point.subarray(1) : point;
  if (raw.length !== 32) return false;
  if (signature.length !== 64) return false;
  try {
    const key = await crypto.subtle.importKey("raw", raw, { name: "Ed25519" }, false, ["verify"]);
    return await crypto.subtle.verify({ name: "Ed25519" }, key, signature, hash);
  } catch {
    return null;
  }
}

/** Verify a detached signature over `message` with the given armored key. */
export async function verifyDetached(
  message: string,
  signatureText: string,
  keyText: string,
): Promise<ToolOutcome<VerifyResult>> {
  const keys = parsePublicKeys(keyText);
  if (!keys.ok) return keys;
  const signature = parseSignature(signatureText);
  if (!signature.ok) return signature;

  const info = signature.value;
  const hashName = HASH_NAMES[info.hashAlgo] ?? `hash ${info.hashAlgo}`;
  const algoName = ALGO_NAMES[info.pubAlgo] ?? `algorithm ${info.pubAlgo}`;

  if (!DIGEST_INFO[info.hashAlgo] && info.pubAlgo !== 22) {
    return fail(`${hashName} signatures of this kind are not supported here; SHA-1, SHA-256 and SHA-512 are.`);
  }

  const candidate = info.issuerKeyId
    ? keys.value.find((key) => key.keyId === info.issuerKeyId)
    : undefined;
  if (!candidate) {
    const known = keys.value.map((key) => key.keyId).join(", ");
    return fail(
      `The key block has no key ${info.issuerKeyId ?? "(unnamed in the signature)"} to verify with; it holds ${known}.`,
    );
  }
  if (candidate.algorithm !== info.pubAlgo) {
    return fail(
      `The signature was made with ${algoName} but key ${candidate.keyId} is ${ALGO_NAMES[candidate.algorithm] ?? candidate.algorithm}.`,
    );
  }

  const trailer = new Uint8Array(info.hashedData.length + 6);
  trailer.set(info.hashedData);
  trailer[info.hashedData.length] = 0x04;
  trailer[info.hashedData.length + 1] = 0xff;
  const length = info.hashedData.length;
  trailer[info.hashedData.length + 2] = (length >>> 24) & 0xff;
  trailer[info.hashedData.length + 3] = (length >>> 16) & 0xff;
  trailer[info.hashedData.length + 4] = (length >>> 8) & 0xff;
  trailer[info.hashedData.length + 5] = length & 0xff;

  const messageBytes = new TextEncoder().encode(message);
  const combined = new Uint8Array(messageBytes.length + trailer.length);
  combined.set(messageBytes);
  combined.set(trailer, messageBytes.length);

  const hash = digest(info.hashAlgo, combined);
  if (!hash) return fail(`Cannot compute ${hashName} here.`);

  let valid = false;
  let reason: string | null = null;

  if (candidate.algorithm === 1 || candidate.algorithm === 3 || candidate.algorithm === 2) {
    valid = rsaVerify(candidate.material, info.signatureMpis[0], hash, info.hashAlgo);
    if (!valid) reason = "The RSA signature does not match this key and message.";
  } else if (candidate.algorithm === 19) {
    if (info.signatureMpis.length !== 2) return fail("The ECDSA signature is missing one of its two integers.");
    valid = ecdsaVerify(candidate.material, info.signatureMpis[0], info.signatureMpis[1], hash);
    if (!valid) reason = "The ECDSA signature does not match this key and message.";
  } else if (candidate.algorithm === 22) {
    // EdDSA keeps r and s in two separate MPIs; Ed25519 wants them joined.
    const joined = new Uint8Array(info.signatureMpis.reduce((total, mpi) => total + mpi.length, 0));
    let cursor = 0;
    for (const mpi of info.signatureMpis) {
      joined.set(mpi, cursor);
      cursor += mpi.length;
    }
    const outcome = await eddsaVerify(candidate.material, joined, hash);
    if (outcome === null) return fail("This browser cannot verify Ed25519 signatures; try a current Chrome, Edge or Safari.");
    valid = outcome;
    if (!valid) reason = "The EdDSA signature does not match this key and message.";
  } else {
    return fail(`${algoName} keys are not supported for verification here.`);
  }

  return ok({
    valid,
    signer: candidate.userIds[0] ?? null,
    keyId: candidate.keyId,
    algorithm: algoName,
    hash: hashName,
    created: info.created,
    reason,
  });
}

export const SIG_TYPE_NAMES = SIG_TYPES;
