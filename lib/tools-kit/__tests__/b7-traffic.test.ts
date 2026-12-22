import { describe, expect, it } from "vitest";

import { analyseHar, compareHar, readHar, sanitiseHar } from "../har";
import { readPcap } from "../pcap";

type EntrySpec = {
  url: string;
  status: number;
  size: number;
  time: number;
  mime?: string;
  body?: string;
  headers?: { name: string; value: string }[];
  cookies?: { name: string; value: string }[];
};

const harOf = (specs: EntrySpec[]): string =>
  JSON.stringify({
    log: {
      version: "1.2",
      creator: { name: "test", version: "1" },
      entries: specs.map((spec) => ({
        startedDateTime: "2026-12-22T10:00:00.000Z",
        time: spec.time,
        request: {
          method: "GET",
          url: spec.url,
          headers: spec.headers ?? [],
          cookies: spec.cookies ?? [],
        },
        response: {
          status: spec.status,
          statusText: "",
          headers: [],
          bodySize: spec.size,
          content: { size: spec.size, mimeType: spec.mime ?? "text/html", text: spec.body },
          cookies: [],
        },
        timings: { wait: spec.time },
      })),
    },
  });

describe("HAR reading", () => {
  it("refuses text that is not a HAR", () => {
    expect(readHar("not json").ok).toBe(false);
    expect(readHar('{"log":{}}').ok).toBe(false);
    expect(readHar('{"log":{"entries":[]}}').ok).toBe(false);
  });

  it("normalises host, path and sizes", () => {
    const outcome = readHar(harOf([{ url: "https://example.com/a?b=1#frag", status: 200, size: 100, time: 10 }]));
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const entry = outcome.value.entries[0];
    expect(entry.host).toBe("example.com");
    expect(entry.path).toBe("/a?b=1");
    expect(entry.size).toBe(100);
  });
});

describe("HAR analysis", () => {
  const har = harOf([
    { url: "https://example.com/", status: 200, size: 5000, time: 120, mime: "text/html" },
    { url: "https://example.com/app.js", status: 200, size: 200_000, time: 300, mime: "application/javascript" },
    { url: "https://cdn.other.example/pixel.png", status: 200, size: 1000, time: 50, mime: "image/png" },
  ]);

  it("counts requests, weight and third-party share", () => {
    const outcome = analyseHar(har);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.value.requestCount).toBe(3);
    expect(outcome.value.transferredBytes).toBe(206_000);
    expect(outcome.value.thirdPartyShare).toBe(33.3);
    expect(outcome.value.byHost[0].host).toBe("example.com");
    expect(outcome.value.byType.find((entry) => entry.label === "script")?.count).toBe(1);
  });

  it("treats status 0 and 4xx as failures", () => {
    const outcome = analyseHar(harOf([
      { url: "https://example.com/a", status: 0, size: 0, time: 0 },
      { url: "https://example.com/b", status: 404, size: 10, time: 5 },
      { url: "https://example.com/c", status: 200, size: 10, time: 5 },
    ]));
    if (!outcome.ok) return;
    expect(outcome.value.failures).toHaveLength(2);
    expect(outcome.value.byStatus.find((entry) => entry.label === "failed")?.count).toBe(1);
    expect(outcome.value.warnings.some((warning) => warning.includes("2 requests failed"))).toBe(true);
  });

  it("flags a capture with nothing served from cache", () => {
    const outcome = analyseHar(har);
    if (!outcome.ok) return;
    expect(outcome.value.cacheHits).toBe(0);
  });
});

describe("HAR comparison", () => {
  const before = harOf([
    { url: "https://example.com/", status: 200, size: 5000, time: 100 },
    { url: "https://example.com/old.js", status: 200, size: 1000, time: 20 },
  ]);
  const after = harOf([
    { url: "https://example.com/", status: 500, size: 5000, time: 100 },
    { url: "https://example.com/new.js", status: 200, size: 3000, time: 40 },
  ]);

  it("reports added, removed and changed requests", () => {
    const outcome = compareHar(before, after);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.value.added.map((entry) => entry.path)).toEqual(["/new.js"]);
    expect(outcome.value.removed.map((entry) => entry.path)).toEqual(["/old.js"]);
    expect(outcome.value.changed).toHaveLength(1);
    expect(outcome.value.changed[0].beforeStatus).toBe(200);
    expect(outcome.value.changed[0].afterStatus).toBe(500);
    expect(outcome.value.warnings.some((warning) => warning.includes("1 new requests"))).toBe(true);
  });

  it("refuses when either side is not a HAR", () => {
    expect(compareHar(before, "{}").ok).toBe(false);
  });
});

