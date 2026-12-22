import { describe, expect, it } from "vitest";

import { analyseCacheHeaders, analyseSpf, base32ToHex, buildDmarc, parseDmarc, parseMagnet } from "../net-records";

describe("Cache-Control analysis", () => {
  it("separates browser and shared-cache behaviour", () => {
    const report = analyseCacheHeaders({ cacheControl: "public, max-age=600, s-maxage=3600" });
    expect(report.ok).toBe(true);
    if (!report.ok) return;
    expect(report.value.freshness).toBe(600);
    expect(report.value.browser).toContain("600");
    expect(report.value.shared).toContain("3600");
  });

  it("lets no-store win over a lifetime", () => {
    const report = analyseCacheHeaders({ cacheControl: "no-store, max-age=3600" });
    expect(report.ok).toBe(true);
    if (!report.ok) return;
    expect(report.value.browser).toContain("no-store");
    expect(report.value.warnings.join(" ")).toContain("no-store wins");
  });

  it("flags public together with private", () => {
    const report = analyseCacheHeaders({ cacheControl: "public, private, max-age=60" });
    expect(report.ok && report.value.warnings.some((warning) => warning.includes("public and private"))).toBe(true);
  });

  it("flags immutable without a lifetime and non-numeric max-age", () => {
    const immutable = analyseCacheHeaders({ cacheControl: "immutable" });
    expect(immutable.ok && immutable.value.warnings.some((warning) => warning.includes("immutable without max-age"))).toBe(true);
    const bad = analyseCacheHeaders({ cacheControl: "max-age=abc" });
    expect(bad.ok && bad.value.warnings.some((warning) => warning.includes("expects a number"))).toBe(true);
  });

  it("notes unknown directives instead of failing", () => {
    const report = analyseCacheHeaders({ cacheControl: "public, max-age=10, surrogate-key=abc" });
    expect(report.ok).toBe(true);
    if (!report.ok) return;
    expect(report.value.warnings.some((warning) => warning.includes("surrogate-key"))).toBe(true);
  });

  it("refuses an empty header set", () => {
    expect(analyseCacheHeaders({}).ok).toBe(false);
  });
});

describe("SPF parsing", () => {
  it("counts the lookup-spending mechanisms", () => {
    const report = analyseSpf("v=spf1 include:_spf.google.com ip4:203.0.113.0/24 a mx ~all");
    expect(report.ok).toBe(true);
    if (!report.ok) return;
    expect(report.value.lookupCount).toBe(3);
    expect(report.value.mechanisms.map((mechanism) => mechanism.kind)).toEqual(["include", "ip4", "a", "mx", "all"]);
    expect(report.value.warnings).toHaveLength(0);
  });

  it("rejects a record without v=spf1", () => {
    expect(analyseSpf("include:example.com -all").ok).toBe(false);
  });

  it("warns when all is missing or not last", () => {
    const missing = analyseSpf("v=spf1 ip4:203.0.113.1");
    expect(missing.ok && missing.value.warnings.some((warning) => warning.includes("should end with an all"))).toBe(true);
    const early = analyseSpf("v=spf1 -all include:example.com");
    expect(early.ok && early.value.warnings.some((warning) => warning.includes("unreachable"))).toBe(true);
  });

  it("warns past the ten-lookup budget and on ptr", () => {
    const record = `v=spf1 ${Array.from({ length: 11 }, (_, i) => `include:s${i}.example.com`).join(" ")} ptr -all`;
    const report = analyseSpf(record);
    expect(report.ok).toBe(true);
    if (!report.ok) return;
    expect(report.value.lookupCount).toBe(12);
    expect(report.value.warnings.some((warning) => warning.includes("RFC 7208 caps"))).toBe(true);
    expect(report.value.warnings.some((warning) => warning.includes("deprecated"))).toBe(true);
  });

  it("flags a malformed ip4 argument and unknown mechanisms", () => {
    const report = analyseSpf("v=spf1 ip4:999.1.1.1 frobnicate:example.com -all");
    expect(report.ok).toBe(true);
    if (!report.ok) return;
    expect(report.value.warnings.some((warning) => warning.includes("is not an address"))).toBe(true);
    expect(report.value.warnings.some((warning) => warning.includes("frobnicate"))).toBe(true);
  });
});

