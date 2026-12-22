import { describe, expect, it } from "vitest";
import { dearmor, parsePackets, parsePublicKeys, parseSignature } from "../openpgp";
import { generatePgpKey } from "../pgp-keygen";

/**
 * The generated keys are checked structurally here. Cryptographically they were
 * checked against PGPy: it imports both halves, reports the same fingerprint,
 * signs with the private key, and the signature verifies; the self-signature was
 * verified separately with Python's cryptography package (Prehashed).
 */

/** Slice the self-signature packet out of the key block, header included, and armour it. */
const extractSignatureArmor = (publicKey: string) => {
  const armored = dearmor(publicKey);
  if (!armored.ok) throw new Error("public key armor did not decode");
  const bytes = armored.value.bytes;
  let offset = 0;
  while (offset < bytes.length) {
    const start = offset;
    const tag = bytes[offset] & 0x3f;
    const first = bytes[offset + 1];
    let length: number;
    let bodyStart: number;
    if (first < 192) {
      length = first;
      bodyStart = offset + 2;
    } else if (first < 224) {
      length = ((first - 192) << 8) + bytes[offset + 2] + 192;
      bodyStart = offset + 3;
    } else {
      length = (bytes[offset + 2] << 24) | (bytes[offset + 3] << 16) | (bytes[offset + 4] << 8) | bytes[offset + 5];
      bodyStart = offset + 6;
    }
    if (tag === 2) {
      const slice = bytes.subarray(start, bodyStart + length);
      let binary = "";
      for (const byte of slice) binary += String.fromCharCode(byte);
      const base64 = btoa(binary).replace(/(.{1,64})/g, "$1\n").trimEnd();
      return `-----BEGIN PGP SIGNATURE-----\n\n${base64}\n-----END PGP SIGNATURE-----\n`;
    }
    offset = bodyStart + length;
  }
  throw new Error("no self-signature packet");
};

describe("generatePgpKey", () => {
  it("rejects an incomplete user id instead of inventing one", async () => {
    const missingName = await generatePgpKey({ name: "  ", email: "a@b.c", algorithm: "ed25519" });
    expect(missingName.ok).toBe(false);
    const badEmail = await generatePgpKey({ name: "Someone", email: "not-an-email", algorithm: "ed25519" });
    expect(badEmail.ok).toBe(false);
  });

  it("generates an Ed25519 key that parses back to the same fingerprint", async () => {
    const result = await generatePgpKey({ name: "Craftisle Test", email: "test@example.com", algorithm: "ed25519" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const bundle = result.value;

    expect(bundle.fingerprint).toMatch(/^[0-9A-F]{40}$/);
    expect(bundle.keyId).toBe(bundle.fingerprint.slice(-16));
    expect(bundle.userId).toBe("Craftisle Test <test@example.com>");

    const keys = parsePublicKeys(bundle.publicKey);
    expect(keys.ok).toBe(true);
    if (!keys.ok) return;
    expect(keys.value[0].algorithm).toBe(22);
    expect(keys.value[0].fingerprint.toUpperCase()).toBe(bundle.fingerprint);
    expect(keys.value[0].keyId).toBe(bundle.keyId);
    expect(keys.value[0].userIds[0]).toBe(bundle.userId);
  }, 20000);

  it("generates an RSA 2048 key with a certifying self-signature", async () => {
    const result = await generatePgpKey({ name: "Craftisle Test", email: "test@example.com", algorithm: "rsa-2048" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const bundle = result.value;

    const keys = parsePublicKeys(bundle.publicKey);
    expect(keys.ok).toBe(true);
    if (!keys.ok) return;
    expect(keys.value[0].algorithm).toBe(1);
    expect(keys.value[0].fingerprint.toUpperCase()).toBe(bundle.fingerprint);

    const signature = parseSignature(extractSignatureArmor(bundle.publicKey));
    expect(signature.ok).toBe(true);
    if (!signature.ok) return;
    expect(signature.value.sigType).toBe(0x13);
    expect(signature.value.pubAlgo).toBe(1);
    expect(signature.value.hashAlgo).toBe(8);
    expect(signature.value.issuerKeyId).toBe(bundle.keyId);
    expect(signature.value.created).toBe(bundle.created);
  }, 30000);

  it("exports a private block whose first packet is an unencrypted secret key", async () => {
    const result = await generatePgpKey({ name: "Craftisle Test", email: "test@example.com", algorithm: "ed25519" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.privateKey).toContain("BEGIN PGP PRIVATE KEY BLOCK");
    const armored = dearmor(result.value.privateKey);
    expect(armored.ok).toBe(true);
    if (!armored.ok) return;
    const packets = parsePackets(armored.value.bytes);
    expect(packets.ok).toBe(true);
    if (!packets.ok) return;
    expect(packets.value[0].tag).toBe(5);
    // version 4, four bytes of time, one byte of algorithm, then the public material
    expect(packets.value[0].body[0]).toBe(4);
    expect(packets.value.map((packet) => packet.tag)).toEqual([5, 13, 2]);
  }, 20000);

  it("adds the comment to the user id when one is given", async () => {
    const result = await generatePgpKey({
      name: "Craftisle Test",
      email: "test@example.com",
      comment: "work",
      algorithm: "ed25519",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.userId).toBe("Craftisle Test (work) <test@example.com>");
  }, 20000);
});
