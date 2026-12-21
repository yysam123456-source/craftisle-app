import { createHash, pbkdf2Sync } from "node:crypto";
import { describe, expect, it } from "vitest";

import {
  argon2Hash,
  argon2Verify,
  bytesToHex,
  derivePbkdf2,
  describeArgon2Params,
  parseArgon2Phc,
  parseScryptParams,
  randomBytes,
  scryptKeyDerivation,
  scryptMemoryBytes,
  sriHashes,
} from "../password-kit";
import {
  luhnCheck,
  parseIdList,
  validateImei,
  validateIsbn,
  validatePrcId,
  validateVin,
} from "../validator-ids";

const ok = <T,>(r: { ok: true; value: T } | { ok: false; issues: { message: string }[] }): T => {
  if (!r.ok) throw new Error(r.issues[0].message);
  return r.value;
};

describe("validator-ids: Luhn and IMEI", () => {
  it("accepts known Luhn vectors", () => {
    expect(luhnCheck("4111111111111111")).toBe(true);
    expect(luhnCheck("490154203237518")).toBe(true);
    expect(luhnCheck("4111111111111112")).toBe(false);
    expect(luhnCheck("abc")).toBe(false);
  });

  it("validates a known IMEI and reports a wrong check digit", () => {
    expect(ok(validateImei("490154203237518")).valid).toBe(true);
    const bad = ok(validateImei("490154203237519"));
    expect(bad.valid).toBe(false);
    expect(bad.reason).toContain("8");
    expect(validateImei("4901542032375").ok).toBe(false);
    expect(ok(validateImei("000000000000000")).valid).toBe(false);
  });
});

describe("validator-ids: ISBN", () => {
  it("accepts both ISBN forms and converts between them", () => {
    const isbn13 = ok(validateIsbn("9780306406157"));
    expect(isbn13.valid).toBe(true);
    expect(isbn13.kind).toBe("13");
    expect(isbn13.converted).toBe("0306406152");

    const isbn10 = ok(validateIsbn("0306406152"));
    expect(isbn10.valid).toBe(true);
    expect(isbn10.kind).toBe("10");
    expect(isbn10.converted).toBe("9780306406157");
  });

  it("handles hyphens and X, and refuses bad input", () => {
    expect(ok(validateIsbn("0-306-40615-2")).valid).toBe(true);
    expect(ok(validateIsbn("0306406153")).valid).toBe(false);
    expect(validateIsbn("12345").ok).toBe(false);
  });
});

describe("validator-ids: PRC resident ID", () => {
  it("validates the documented vector and reports province / date", () => {
    const r = ok(validatePrcId("11010519491231002X"));
    expect(r.valid).toBe(true);
    expect(r.checkChar).toBe("X");
    expect(r.province).toBe("Beijing");
    expect(r.birthDate).toBe("1949-12-31");
    expect(r.sequence).toBe("002");
  });

  it("rejects a wrong check digit and an impossible birth date", () => {
    expect(ok(validatePrcId("110105194912310021")).valid).toBe(false);
    const badDate = ok(validatePrcId("11010519491331002X"));
    expect(badDate.valid).toBe(false);
    expect(badDate.reason).toContain("birth date");
  });

  it("upgrades a 15-digit legacy number", () => {
    const r = ok(validatePrcId("110105491231002"));
    expect(r.upgradedFrom15).toBeTruthy();
    expect(r.valid).toBe(true);
    expect(r.birthDate).toBe("1949-12-31");
  });

  it("parses batch lines", () => {
    expect(parseIdList("a\n\n b \n")).toEqual(["a", "b"]);
  });
});

describe("validator-ids: VIN", () => {
  it("validates a known VIN check digit and decodes the year", () => {
    const r = ok(validateVin("1HGCM82633A004352"));
    expect(r.valid).toBe(true);
    expect(r.checkChar).toBe("3");
    expect(r.year).toBe(2003);
  });

  it("rejects forbidden characters and a bad check", () => {
    expect(validateVin("1HGCM82633I004352").ok).toBe(false);
    expect(validateVin("1HGCM82633A00435").ok).toBe(false);
    expect(ok(validateVin("1HGCM82633A004353")).valid).toBe(false);
  });
});

