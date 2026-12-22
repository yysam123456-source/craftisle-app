import { describe, expect, it } from "vitest";

import {
  blockKindForPrefix,
  blockRange,
  describeMac,
  localPrefixCount,
  lookupPrefixes,
  tableSize,
} from "../oui";
import { eui64ToMac, formatIPv6, macToEui64, macToLinkLocal, parseMac } from "../net-addressing";

/** Every prefix in the table was checked against a vendor lookup service. */
describe("describeMac", () => {
  it("normalises the three common notations to one canonical form", () => {
    const expected = "00:1a:11:2b:3c:4d";
    for (const input of ["00:1a:11:2b:3c:4d", "00-1A-11-2B-3C-4D", "001a.112b.3c4d", "001a112b3c4d"]) {
      const result = describeMac(input);
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.value.canonical).toBe(expected);
    }
  });

  it("splits the OUI from the NIC part", () => {
    const result = describeMac("00:1a:11:2b:3c:4d");
    if (!result.ok) throw new Error("expected a MAC");
    expect(result.value.oui).toBe("001a.11");
    expect(result.value.nic).toBe("2b3c4d");
    expect(result.value.block).toBe("MA-L");
  });

  it("names the registered holder for a known prefix", () => {
    const result = describeMac("00:1a:11:2b:3c:4d");
    if (!result.ok) throw new Error("expected a MAC");
    expect(result.value.vendor).toBe("Google");
    expect(result.value.localSoftware).toBeNull();
    expect(result.value.warnings).toHaveLength(0);
  });

  it("reads the locally administered bit and names the software prefix", () => {
    const result = describeMac("52:54:00:12:34:56");
    if (!result.ok) throw new Error("expected a MAC");
    expect(result.value.local).toBe(true);
    expect(result.value.randomised).toBe(true);
    expect(result.value.vendor).toBeNull();
    expect(result.value.localSoftware).toBe("QEMU/KVM default prefix");
    expect(result.value.block).toBeNull();
    expect(result.value.warnings[0]).toContain("locally-administered");
  });

  it("reads the group bit as multicast", () => {
    const unicast = describeMac("01:00:5e:00:00:01");
    if (!unicast.ok) throw new Error("expected a MAC");
    expect(unicast.value.multicast).toBe(true);
    expect(unicast.value.warnings.join(" ")).toContain("group bit");
  });

  it("rejects all zeroes, all ones, EUI-64 and wrong lengths", () => {
    expect(describeMac("00:00:00:00:00:00").ok).toBe(false);
    expect(describeMac("ff:ff:ff:ff:ff:ff").ok).toBe(false);
    expect(describeMac("00:1a:2b:ff:fe:3c:4d:5e").ok).toBe(false);
    expect(describeMac("00:1a:2b").ok).toBe(false);
    expect(describeMac("zz").ok).toBe(false);
  });
});

describe("lookupPrefixes", () => {
  it("finds a vendor by substring", () => {
    const result = lookupPrefixes("apple");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.length).toBeGreaterThan(0);
      for (const entry of result.value) expect(entry.vendor.toLowerCase()).toContain("apple");
    }
  });

  it("finds a prefix from hex digits", () => {
    const result = lookupPrefixes("00:1a:11");
    if (!result.ok) throw new Error("expected a match");
    expect(result.value[0].vendor).toBe("Google");
  });

  it("names locally administered virtualisation prefixes", () => {
    const result = lookupPrefixes("qemu");
    if (!result.ok) throw new Error("expected a match");
    expect(result.value[0].vendor).toContain("QEMU");
  });

  it("reports a prefix that is not in the table", () => {
    const result = lookupPrefixes("de:ad:be:ef:00:00");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues[0].message).toContain("not in the curated table");
  });

  it("counts the table and the local prefixes separately", () => {
    expect(tableSize()).toBeGreaterThan(80);
    expect(localPrefixCount()).toBe(2);
  });
});

describe("blockKindForPrefix", () => {
  it("derives the registration type from the prefix length", () => {
    expect(blockKindForPrefix("001a11")).toBe("MA-L");
    expect(blockKindForPrefix("001a112")).toBe("MA-M");
    expect(blockKindForPrefix("001a112b3")).toBe("MA-S");
    expect(blockKindForPrefix("00:1a:11:2b:3c:4d")).toBeNull();
  });
});

describe("blockRange", () => {
  it("covers a full MA-L block", () => {
    const range = blockRange("00:1a:11:2b:3c:4d", "MA-L");
    expect(range.registryBits).toBe(24);
    expect(range.nicBits).toBe(24);
    expect(range.count).toBe(16_777_216);
    expect(range.first).toBe("00:1a:11:00:00:00");
    expect(range.last).toBe("00:1a:11:ff:ff:ff");
  });

  it("masks the low 20 bits for an MA-M block", () => {
    const range = blockRange("70:b3:d5:0abcdef", "MA-M");
    expect(range.registryBits).toBe(28);
    expect(range.count).toBe(1_048_576);
    expect(range.first).toBe("70:b3:d5:00:00:00");
    expect(range.last).toBe("70:b3:d5:0f:ff:ff");
  });

  it("masks the low 12 bits for an MA-S block", () => {
    const range = blockRange("8c:1f:64:0ab", "MA-S");
    expect(range.registryBits).toBe(36);
    expect(range.count).toBe(4096);
    expect(range.first).toBe("8c:1f:64:0a:b0:00");
    expect(range.last).toBe("8c:1f:64:0a:bf:ff");
  });
});

describe("MAC and IPv6 link-local", () => {
  it("flips the universal bit and inserts ff:fe", () => {
    expect(macToEui64("001a112b3c4d")).toBe("021a11fffe2b3c4d");
    expect(eui64ToMac("021a11fffe2b3c4d")).toBe("001a112b3c4d");
  });

  it("builds fe80::/64 and reverses it", () => {
    const mac = parseMac("00:1a:11:2b:3c:4d");
    if (!mac.ok) throw new Error("expected a MAC");
    const address = macToLinkLocal(mac.value);
    expect(formatIPv6(address)).toBe("fe80::21a:11ff:fe2b:3c4d");
    const iid = (address & 0xffff_ffff_ffff_ffffn).toString(16).padStart(16, "0");
    expect(eui64ToMac(iid)).toBe("001a112b3c4d");
  });

  it("refuses an identifier without the ff:fe marker", () => {
    expect(eui64ToMac("021a112b3c4d5e6f")).toBe("");
  });
});