describe("HAR sanitising", () => {
  it("redacts headers, cookies, query parameters and body fields", () => {
    const har = harOf([
      {
        url: "https://example.com/cb?token=sekrit&page=2",
        status: 200,
        size: 100,
        time: 10,
        body: '{"user":"a@b.example","password":"hunter2"}',
        mime: "application/json",
        headers: [
          { name: "Authorization", value: "Bearer abc.def.ghi" },
          { name: "Accept", value: "application/json" },
        ],
        cookies: [{ name: "session", value: "s3cr3t" }],
      },
    ]);
    const outcome = sanitiseHar(har);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.value.stats.headers).toBe(1);
    expect(outcome.value.stats.cookies).toBe(1);
    expect(outcome.value.stats.query).toBe(1);
    expect(outcome.value.stats.bodies).toBe(1);
    expect(outcome.value.text).not.toContain("sekrit");
    expect(outcome.value.text).not.toContain("hunter2");
    expect(outcome.value.text).not.toContain("a@b.example");
    expect(outcome.value.text).not.toContain("s3cr3t");
    expect(outcome.value.text).toContain("[redacted]");
    expect(outcome.value.text).toContain("application/json");
  });

  it("leaves a clean capture untouched and says so", () => {
    const outcome = sanitiseHar(harOf([{ url: "https://example.com/", status: 200, size: 10, time: 1 }]));
    if (!outcome.ok) return;
    expect(outcome.value.stats.total).toBe(0);
  });
});

function buildPcap(frames: Uint8Array[], little = false): Uint8Array {
  const total = frames.reduce((sum, frame) => sum + 16 + frame.length, 24);
  const buffer = new Uint8Array(total);
  const view = new DataView(buffer.buffer);
  view.setUint32(0, 0xa1b2c3d4, little);
  view.setUint16(4, 2, little);
  view.setUint16(6, 4, little);
  view.setUint32(8, 0, little);
  view.setUint32(12, 0, little);
  view.setUint32(16, 65535, little);
  view.setUint32(20, 1, little);
  let offset = 24;
  frames.forEach((frame, index) => {
    view.setUint32(offset, 1766400000 + index, little);
    view.setUint32(offset + 4, 0, little);
    view.setUint32(offset + 8, frame.length, little);
    view.setUint32(offset + 12, frame.length, little);
    buffer.set(frame, offset + 16);
    offset += 16 + frame.length;
  });
  return buffer;
}

function ethernetFrame(protocol: number, src: number[], dst: number[], srcPort: number, dstPort: number): Uint8Array {
  const frame = new Uint8Array(54);
  frame[12] = 0x08;
  frame[13] = 0x00;
  frame[14] = 0x45;
  frame[17] = 0x28;
  frame[22] = 64;
  frame[23] = protocol;
  frame.set(src, 26);
  frame.set(dst, 30);
  frame[34] = srcPort >> 8;
  frame[35] = srcPort & 0xff;
  frame[36] = dstPort >> 8;
  frame[37] = dstPort & 0xff;
  return frame;
}

describe("pcap reading", () => {
  const tcp = ethernetFrame(6, [10, 0, 0, 1], [10, 0, 0, 2], 12345, 443);
  const udp = ethernetFrame(17, [10, 0, 0, 2], [10, 0, 0, 1], 53, 5353);

  it("counts packets and decodes addresses and ports", () => {
    const outcome = readPcap(buildPcap([tcp, udp]));
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.value.packets).toHaveLength(2);
    expect(outcome.value.byteOrder).toBe("big");
    expect(outcome.value.packets[0].protocol).toBe("tcp");
    expect(outcome.value.packets[0].src).toBe("10.0.0.1");
    expect(outcome.value.packets[0].dstPort).toBe(443);
    expect(outcome.value.packets[1].protocol).toBe("udp");
    expect(outcome.value.byPort.find((entry) => entry.port === 443)?.count).toBe(1);
    expect(outcome.value.talkers).toHaveLength(2);
  });

  it("honours the little-endian header", () => {
    const outcome = readPcap(buildPcap([tcp], true));
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.value.byteOrder).toBe("little");
    expect(outcome.value.packets[0].protocol).toBe("tcp");
  });

  it("refuses pcapng, short files and unknown magic", () => {
    const ng = new Uint8Array(32);
    new DataView(ng.buffer).setUint32(0, 0x0a0d0d0a, false);
    const ngOutcome = readPcap(ng);
    expect(ngOutcome.ok).toBe(false);
    if (!ngOutcome.ok) expect(ngOutcome.issues[0].message).toContain("pcapng");

    expect(readPcap(new Uint8Array(8)).ok).toBe(false);
    const junk = new Uint8Array(32);
    junk[0] = 0x12;
    expect(readPcap(junk).ok).toBe(false);
  });

  it("reports a capture that ends mid-record", () => {
    const full = buildPcap([tcp, udp]);
    const cut = full.subarray(0, full.length - 20);
    const outcome = readPcap(cut);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.value.packets).toHaveLength(1);
    expect(outcome.value.truncated).toBe(1);
    expect(outcome.value.warnings.some((warning) => warning.includes("cut short"))).toBe(true);

    const onlyHeader = readPcap(full.subarray(0, 24 + 16 + 20));
    expect(onlyHeader.ok).toBe(false);
    if (!onlyHeader.ok) expect(onlyHeader.issues[0].message).toContain("ends mid-record");
  });
});