describe("password-kit: PBKDF2 and SRI against independent references", () => {
  it("matches the standard PBKDF2-SHA256 vector", async () => {
    const result = ok(
      await derivePbkdf2("password", new TextEncoder().encode("salt"), 1000, "SHA-256", 32)
    );
    // Independent reference: node:crypto's PBKDF2 implementation.
    expect(result.hex).toBe(pbkdf2Sync("password", "salt", 1000, 32, "sha256").toString("hex"));
    expect(result.phcLike).toContain("$pbkdf2$SHA256$i=1000$");
  });

  it("caps iterations and output length", async () => {
    expect((await derivePbkdf2("p", new Uint8Array(8), 600001, "SHA-256", 32)).ok).toBe(false);
    expect((await derivePbkdf2("p", new Uint8Array(8), 1000, "SHA-256", 2000)).ok).toBe(false);
  });

  it("matches node:crypto digests for all three SRI algorithms", async () => {
    const bytes = new TextEncoder().encode("<script>alert(1)</script>");
    const entries = ok(await sriHashes(bytes));
    expect(entries.map((entry) => entry.algorithm)).toEqual(["SHA-256", "SHA-384", "SHA-512"]);
    for (const entry of entries) {
      const nodeName = entry.algorithm.toLowerCase().replace("-", "");
      const expected = createHash(nodeName).update(bytes).digest("base64");
      expect(entry.sri).toBe(`${nodeName}-${expected}`);
    }
  });

  it("generates cryptographically random salts of the requested size", () => {
    const salt = ok(randomBytes(16));
    expect(salt.length).toBe(16);
    expect(bytesToHex(salt)).toMatch(/^[0-9a-f]{32}$/);
    expect(randomBytes(4).ok).toBe(false);
  });
});

describe("password-kit: Argon2 and scrypt (real noble computation)", () => {
  it("parses and describes a PHC string", () => {
    const hash32 = Buffer.alloc(32, 0x61).toString("base64url");
    const phc = `$argon2id$v=19$m=65536,t=3,p=4$c2FsdDEyMzQ$${hash32}`;
    const params = ok(parseArgon2Phc(phc));
    expect(params.variant).toBe("argon2id");
    expect(params.m).toBe(65536);
    expect(params.t).toBe(3);
    expect(params.p).toBe(4);
    expect(params.dkLen).toBe(32);
    expect(ok(describeArgon2Params(params)).warnings).toHaveLength(0);
    expect(parseArgon2Phc("not-a-phc").ok).toBe(false);
  });

  it("warns on weak Argon2 parameters", () => {
    const hash32 = Buffer.alloc(32, 0x61).toString("base64url");
    const params = ok(parseArgon2Phc(`$argon2i$v=19$m=1024,t=1,p=1$c2FsdDEyMzQ$${hash32}`));
    expect(ok(describeArgon2Params(params)).warnings.length).toBeGreaterThan(0);
  });

  it("derives Argon2id and verifies the PHC string", async () => {
    const hash32 = Buffer.alloc(32, 0).toString("base64url");
    const params = ok(parseArgon2Phc(`$argon2id$v=19$m=8192,t=2,p=1$c2FsdDEyMzQ$${hash32}`));
    // The hash segment above is ignored: the tool re-derives from the params.
    const derived = ok(await argon2Hash("password", params));
    expect(derived.phc).toContain("$argon2id$v=19$m=8192,t=2,p=1$");
    expect(derived.hex).toMatch(/^[0-9a-f]{64}$/);

    const verified = ok(await argon2Verify("password", derived.phc));
    expect(verified.matches).toBe(true);
    expect(ok(await argon2Verify("wrong", derived.phc)).matches).toBe(false);
  });

  it("matches the pinned noble regression vector", async () => {
    const salt16 = Buffer.alloc(16, 2).toString("base64url");
    const hash32 = Buffer.alloc(32, 0).toString("base64url");
    const params = ok(parseArgon2Phc(`$argon2id$v=19$m=32,t=3,p=4$${salt16}$${hash32}`));
    // Replace the salt with the RFC-style 16 bytes of 0x02 via direct params.
    const derived = ok(await argon2Hash("password", params));
    // Captured from @noble/hashes 2.5.1 with t=3, m=32, p=4, dkLen=32.
    expect(derived.hex).toBe(
      "4626bbbb6f6a794d2e2eeae6dd7ccdd25c76f273cffc5ba5732b187339e4c1b6"
    );
  });

  it("parses scrypt parameters and estimates memory", () => {
    const params = ok(parseScryptParams("N=16384 r=8 p=1 salt=abc dkLen=32"));
    expect(params.N).toBe(16384);
    expect(scryptMemoryBytes(params)).toBe(128 * 16384 * 8);
    expect(parseScryptParams("N=10000 r=8 p=1 salt=a").ok).toBe(false);
  });

  it("matches the RFC 7914 scrypt vector", async () => {
    const derived = ok(
      await scryptKeyDerivation("", { N: 16, r: 1, p: 1, salt: new Uint8Array(0), dkLen: 64 })
    );
    expect(derived.hex).toBe(
      "77d6576238657b203b19ca42c18a0497f16b4844e3074ae8dfdffa3fede21442" +
        "fcd0069ded0948f8326a753a0fc81f17e8d3e0fb2e0d3628cf35e20c38d18906"
    );
  });
});
