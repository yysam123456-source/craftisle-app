import { describe, expect, it } from "vitest";
import { dearmor, parsePublicKeys, parseSignature, sha1, sha512, verifyDetached } from "../openpgp";

/**
 * Vectors were signed by an independent OpenPGP implementation (PGPy) over the
 * string below, then verified a second time with Python's cryptography package
 * using Prehashed digests. Nothing here was produced by the code under test.
 */
const MESSAGE = "craftisle signature test\n";

const RSA_PUB = `-----BEGIN PGP PUBLIC KEY BLOCK-----

xsBNBGsqY0sBCACj2fsgchq+7tG0oT32SOXYMJrWXITGPWEToHqnD0f847L/NiWL
PI3ZxrkOW///mBlltnINnIgLzSGZyM7XD3tdFDD6Jpqxe13XzcmFMO4aKkiLBQ6e
3v3oE9Ci6oKptJIFw3x7UEXngyxcY/4qXvcTH3cprvQlpUdTSaJaWA8OTPhdjJEf
e92iIMWKYW55aoUUuh13UW7cR3cjTfQfWSBhlFvrtJ69txIs2pE3UmPmhSqaC4ov
GKln9RyEaYNe6IB7qJCBsDTkiY6oSUrf4nI9mS7P322Imvx9C6UsJnSkAfWf4Q1w
SfvDwC1TBarbvqqBIQ09YOJih/W7sEO6/lLTABEBAAHNIUNyYWZ0aXNsZSBUZXN0
IDx0ZXN0QGV4YW1wbGUuY29tPsLAfAQTAQgAJgUCaypjSwIbAgIVCAIeARYhBH6b
TPcG4gLk4RVA9PpDjJFjqbboAAoJEPpDjJFjqbboPu4H/11ICp8kVYgXJabAkdmG
3hTkb1UfjmuNfRP15XVKgWwEu8OqACaM0wjjWPEhkPwpqdevodMf3xRyk+dHmrZg
j0eYfHnIhzolSv1LncrnIxp/usBZpt15aH4BlofPXOSBPT7obbdY30vqfEwgmwwX
h6/PsGne1KSdlv06fv9CocXWM9foDYd4gotpmbAKL+UC78Xtj4+R24Amm1vNGK9Y
riYiCAlH9RdT9pq6GpDVFQssgd06K7PgrhO08KVVQtDYdFmQNU6zDnWXwhuXR4nc
pYv7mpc8bM4CF0safSPSiKTYjJ4zahF4+x7CgBqM8DSwO8V+h+WdqLXLvem+0Njb
OwQ=
=T+Cu
-----END PGP PUBLIC KEY BLOCK-----`;

const ECDSA_PUB = `-----BEGIN PGP PUBLIC KEY BLOCK-----

xlIEaypjUhMIKoZIzj0DAQcCAwR9dFAoVAVUUkyD1mvE6uj44JiadjBYNnTgOy0M
06b+FcngB6z0CQkD9RPuBJKV3sE/kwHXTc+n48rbmjdN7o5MzSFDcmFmdGlzbGUg
VGVzdCA8dGVzdEBleGFtcGxlLmNvbT7CfgQTEwgAJgUCaypjUgIbAgIVCAIeARYh
BL94YlFD+7VSnCRRc3JCPhGbD0dHAAoJEHJCPhGbD0dH/zsBAJ3HP/kFA2Ywa7jI
R027aN3yE8BYGg8r/I50vexIBavwAP0fIO3uhxHerlW8cdbYNZUyHCQOEPgoQARR
4jX2W0QcOA==
=EIAJ
-----END PGP PUBLIC KEY BLOCK-----`;

const EDDSA_PUB = `-----BEGIN PGP PUBLIC KEY BLOCK-----

xjMEaypjUhYJKwYBBAHaRw8BAQdAcXUmH0trWQWGRYd5ZV2XdQvktBsWYuVEju53
ZyfRourNIUNyYWZ0aXNsZSBUZXN0IDx0ZXN0QGV4YW1wbGUuY29tPsJ+BBMWCAAm
BQJrKmNSAhsCAhUIAh4BFiEEnBK9WQv0wieFZPFnQtD95BHVKysACgkQQtD95BHV
KystrgEAvHFruH8HuYHq6Y5kWZQ2gyR7fqKz4MnXYzpbneCGt/wBAPkqNFFc4oAF
/3UYOkQZssp6UBVDXM0oijCzumFfhfQI
=Z1Yh
-----END PGP PUBLIC KEY BLOCK-----`;

