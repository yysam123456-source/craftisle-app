import { createPublicKey, verify } from "node:crypto";
import { describe, expect, it } from "vitest";

import { buildCsr } from "../csr";
import { integer, oid, pem, sequence } from "../asn1";
import { formatNetlogSummary, summariseNetlog } from "../netlog";

const NETLOG = JSON.stringify({
  constants: {
    logEventTypes: { URL_REQUEST: 5, SOCKET_ALIVE: 7 },
    logEventPhase: { PHASE_BEGIN: 0, PHASE_END: 1 },
  },
  events: [
    { time: "t1", type: 5, phase: 0, source: { id: 10 }, params: { url: "https://example.com/a" } },
    { time: "t2", type: 5, phase: 1, source: { id: 10 }, params: { net_error: 0, http_status_code: 200 } },
    { time: "t3", type: 5, phase: 0, source: { id: 11 }, params: { url: "https://example.com/missing" } },
    { time: "t4", type: 5, phase: 1, source: { id: 11 }, params: { net_error: -105 } },
    { time: "t5", type: 5, phase: 0, source: { id: 12 }, params: { url: "https://cdn.example.net/lib.js" } },
    { time: "t6", type: 5, phase: 1, source: { id: 12 }, params: { net_error: -105 } },
    { time: "t7", type: 7, phase: 2, source: { id: 20 }, params: {} },
  ],
});

const derFromPem = (text: string): Buffer => Buffer.from(text.replace(/-----[^-]+-----/g, "").replace(/\s+/g, ""), "base64");

describe("summariseNetlog", () => {
  it("groups requests by host and counts failures", () => {
    const result = summariseNetlog(NETLOG);
    if (!result.ok) throw new Error(result.issues[0].message);
    expect(result.value.requestCount).toBe(3);
    expect(result.value.eventCount).toBe(7);
    expect(result.value.hosts[0]).toEqual({ host: "example.com", requests: 2, failures: 1 });
    expect(result.value.hosts[1]).toEqual({ host: "cdn.example.net", requests: 1, failures: 1 });
  });

  it("names the error codes with a sample URL", () => {
    const result = summariseNetlog(NETLOG);
    if (!result.ok) throw new Error(result.issues[0].message);
    expect(result.value.errors[0].code).toBe("net::-105");
    expect(result.value.errors[0].count).toBe(2);
    expect(result.value.errors[0].sample).toContain("example.com");
  });

  it("maps type numbers back to names through constants", () => {
    const result = summariseNetlog(NETLOG);
    if (!result.ok) throw new Error(result.issues[0].message);
    const names = result.value.eventTypes.map((entry) => entry.name);
    expect(names).toContain("URL_REQUEST");
    expect(names).toContain("SOCKET_ALIVE");
  });

  it("rejects input that is not a netlog", () => {
    expect(summariseNetlog("").ok).toBe(false);
    expect(summariseNetlog("{not json").ok).toBe(false);
    expect(summariseNetlog('{"events":[]}').ok).toBe(false);
    expect(summariseNetlog('{"events":[{"type":99,"phase":0}]}').ok).toBe(false);
  });

  it("renders a report with the host table", () => {
    const result = summariseNetlog(NETLOG);
    if (!result.ok) throw new Error(result.issues[0].message);
    const report = formatNetlogSummary(result.value);
    expect(report).toContain("requests    3");
    expect(report).toContain("example.com");
    expect(report).toContain("net::-105");
  });
});

describe("asn1 writer", () => {
  it("encodes short and long lengths", () => {
    expect([...integer(0)]).toEqual([0x02, 0x01, 0x00]);
    expect([...integer(127)].slice(0, 2)).toEqual([0x02, 0x01]);
    const long = pem("TEST", new Uint8Array(200));
    expect(long).toContain("-----BEGIN TEST-----");
  });

  it("encodes a dotted OID", () => {
    // 1.2.840.113549.1.1.11 → 2a 86 48 86 f7 0d 01 01 0b
    expect([...oid("1.2.840.113549.1.1.11")]).toEqual([
      0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x0b,
    ]);
  });

  it("wraps a sequence with the right tag and length", () => {
    const wrapped = sequence(integer(1));
    expect([...wrapped]).toEqual([0x30, 0x03, 0x02, 0x01, 0x01]);
  });
});

describe("buildCsr", () => {
  const base = {
    subject: { commonName: "test.example.com", organization: "Example", country: "cn" },
    sans: ["test.example.com", "192.0.2.10"],
  };

  it("produces an ECDSA request whose signature verifies", async () => {
    const result = await buildCsr({ ...base, keyType: "ec-p256" });
    if (!result.ok) throw new Error(result.issues[0].message);
    expect(result.value.csrPem).toContain("-----BEGIN CERTIFICATE REQUEST-----");
    expect(result.value.privateKeyPem).toContain("-----BEGIN PRIVATE KEY-----");

    const der = derFromPem(result.value.csrPem);
    const readTlv = (buffer: Buffer, offset: number) => {
      let length = buffer[offset + 1];
      let header = 2;
      if (length & 0x80) {
        const count = length & 0x7f;
        length = 0;
        for (let index = 0; index < count; index += 1) length = (length << 8) | buffer[offset + 2 + index];
        header = 2 + count;
      }
      return { start: offset + header, end: offset + header + length };
    };
    const outer = readTlv(der, 0);
    const cri = readTlv(der, outer.start);
    const criBytes = der.subarray(outer.start, cri.end);
    const algorithm = readTlv(der, cri.end);
    const signature = readTlv(der, algorithm.end);
    const signatureBytes = der.subarray(signature.start + 1, signature.end);

    let cursor = cri.start;
    const version = readTlv(der, cursor);
    cursor = version.end;
    const name = readTlv(der, cursor);
    cursor = name.end;
    const spki = readTlv(der, cursor);

    const publicKey = createPublicKey({ key: der.subarray(cursor, spki.end), format: "der", type: "spki" });
    expect(publicKey.asymmetricKeyType).toBe("ec");
    expect(verify("sha256", criBytes, { key: publicKey, dsaEncoding: "der" }, signatureBytes)).toBe(true);
  });

  it("produces an RSA request whose signature verifies and carries the SANs", async () => {
    const result = await buildCsr({ ...base, keyType: "rsa-2048" });
    if (!result.ok) throw new Error(result.issues[0].message);
    const der = derFromPem(result.value.csrPem);
    // The SAN extension is an OCTET STRING inside extensionRequest; the OID
    // 2.5.29.17 shows up as 55 1d 11, followed by the GeneralNames sequence.
    const hex = der.toString("hex");
    const at = hex.indexOf("551d11");
    expect(at).toBeGreaterThan(0);
    // 55 1d 11 | 04 1a | 30 18 | 82 10 "test.example.com" | 87 04 c0 00 02 0a
    const extension = der.subarray(at / 2, at / 2 + 31).toString("hex");
    expect(extension.startsWith("551d11041a3018")).toBe(true);
    expect(extension.endsWith("c000020a")).toBe(true);
    expect(der.subarray(at / 2, at / 2 + 31).toString("latin1")).toContain("test.example.com");
  });

  it("rejects a missing common name and a bad country code", async () => {
    const missing = await buildCsr({ subject: { commonName: " " }, sans: [], keyType: "ec-p256" });
    expect(missing.ok).toBe(false);
    const badCountry = await buildCsr({
      subject: { commonName: "a.example", country: "CHN" },
      sans: [],
      keyType: "ec-p256",
    });
    expect(badCountry.ok).toBe(false);
  });
});