describe("DMARC build and parse", () => {
  it("builds a minimal monitoring record", () => {
    const record = buildDmarc({
      policy: "none",
      subdomainPolicy: "",
      rua: "mailto:dmarc@example.com",
      ruf: "",
      pct: "",
      adkim: "",
      aspf: "",
      fo: "",
      ri: "",
    });
    expect(record.ok && record.value).toBe("v=DMARC1; p=none; rua=mailto:dmarc@example.com");
  });

  it("adds optional tags in order", () => {
    const record = buildDmarc({
      policy: "reject",
      subdomainPolicy: "quarantine",
      rua: "mailto:a@example.com, mailto:b@example.com",
      ruf: "mailto:f@example.com",
      pct: "50",
      adkim: "s",
      aspf: "r",
      fo: "1",
      ri: "86400",
    });
    expect(record.ok).toBe(true);
    if (!record.ok) return;
    expect(record.value).toContain("sp=quarantine");
    expect(record.value).toContain("pct=50");
    expect(record.value).toContain("adkim=s");
    expect(record.value).toContain("ri=86400");
  });

  it("rejects a non-mailto reporter and an out-of-range pct", () => {
    const base = {
      policy: "none" as const,
      subdomainPolicy: "" as const,
      rua: "https://example.com/report",
      ruf: "",
      pct: "",
      adkim: "" as const,
      aspf: "" as const,
      fo: "",
      ri: "",
    };
    expect(buildDmarc(base).ok).toBe(false);
    expect(buildDmarc({ ...base, rua: "", pct: "150" }).ok).toBe(false);
  });

  it("parses a record and rejects a bad version or policy", () => {
    const parsed = parseDmarc("v=DMARC1; p=quarantine; rua=mailto:x@example.com; pct=25");
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.p).toBe("quarantine");
      expect(parsed.value.pct).toBe("25");
    }
    expect(parseDmarc("p=none").ok).toBe(false);
    expect(parseDmarc("v=DMARC1; p=maybe").ok).toBe(false);
  });
});

describe("magnet parsing", () => {
  const hex = "c12fe1c06bba254a9dc9f519b335aa7c1367a88a";

  it("reads name, hash, trackers and web seeds", () => {
    const link = `magnet:?xt=urn:btih:${hex}&dn=debian-12.iso&tr=udp%3A%2F%2Ftracker.example%3A6969&tr=http%3A%2F%2Ft2.example%2Fannounce&ws=https%3A%2F%2Fcdn.example%2Fdebian.iso&xl=3905945600`;
    const report = parseMagnet(link);
    expect(report.ok).toBe(true);
    if (!report.ok) return;
    expect(report.value.dn).toBe("debian-12.iso");
    expect(report.value.infoHash?.hex).toBe(hex);
    expect(report.value.trackers).toHaveLength(2);
    expect(report.value.webSeeds).toHaveLength(1);
    expect(report.value.exactLength).toBe("3905945600");
  });

  it("converts a base32 info hash to hex", () => {
    const zeros = base32ToHex("AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA");
    expect(zeros.ok && zeros.value).toBe("0".repeat(40));
    expect(base32ToHex("too-short").ok).toBe(false);
  });

  it("refuses a link with no xt and a bad hash", () => {
    expect(parseMagnet("magnet:?dn=no-hash").ok).toBe(false);
    expect(parseMagnet("magnet:?xt=urn:btih:zzz").ok).toBe(false);
    expect(parseMagnet("https://example.com").ok).toBe(false);
  });
});
