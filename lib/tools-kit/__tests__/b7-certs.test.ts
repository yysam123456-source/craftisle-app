import { describe, expect, it } from "vitest";

import { analyseChain, extractPemBlocks, parseCertificate } from "../x509";
import { parseSshKeyList, parseSshPublicKey } from "../ssh-keys";
import { sha256Hex } from "../sha256";

/** Self-signed RSA-2048 certificate for test.example.com, generated with openssl. */
const PEM = `-----BEGIN CERTIFICATE-----
MIIDLDCCAhSgAwIBAgIJAM+VLJI6hzUVMA0GCSqGSIb3DQEBCwUAMDoxCzAJBgNV
BAYTAkNOMRAwDgYDVQQKDAdFeGFtcGxlMRkwFwYDVQQDDBB0ZXN0LmV4YW1wbGUu
Y29tMB4XDTI2MTIyMjExMDMwNVoXDTM2MTIxOTExMDMwNVowOjELMAkGA1UEBhMC
Q04xEDAOBgNVBAoMB0V4YW1wbGUxGTAXBgNVBAMMEHRlc3QuZXhhbXBsZS5jb20w
ggEiMA0GCSqGSIb3DQEBAQUAA4IBDwAwggEKAoIBAQC/AHHFvd5daHQqZNgX30yM
27W+xJ0igGfZVc0NxaC0wbTwdAuPdJ3pxYDlEgxywuqxeTZXEdgPWaqqUbeqcZgi
LcIX7ewTVohoIQNj1vJMTGUhjnrioMzCJbGl1aoG8KDJG9kY07sNg4m2ZZUw0G49
wfRK5mV3z1r1ocvTyEnGK1ywasxwJ/g65PVMEgtj96+kOsftqmngwHVh3/icqwDH
FplJHK9EsJ+Mtsb1f4t4MKVxOanVrvwtFUFs+pR3lzepJqH/PKeG7bGcEN4S61As
5karC3A9dwV4wMudlYF75IEk7JiXF2y0B+rDVAzneivhEyj2aYvpHmXmaCCYJlSz
AgMBAAGjNTAzMDEGA1UdEQQqMCiCEHRlc3QuZXhhbXBsZS5jb22CFHd3dy50ZXN0
LmV4YW1wbGUuY29tMA0GCSqGSIb3DQEBCwUAA4IBAQCZYa+QSvEoMwan/ZiK/vUl
TNC7CbIU6nntZEE4XxKWO+Uf3NYQVM+vfs4pMPBTzxCK2EPCWs0O9QRym9zGe5xG
rnxForAjlzJu7oW78PYw7jaar7RYrLwYwNK/tW+dYq1dnHw5yY/m/hPUwQLFGPng
6pRt4qnXndRxLnL5q6igtWYsvImmVYeG32elkjRc8W1iVQqGXVZdeYlvSrSmfIQq
5ioktf5/q8SynAkonJlOXu8RDeXK90lK840zpnsqbt+qzlqte8NZMkFysBPTLKSA
H9yrVpHAn0EoYsOwh/5ysB15yQxlscovgvKuB8iluIEx1aKfwpsNY5OqmbDRhjRR
-----END CERTIFICATE-----`;

describe("SHA-256", () => {
  it("matches the published vectors", () => {
    expect(sha256Hex(new TextEncoder().encode("abc"))).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(sha256Hex(new TextEncoder().encode(""))).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  });
});

describe("certificate parsing", () => {
  it("reads subject, serial, validity and key size", () => {
    const outcome = parseCertificate(PEM);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const cert = outcome.value;
    expect(cert.version).toBe(3);
    expect(cert.subject).toContain("CN=test.example.com");
    expect(cert.serial.toLowerCase()).toBe("cf952c923a873515");
    expect(cert.notBefore).toBe("2026-12-22T11:03:05Z");
    expect(cert.notAfter).toBe("2036-12-19T11:03:05Z");
    expect(cert.signatureAlgorithm).toBe("sha256WithRSAEncryption");
    expect(cert.publicKeyAlgorithm).toBe("rsaEncryption");
    expect(cert.publicKeyBits).toBe(2048);
    expect(cert.isSelfSigned).toBe(true);
    expect(cert.isCA).toBe(false);
  });

  it("reads the subjectAltName list and stays quiet when the CN is in it", () => {
    const outcome = parseCertificate(PEM);
    if (!outcome.ok) return;
    expect(outcome.value.san).toEqual(["DNS:test.example.com", "DNS:www.test.example.com"]);
    expect(outcome.value.warnings.some((warning) => warning.includes("not in the subjectAltName"))).toBe(false);
  });

  it("finds PEM blocks in a file and refuses junk", () => {
    expect(extractPemBlocks(`leading text\n${PEM}\ntrailing`)).toHaveLength(1);
    expect(parseCertificate("not a certificate").ok).toBe(false);
    expect(parseCertificate("").ok).toBe(false);
  });
});

describe("chain analysis", () => {
  it("treats a lone self-signed certificate as a root and leaf together", () => {
    const outcome = analyseChain(PEM);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.value.certificates).toHaveLength(1);
    // The certificate is self-signed but not marked as a CA, so it is not an anchor.
    expect(outcome.value.anchorSelfSigned).toBe(false);
    expect(outcome.value.warnings.some((warning) => warning.includes("self-signed root"))).toBe(true);
  });

  it("refuses input with no certificates", () => {
    expect(analyseChain("hello").ok).toBe(false);
  });
});

describe("SSH public keys", () => {
  const ed25519 = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl deploy@laptop";

  it("matches the fingerprint ssh-keygen prints", () => {
    const outcome = parseSshPublicKey(ed25519);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.value.type).toBe("ssh-ed25519");
    expect(outcome.value.bits).toBe(256);
    expect(outcome.value.commentary).toBe("deploy@laptop");
    expect(outcome.value.fingerprint).toBe("SHA256:+DiY3wvvV6TuJJhbpZisF/zLDA0zPMSvHdkr4UvCOqU");
    expect(outcome.value.warnings).toHaveLength(0);
  });

  it("refuses private keys and malformed lines", () => {
    expect(parseSshPublicKey("-----BEGIN OPENSSH PRIVATE KEY-----\nabc\n-----END OPENSSH PRIVATE KEY-----").ok).toBe(false);
    expect(parseSshPublicKey("nonsense").ok).toBe(false);
    expect(parseSshPublicKey("ssh-ed25519").ok).toBe(false);
  });

  it("keeps per-line failures visible in a list", () => {
    const outcome = parseSshKeyList(`${ed25519}\nnot-a-key`);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.value).toContain("SHA256:+DiY3wvvV6TuJJhbpZisF/zLDA0zPMSvHdkr4UvCOqU");
    expect(outcome.value).toContain("# line 2:");
    expect(parseSshKeyList("garbage\nalso garbage").ok).toBe(false);
  });
});
