import { describe, expect, it } from "vitest";

import {
  formatCidr,
  formatIPv4,
  formatIPv6,
  ipv6ToMac,
  macToEui64,
  macToLinkLocal,
  parseCidr,
  parseIPv4,
  parseIPv6,
  parseMac,
  planCidrs,
  randomUlaPrefix,
  rangeToCidrs,
  ulaSubnet,
} from "../net-addressing";
import { domainToAscii, domainToUnicode, punycodeDecodeLabel, punycodeEncodeLabel } from "../punycode";
import { extensionsFor, findMimes, findPorts } from "../net-tables";

describe("IPv4 parsing", () => {
  it("accepts a valid dotted quad", () => {
    const result = parseIPv4("192.168.1.10");
    expect(result.ok).toBe(true);
    if (result.ok) expect(formatIPv4(result.value)).toBe("192.168.1.10");
  });

  it("rejects out-of-range and short forms", () => {
    expect(parseIPv4("256.1.1.1").ok).toBe(false);
    expect(parseIPv4("10.0.0").ok).toBe(false);
    expect(parseIPv4("10.0.0.1.5").ok).toBe(false);
    expect(parseIPv4("10.0.0.a").ok).toBe(false);
  });

  it("keeps the 0 and 255 edges", () => {
    const zero = parseIPv4("0.0.0.0");
    const max = parseIPv4("255.255.255.255");
    expect(zero.ok && formatIPv4(zero.value)).toBe("0.0.0.0");
    expect(max.ok && formatIPv4(max.value)).toBe("255.255.255.255");
  });
});

describe("CIDR parsing and merging", () => {
  it("normalises a network address", () => {
    const block = parseCidr("10.0.0.77/24");
    expect(block.ok).toBe(true);
    if (block.ok) {
      expect(formatIPv4(block.value.start)).toBe("10.0.0.0");
      expect(formatCidr(block.value)).toBe("10.0.0.0/24");
    }
  });

  it("treats a bare address as /32", () => {
    const block = parseCidr("192.168.0.1");
    expect(block.ok && block.value.prefix).toBe(32);
  });

  it("rejects impossible prefixes", () => {
    expect(parseCidr("10.0.0.0/33").ok).toBe(false);
    expect(parseCidr("10.0.0.0/ab").ok).toBe(false);
  });

  it("splits an arbitrary range into aligned blocks", () => {
    const start = (10 << 24) >>> 0;
    const end = start + 255;
    const blocks = rangeToCidrs(start, end);
    expect(blocks.map(formatCidr)).toEqual(["10.0.0.0/24"]);
  });

  it("merges two adjacent /24s into one /23", () => {
    const plan = planCidrs("10.0.0.0/24\n10.0.1.0/24", "");
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.value.include.map(formatCidr)).toEqual(["10.0.0.0/23"]);
      expect(plan.value.addressCount).toBe(512);
    }
  });

  it("collapses overlapping blocks without double counting", () => {
    const plan = planCidrs("10.0.0.0/24\n10.0.0.128/25", "");
    expect(plan.ok && plan.value.include.map(formatCidr)).toEqual(["10.0.0.0/24"]);
  });

  it("excludes a half inside a block and keeps the exact remainder", () => {
    const plan = planCidrs("10.0.0.0/24", "10.0.0.128/25");
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.value.remaining).toHaveLength(1);
      expect(formatIPv4(plan.value.remaining[0].start)).toBe("10.0.0.0");
      expect(formatIPv4(plan.value.remaining[0].end)).toBe("10.0.0.127");
      expect(plan.value.addressCount).toBe(128);
    }
  });

  it("returns nothing when everything is excluded", () => {
    const plan = planCidrs("10.0.0.0/24", "10.0.0.0/24");
    expect(plan.ok && plan.value.remaining).toHaveLength(0);
    expect(plan.ok && plan.value.addressCount).toBe(0);
  });

  it("ignores comments and blank lines but refuses an empty list", () => {
    const plan = planCidrs("# keep\n10.0.0.0/30\n\n", "");
    expect(plan.ok && plan.value.include.map(formatCidr)).toEqual(["10.0.0.0/30"]);
    expect(planCidrs("\n\n# only a comment", "").ok).toBe(false);
  });
});

describe("IPv6 parsing", () => {
  it("expands and re-compresses the canonical form", () => {
    const cases: Array<[string, string]> = [
      ["2001:db8::1", "2001:db8::1"],
      ["::1", "::1"],
      ["::", "::"],
      ["fe80::1%en0", "fe80::1"],
      ["2001:0db8:0000:0000:0000:0000:0000:0001", "2001:db8::1"],
      ["2001:db8:0:1:1:1:1:1", "2001:db8:0:1:1:1:1:1"],
      ["2001:db8::192.0.2.1", "2001:db8::c000:201"],
    ];
    for (const [input, expected] of cases) {
      const parsed = parseIPv6(input);
      expect(parsed.ok, input).toBe(true);
      if (parsed.ok) expect(formatIPv6(parsed.value), input).toBe(expected);
    }
  });

  it("rejects malformed addresses", () => {
    expect(parseIPv6("2001:db8::1::2").ok).toBe(false);
    expect(parseIPv6("2001:db8:1").ok).toBe(false);
    expect(parseIPv6("gggg::1").ok).toBe(false);
  });
});

