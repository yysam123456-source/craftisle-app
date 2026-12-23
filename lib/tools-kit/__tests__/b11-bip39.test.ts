import { describe, expect, it } from "vitest";
import { bitsToBytes, bitsToHex, bytesToBits, entropyBytesForWords, entropyToMnemonic, mnemonicToEntropy, mnemonicToSeed, numberedWords, randomEntropy, toHex } from "../bip39";
import { BIP39_ENGLISH, wordIndex } from "../bip39-english";

const ABANDON = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";

describe("wordlist", () => {
  it("holds 2048 sorted words", () => {
    expect(BIP39_ENGLISH).toHaveLength(2048);
    const copy = [...BIP39_ENGLISH];
    copy.sort();
    expect(copy).toEqual([...BIP39_ENGLISH]);
  });

  it("finds words case-insensitively and rejects unknown ones", () => {
    expect(wordIndex("Abandon")).toBe(0);
    expect(wordIndex("zoo")).toBe(2047);
    expect(wordIndex("notaword")).toBe(-1);
  });
});

describe("bit helpers", () => {
  it("round-trips bytes through bits", () => {
    const bytes = new Uint8Array([0b10110001, 0b00001111]);
    expect(bitsToBytes(bytesToBits(bytes))).toEqual(bytes);
  });

  it("formats bits as hex", () => {
    expect(bitsToHex(bytesToBits(new Uint8Array([0xde, 0xad])))).toBe("dead");
  });

  it("maps word counts to entropy sizes", () => {
    expect(entropyBytesForWords(12)).toBe(16);
    expect(entropyBytesForWords(15)).toBe(20);
    expect(entropyBytesForWords(24)).toBe(32);
    expect(() => entropyBytesForWords(13)).toThrow();
  });
});

describe("entropyToMnemonic", () => {
  it("matches the all-zero BIP-39 vector", async () => {
    expect(await entropyToMnemonic(new Uint8Array(16))).toBe(ABANDON);
  });

  it("matches the all-ones vector", async () => {
    const phrase = await entropyToMnemonic(new Uint8Array(16).fill(0xff));
    expect(phrase).toBe("zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo wrong");
  });

  it("rejects entropy of the wrong length", async () => {
    await expect(entropyToMnemonic(new Uint8Array(15))).rejects.toThrow();
  });
});

describe("mnemonicToEntropy", () => {
  it("recovers the entropy and the checksum", async () => {
    const parts = await mnemonicToEntropy(ABANDON);
    expect(parts.valid).toBe(true);
    expect(parts.entropyHex).toBe("00".repeat(16));
    expect(parts.checksumBits).toBe(4);
    expect(parts.words).toHaveLength(12);
  });

  it("flags a broken checksum without throwing", async () => {
    const parts = await mnemonicToEntropy(ABANDON.replace("about", "abandon"));
    expect(parts.valid).toBe(false);
  });

  it("rejects unknown words and wrong counts", async () => {
    await expect(mnemonicToEntropy(ABANDON.replace("about", "zzzz"))).rejects.toThrow(/not in the BIP-39/);
    await expect(mnemonicToEntropy("abandon abandon")).rejects.toThrow(/12, 15, 18, 21 or 24/);
  });
});

describe("mnemonicToSeed", () => {
  it("matches the official TREZOR vector", async () => {
    const seed = await mnemonicToSeed(ABANDON, "TREZOR");
    expect(toHex(seed)).toBe(
      "c55257c360c07c72029aebc1b53c05ed0362ada38ead3e3e9efa3708e53495531f09a6987599d18264c1e1c92f2cf141630c7a3c4ab7c81b2f001698e7463b04",
    );
  });

  it("changes with the passphrase", async () => {
    const plain = await mnemonicToSeed(ABANDON);
    const withPass = await mnemonicToSeed(ABANDON, "hunter2");
    expect(toHex(plain)).not.toBe(toHex(withPass));
  });
});

describe("randomEntropy", () => {
  it("returns the requested size and varies", () => {
    const a = randomEntropy(32);
    const b = randomEntropy(32);
    expect(a).toHaveLength(32);
    expect(toHex(a)).not.toBe(toHex(b));
  });
});

describe("numberedWords", () => {
  it("numbers each word for a backup sheet", () => {
    const rows = numberedWords(ABANDON);
    expect(rows[0]).toEqual({ position: 1, word: "abandon" });
    expect(rows[11]).toEqual({ position: 12, word: "about" });
  });
});
