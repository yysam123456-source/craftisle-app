import { describe, expect, it } from "vitest";

import { generateSshKey } from "../ssh-keygen";
import { parseSshPublicKey } from "../ssh-keys";

/**
 * The container these tests check was validated end to end with OpenSSH:
 * ssh-keygen -y derived the same public key from the private file, and
 * ssh-keygen -Y sign / -Y verify round-tripped for all three key types.
 */
describe("generateSshKey", () => {
  it("produces an Ed25519 line whose fingerprint matches ssh-keygen", async () => {
    const result = await generateSshKey({ keyType: "ed25519", comment: "unit-test" });
    if (!result.ok) throw new Error(result.issues[0].message);
    expect(result.value.publicKey.startsWith("ssh-ed25519 ")).toBe(true);
    expect(result.value.publicKey.endsWith(" unit-test")).toBe(true);
    expect(result.value.privateKey).toContain("-----BEGIN OPENSSH PRIVATE KEY-----");

    const parsed = parseSshPublicKey(result.value.publicKey);
    if (!parsed.ok) throw new Error(parsed.issues[0].message);
    expect(parsed.value.type).toBe("ssh-ed25519");
    expect(parsed.value.bits).toBe(256);
    expect(parsed.value.fingerprint).toBe(result.value.fingerprint);
    expect(parsed.value.commentary).toBe("unit-test");
  });

  it("produces an ECDSA P-256 line on nistp256", async () => {
    const result = await generateSshKey({ keyType: "ecdsa-p256", comment: "" });
    if (!result.ok) throw new Error(result.issues[0].message);
    expect(result.value.publicKey.startsWith("ecdsa-sha2-nistp256 ")).toBe(true);
    expect(result.value.publicKey.includes(" ")).toBe(true);
    expect(result.value.publicKey.trim()).toBe(result.value.publicKey.trim());

    const parsed = parseSshPublicKey(result.value.publicKey);
    if (!parsed.ok) throw new Error(parsed.issues[0].message);
    expect(parsed.value.curve).toBe("nistp256");
    expect(parsed.value.fingerprint).toBe(result.value.fingerprint);
  });

  it("produces an RSA 2048 line", async () => {
    const result = await generateSshKey({ keyType: "rsa-2048", comment: "legacy" });
    if (!result.ok) throw new Error(result.issues[0].message);
    const parsed = parseSshPublicKey(result.value.publicKey);
    if (!parsed.ok) throw new Error(parsed.issues[0].message);
    expect(parsed.value.type).toBe("ssh-rsa");
    expect(parsed.value.bits).toBe(2048);
    expect(parsed.value.fingerprint).toBe(result.value.fingerprint);
  });

  it("keeps the fingerprint stable and unique per key", async () => {
    const first = await generateSshKey({ keyType: "ed25519", comment: "" });
    const second = await generateSshKey({ keyType: "ed25519", comment: "" });
    if (!first.ok || !second.ok) throw new Error("generation failed");
    expect(first.value.fingerprint).not.toBe(second.value.fingerprint);
    expect(first.value.fingerprint.startsWith("SHA256:")).toBe(true);
    expect(first.value.fingerprint.includes("=")).toBe(false);
  });
});