describe("MAC and EUI-64", () => {
  it("builds the RFC 4291 identifier", () => {
    const mac = parseMac("00:1a:2b:3c:4d:5e");
    expect(mac.ok).toBe(true);
    if (mac.ok) expect(macToEui64(mac.value)).toBe("021a2bfffe3c4d5e");
  });

  it("accepts dash, dotted and bare notation", () => {
    for (const form of ["00-1A-2B-3C-4D-5E", "001a.2b3c.4d5e", "001a2b3c4d5e"]) {
      const mac = parseMac(form);
      expect(mac.ok, form).toBe(true);
      if (mac.ok) expect(mac.value).toBe("001a2b3c4d5e");
    }
    expect(parseMac("00:1a:2b:3c:4d").ok).toBe(false);
  });

  it("derives the fe80:: link-local address", () => {
    const mac = parseMac("00:1a:2b:3c:4d:5e");
    if (!mac.ok) throw new Error("fixture broken");
    expect(formatIPv6(macToLinkLocal(mac.value))).toBe("fe80::21a:2bff:fe3c:4d5e");
  });

  it("recovers the MAC from an EUI-64 address and refuses privacy addresses", () => {
    const parsed = parseIPv6("fe80::21a:2bff:fe3c:4d5e");
    if (!parsed.ok) throw new Error("fixture broken");
    const recovered = ipv6ToMac(parsed.value);
    expect(recovered.ok).toBe(true);
    if (recovered.ok) {
      expect(recovered.value.mac).toBe("001a2b3c4d5e");
      expect(recovered.value.kind).toBe("link-local");
    }
    const privacy = parseIPv6("2001:db8::a1b2:c3d4:e5f6:7a8b");
    if (!privacy.ok) throw new Error("fixture broken");
    expect(ipv6ToMac(privacy.value).ok).toBe(false);
  });
});

describe("ULA generation", () => {
  it("always produces an fd00::/8 /48", () => {
    for (let i = 0; i < 20; i += 1) {
      expect(randomUlaPrefix()).toMatch(/^fd[0-9a-f]{2}:[0-9a-f]{4}:[0-9a-f]{4}::\/48$/);
    }
  });

  it("derives /64 subnets from the /48", () => {
    const subnet = ulaSubnet("fd12:3456:789a::/48", 5);
    expect(subnet.ok && subnet.value).toBe("fd12:3456:789a:5::/64");
  });

  it("refuses an out-of-range subnet id", () => {
    expect(ulaSubnet("fd12:3456:789a::", 70000).ok).toBe(false);
  });
});

describe("Punycode", () => {
  it("matches the RFC 3492 sample strings", () => {
    const pairs: Array<[string, string]> = [
      ["münchen", "mnchen-3ya"],
      ["bücher", "bcher-kva"],
      ["他们为什么不说中文", "ihqwcrb4cv8a8dqg056pqjye"],
    ];
    for (const [unicode, ascii] of pairs) {
      expect(punycodeEncodeLabel(unicode), unicode).toBe(ascii);
      expect(punycodeDecodeLabel(ascii), ascii).toBe(unicode);
    }
  });

  it("only touches non-ASCII labels", () => {
    expect(domainToAscii("münchen.example")).toBe("xn--mnchen-3ya.example");
    expect(domainToAscii("example.com.")).toBe("example.com");
    expect(domainToUnicode("xn--mnchen-3ya.example")).toBe("münchen.example");
    expect(domainToUnicode("example.com")).toBe("example.com");
  });

  it("handles a label that is entirely non-ASCII", () => {
    expect(domainToAscii("例え.jp")).toBe("xn--r8jz45g.jp");
    expect(domainToUnicode("xn--r8jz45g.jp")).toBe("例え.jp");
  });
});

describe("port and MIME tables", () => {
  it("finds ports by number and by name", () => {
    expect(findPorts("443")[0]?.service).toBe("https");
    expect(findPorts("postgres")[0]?.port).toBe(5432);
    expect(findPorts("nonexistent-service")).toHaveLength(0);
  });

  it("finds MIME types in both directions", () => {
    expect(findMimes("webp")[0]?.type).toBe("image/webp");
    expect(findMimes(".csv")[0]?.type).toBe("text/csv");
    expect(findMimes("application/json")[0]?.extensions).toContain("json");
    expect(extensionsFor("image/jpeg")).toEqual(["jpg", "jpeg"]);
    expect(findMimes("zzz")).toHaveLength(0);
  });
});