const RSA_SIG = `-----BEGIN PGP SIGNATURE-----

wsBzBAABCAAdBQJrKmNLFiEEfptM9wbiAuThFUD0+kOMkWOptugACgkQ+kOMkWOp
tugcIgf8CKtzu35dTUJvQrC3ZiSGAoDUFVCgBrSwfCXjVuvsNl7xZ60RuuQejESc
8hdQldraU1V4EVr0g3mEsTHzLMAcC2FHB8tcWfoKcfJLj5lajriTh/jxXWGyZFoR
pXEj7qy3oJP+cYrFxt3LoObdAhZ7eDmeaBNLB2NXvkO65S7JB57BFu4wtur8vMem
AF1rYcbXk/uf1rNwezjLZMK4EYTy0+BXje5hEkck9eBJg7LsMvlJ3G4d+6Qu2k0v
hC7sTKTh3BL/PLn/VFGMQonWncCxIVRnE7LEPDsftDqmHDY66i1ioySw0WeVfRkQ
rR6VgUdmVa5nYO+OINWEU3gkqvmUSA==
=inTf
-----END PGP SIGNATURE-----`;

const ECDSA_SIG = `-----BEGIN PGP SIGNATURE-----

wnUEABMIAB0FAmsqY1IWIQS/eGJRQ/u1UpwkUXNyQj4Rmw9HRwAKCRByQj4Rmw9H
R7LPAPsELVaRTkMH0IULsNT4XptODEbd1bkqwWZDXd3mrlP1AAD/by1NBygalWAf
Dliz8AR4OvTCMn82qX5QN9Tk6dwjvRI=
=7c4G
-----END PGP SIGNATURE-----`;

const EDDSA_SIG = `-----BEGIN PGP SIGNATURE-----

wnUEABYIAB0FAmsqY1IWIQScEr1ZC/TCJ4Vk8WdC0P3kEdUrKwAKCRBC0P3kEdUr
KwyBAP9Y4jnzvHDd17xBnrVv9IR2+oJ7RVLPHzfP6Jx3GAjzfQEAvPszr31PzXfw
3I2krDUDKtOZDd1rNnPsNS4i0djO2gA=
=y1uh
-----END PGP SIGNATURE-----`;


describe("openpgp armor and packets", () => {
  it("rejects text that is not armored", () => {
    const result = dearmor("nothing to see here");
    expect(result.ok).toBe(false);
  });

  it("reads the key id, fingerprint and user id", () => {
    const keys = parsePublicKeys(RSA_PUB);
    expect(keys.ok).toBe(true);
    if (!keys.ok) return;
    expect(keys.value[0].keyId).toBe("FA438C9163A9B6E8");
    expect(keys.value[0].fingerprint).toHaveLength(40);
    expect(keys.value[0].fingerprint).toMatch(/^[0-9a-f]{40}$/);
    expect(keys.value[0].userIds[0]).toContain("Craftisle Test");
  });

  it("reads the signature algorithm, hash and issuer", () => {
    const sig = parseSignature(ECDSA_SIG);
    expect(sig.ok).toBe(true);
    if (!sig.ok) return;
    expect(sig.value.sigType).toBe(0);
    expect(sig.value.pubAlgo).toBe(19);
    expect(sig.value.hashAlgo).toBe(8);
    expect(sig.value.issuerKeyId).toBe("72423E119B0F4747");
  });
});

describe("openpgp detached signature verification", () => {
  it("verifies an RSA signature", async () => {
    const result = await verifyDetached(MESSAGE, RSA_SIG, RSA_PUB);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.valid).toBe(true);
    expect(result.value.algorithm).toBe("RSA");
    expect(result.value.hash).toBe("SHA-256");
    expect(result.value.keyId).toBe("FA438C9163A9B6E8");
  });

  it("verifies an ECDSA P-256 signature", async () => {
    const result = await verifyDetached(MESSAGE, ECDSA_SIG, ECDSA_PUB);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.valid).toBe(true);
    expect(result.value.algorithm).toBe("ECDSA");
  });

  it("verifies an EdDSA Ed25519 signature", async () => {
    const result = await verifyDetached(MESSAGE, EDDSA_SIG, EDDSA_PUB);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.valid).toBe(true);
    expect(result.value.algorithm).toBe("EdDSA");
  });

  it("fails when the message changes", async () => {
    const result = await verifyDetached("craftisle signature test!\n", RSA_SIG, RSA_PUB);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.valid).toBe(false);
    expect(result.value.reason).toContain("RSA");
  });

  it("says so when the key block has no copy of the signing key", async () => {
    const result = await verifyDetached(MESSAGE, RSA_SIG, ECDSA_PUB);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues[0].message).toContain("FA438C9163A9B6E8");
  });

  it("explains a missing armor block instead of guessing", async () => {
    const result = await verifyDetached(MESSAGE, "not a signature", RSA_PUB);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues[0].message).toContain("armor");
  });
});

describe("openpgp hash helpers", () => {
  it("matches the published SHA-1 vector", () => {
    const hex = [...sha1(new TextEncoder().encode("abc"))].map((b) => b.toString(16).padStart(2, "0")).join("");
    expect(hex).toBe("a9993e364706816aba3e25717850c26c9cd0d89d");
  });

  it("matches the published SHA-512 vector", () => {
    const hex = [...sha512(new TextEncoder().encode("abc"))].map((b) => b.toString(16).padStart(2, "0")).join("");
    expect(hex).toBe(
      "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f",
    );
  });
});
