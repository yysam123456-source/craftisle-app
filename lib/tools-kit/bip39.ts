/**
 * BIP-39 mnemonics: entropy in, words out, and the reverse.
 *
 * The checksum is the first `entropyBits / 32` bits of SHA-256 over the
 * entropy, appended before the bit string is split into 11-bit word indices.
 * Hashing and PBKDF2 come from @noble/hashes, imported lazily so tool pages
 * that never touch a seed phrase do not pay for them.
 */

import { BIP39_ENGLISH, wordIndex } from "./bip39-english";

export const MNEMONIC_LENGTHS = [12, 15, 18, 21, 24] as const;
export type MnemonicLength = (typeof MNEMONIC_LENGTHS)[number];

export interface MnemonicParts {
  words: string[];
  /** Hex of the original entropy. */
  entropyHex: string;
  checksumBits: number;
  valid: boolean;
}

async function sha256(data: Uint8Array): Promise<Uint8Array> {
  const mod = (await import("@noble/hashes/sha2.js")) as { sha256: (d: Uint8Array) => Uint8Array };
  return mod.sha256(data);
}

export function bytesToBits(bytes: Uint8Array): number[] {
  const bits: number[] = [];
  for (const byte of bytes) {
    for (let shift = 7; shift >= 0; shift -= 1) bits.push((byte >> shift) & 1);
  }
  return bits;
}

export function bitsToBytes(bits: number[]): Uint8Array {
  const out = new Uint8Array(Math.floor(bits.length / 8));
  for (let i = 0; i < out.length; i += 1) {
    let value = 0;
    for (let j = 0; j < 8; j += 1) value = (value << 1) | (bits[i * 8 + j] ? 1 : 0);
    out[i] = value;
  }
  return out;
}

export function bitsToHex(bits: number[]): string {
  return [...bitsToBytes(bits)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Entropy byte length for a word count: 12 → 16 bytes, 24 → 32 bytes. */
export function entropyBytesForWords(words: number): number {
  const bits = (words * 11 * 32) / 33;
  if (!Number.isInteger(bits) || bits % 8 !== 0) throw new Error(`${words} words is not a valid BIP-39 length.`);
  return bits / 8;
}

export async function entropyToMnemonic(entropy: Uint8Array): Promise<string> {
  const bytes = entropy.length;
  if (![16, 20, 24, 28, 32].includes(bytes)) {
    throw new Error("Entropy must be 16, 20, 24, 28 or 32 bytes (128–256 bits).");
  }
  const checksumLength = (bytes * 8) / 32;
  const hash = await sha256(entropy);
  const bits = [...bytesToBits(entropy), ...bytesToBits(hash).slice(0, checksumLength)];
  const words: string[] = [];
  for (let i = 0; i < bits.length; i += 11) {
    let index = 0;
    for (let j = 0; j < 11; j += 1) index = (index << 1) | (bits[i + j] ? 1 : 0);
    words.push(BIP39_ENGLISH[index]);
  }
  return words.join(" ");
}

/** Parse and verify a phrase: returns the entropy and whether the checksum holds. */
export async function mnemonicToEntropy(phrase: string): Promise<MnemonicParts> {
  const words = phrase.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!MNEMONIC_LENGTHS.includes(words.length as MnemonicLength)) {
    throw new Error(`A BIP-39 phrase has 12, 15, 18, 21 or 24 words; this one has ${words.length}.`);
  }
  const indices = words.map((word) => {
    const index = wordIndex(word);
    if (index < 0) throw new Error(`"${word}" is not in the BIP-39 English list.`);
    return index;
  });
  const bits: number[] = [];
  for (const index of indices) {
    for (let shift = 10; shift >= 0; shift -= 1) bits.push((index >> shift) & 1);
  }
  const checksumBits = bits.length / 33;
  const entropyBits = bits.slice(0, bits.length - checksumBits);
  const checksum = bits.slice(bits.length - checksumBits);
  const entropy = bitsToBytes(entropyBits);
  const hash = await sha256(entropy);
  const expected = bytesToBits(hash).slice(0, checksumBits);
  const valid = expected.every((bit, index) => bit === checksum[index]);
  return { words, entropyHex: bitsToHex(entropyBits), checksumBits, valid };
}

/** Fresh entropy from the platform CSPRNG. */
export function randomEntropy(bytes: number): Uint8Array {
  const out = new Uint8Array(bytes);
  crypto.getRandomValues(out);
  return out;
}

/** BIP-39 seed: PBKDF2-HMAC-SHA512, 2048 rounds, salt "mnemonic" + passphrase. */
export async function mnemonicToSeed(phrase: string, passphrase = ""): Promise<Uint8Array> {
  const normalized = phrase.normalize("NFKD");
  const salt = `mnemonic${passphrase.normalize("NFKD")}`;
  const encoder = new TextEncoder();
  const mod = (await import("@noble/hashes/pbkdf2.js")) as {
    pbkdf2: (hash: unknown, password: Uint8Array, salt: Uint8Array, opts: { c: number; dkLen: number }) => Uint8Array;
  };
  const sha2 = (await import("@noble/hashes/sha2.js")) as { sha512: unknown };
  return mod.pbkdf2(sha2.sha512, encoder.encode(normalized), encoder.encode(salt), { c: 2048, dkLen: 64 });
}

export function toHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Split a phrase into numbered words, for a printable backup sheet. */
export function numberedWords(phrase: string): { position: number; word: string }[] {
  return phrase
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word, index) => ({ position: index + 1, word }));
}
