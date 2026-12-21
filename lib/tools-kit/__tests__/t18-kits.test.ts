import { describe, expect, it } from "vitest";
import { deflateSync } from "node:zlib";
import { contrastMatrix, deltaE2000, paletteFromHex, parseLabCsv } from "../color-metrics";
import { parseSfnt, readCmap, readNameTable, subsetManifest, woff1Encode } from "../font-kit";
import { htmlWarnings } from "../dom-to-image";
import { jwkToPem, pemToJwk } from "../jwk-pem";
import { compareSpecificities, specificity } from "../css-selectors";
import { checkLocalLinks, headingSlug } from "../markdown-links";

function u16(value: number): number[] {
  return [(value >> 8) & 0xff, value & 0xff];
}

function u32(value: number): number[] {
  return [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff];
}

function tag(text: string): number[] {
  return Array.from(text).map((char) => char.charCodeAt(0));
}

/** Minimal sfnt with a name and cmap format 4 table for parser tests. */
function minimalFont(): Uint8Array {
  const nameBody = [
    ...u16(0), ...u16(1), ...u16(6),
    ...u16(3), ...u16(1), ...u16(0x409), ...u16(1), ...u16(8), ...u16(12),
    ...u16(0x54), ...u16(0x65), ...u16(0x73), ...u16(0x74),
  ];
  // format 4: one real segment mapping 0x0048 ('H') to glyph 1, plus the
  // mandatory 0xffff sentinel segment.
  const cmapBody = [
    ...u16(0), ...u16(1),
    ...u16(3), ...u16(1), ...u32(12),
    ...u16(4), ...u16(32), ...u16(0), ...u16(4),
    ...u16(4), ...u16(1), ...u16(0),
    ...u16(0x48), ...u16(0xffff),
    ...u16(0),
    ...u16(0x48), ...u16(0xffff),
    ...u16(0xffb9), ...u16(1),
    ...u16(0), ...u16(0), ...u16(0), ...u16(0),
  ];
  const header = [...tag("\x00\x01\x00\x00"), ...u16(2), ...u16(0), ...u16(0), ...u16(0)];
  const cmapOffset = 12 + 2 * 16;
  const nameOffset = cmapOffset + cmapBody.length;
  const entries = [
    ...tag("cmap"), ...u32(0), ...u32(cmapOffset), ...u32(cmapBody.length),
    ...tag("name"), ...u32(0), ...u32(nameOffset), ...u32(nameBody.length),
  ];
  return new Uint8Array([...header, ...entries, ...cmapBody, ...nameBody]);
}

describe("color metrics", () => {
  it("scores black on white as 21:1", () => {
    const outcome = contrastMatrix(["#000000", "#ffffff"]);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.value.pairs[0][1].ratio).toBeCloseTo(21, 6);
    expect(outcome.value.pairs[0][1].aaaNormal).toBe(true);
  });

  it("builds six HEX palette schemes", () => {
    const outcome = paletteFromHex("#336699");
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.value).toHaveLength(6);
    expect(outcome.value.every((p) => p.colors.every((c) => /^#[0-9a-f]{6}$/.test(c)))).toBe(true);
  });

  it("computes CIEDE2000 endpoints", () => {
    expect(deltaE2000({ L: 50, a: 20, b: -30 }, { L: 50, a: 20, b: -30 })).toBeCloseTo(0, 9);
    expect(deltaE2000({ L: 0, a: 0, b: 0 }, { L: 100, a: 0, b: 0 })).toBeCloseTo(100, 1);
  });

  it("parses Lab CSV and rejects bad rows", () => {
    const good = parseLabCsv("target,50,20,-30\nmeasured,51,19,-29");
    expect(good.ok).toBe(true);
    expect(parseLabCsv("target,120,0,0").ok).toBe(false);
  });

  it("skips an optional CSV header row", () => {
    const outcome = parseLabCsv("label,L,a,b\nfirst,50,20,-30");
    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.value).toHaveLength(1);
      expect(outcome.value[0].label).toBe("first");
    }
  });
});

describe("font kit", () => {
  it("reads a minimal sfnt directory and name table", () => {
    const parsed = parseSfnt(minimalFont());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.flavour).toBe("ttf");
    expect(parsed.value.tables.has("cmap")).toBe(true);
    const name = readNameTable(parsed.value);
    expect(name.ok, name.ok ? "" : name.issues[0].message).toBe(true);
    if (name.ok) expect(name.value.family).toBe("Test");
  });

  it("reads cmap format 4 mappings", () => {
    const parsed = parseSfnt(minimalFont());
    if (!parsed.ok) throw new Error(parsed.issues[0].message);
    const cmap = readCmap(parsed.value);
    expect(cmap.ok, cmap.ok ? "" : cmap.issues[0].message).toBe(true);
    if (cmap.ok) {
      expect(cmap.value.format).toBe(4);
      expect(cmap.value.mappings.get(0x48)).toBe(1);
    }
  });

  it("plans a subset with unicode-range and missing glyphs", () => {
    const cmap = { format: 4 as const, mappings: new Map([[0x48, 1]]) };
    const manifest = subsetManifest("H汉", cmap);
    expect(manifest.ok).toBe(true);
    if (manifest.ok) {
      expect(manifest.value.codepoints).toEqual([0x48]);
      expect(manifest.value.missing).toEqual([0x6c49]);
      expect(manifest.value.css).toContain("U+0048");
      expect(manifest.value.css).toContain("subset.woff");
      expect(manifest.value.css).toContain("format('woff')");
      expect(manifest.value.coverage).toBeCloseTo(50, 6);
    }
  });

  it("writes a WOFF1 container with wOFF magic and correct length", async () => {
    const parsed = parseSfnt(minimalFont());
    if (!parsed.ok) throw new Error(parsed.issues[0].message);
    const outcome = await woff1Encode(parsed.value, async (bytes) => new Uint8Array(deflateSync(bytes)));
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const bytes = outcome.value;
    expect(String.fromCharCode(...bytes.subarray(0, 4))).toBe("wOFF");
    const declared = ((bytes[8] << 24) | (bytes[9] << 16) | (bytes[10] << 8) | bytes[11]) >>> 0;
    expect(declared).toBe(bytes.length);
  });
});

describe("dom-to-image warnings", () => {
  it("warns about scripts and external assets", () => {
    const warnings = htmlWarnings('<script>alert(1)</script><img src="https://example.com/a.png">');
    expect(warnings.some((w) => w.includes("Scripts"))).toBe(true);
    expect(warnings.some((w) => w.includes("External"))).toBe(true);
  });
});

describe("JWK / PEM", () => {
  it("round-trips an EC public key", async () => {
    const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
    const pem = await jwkToPem(jwk, "public");
    expect(pem.ok).toBe(true);
    if (!pem.ok) return;
    expect(pem.value).toContain("-----BEGIN PUBLIC KEY-----");
    const back = await pemToJwk(pem.value);
    expect(back.ok).toBe(true);
    if (back.ok) expect(back.value.jwk.kty).toBe("EC");
  });

  it("refuses OKP keys with a readable message", async () => {
    const outcome = await jwkToPem({ kty: "OKP", crv: "Ed25519", x: "AAAA" }, "public");
    expect(outcome.ok).toBe(false);
  });
});

describe("CSS specificity", () => {
  it("scores ID, class and type", () => {
    const outcome = specificity("#id .class div");
    expect(outcome.ok).toBe(true);
    if (outcome.ok) expect(outcome.value.tuple).toBe("(1, 1, 1)");
  });

  it("takes the maximum inside :is() and zero for :where()", () => {
    const is = specificity(":is(.a, #b)");
    const where = specificity(":where(#x) .a");
    expect(is.ok && is.value.tuple).toBe("(1, 0, 0)");
    expect(where.ok && where.value.tuple).toBe("(0, 1, 0)");
  });

  it("handles :has() and sorts a list", () => {
    const outcome = compareSpecificities(["div", ":has(div, .c)", ".a"]);
    expect(outcome.ok).toBe(true);
    if (outcome.ok) expect(outcome.value[0].tuple).toBe("(0, 1, 0)");
  });

  it("rejects :nth-child(... of ...) instead of scoring it", () => {
    expect(specificity("li:nth-child(2n of .x)").ok).toBe(false);
  });
});

describe("markdown links", () => {
  it("generates GitHub-like heading slugs", () => {
    expect(headingSlug("Hello, World!")).toBe("hello-world");
  });

  it("finds a missing relative target and a bad anchor", () => {
    const report = checkLocalLinks([
      { path: "a.md", text: "# Title\n\n[ok](b.md#title) [bad](missing.md) [anchor](b.md#nope)" },
      { path: "b.md", text: "# Title\n" },
    ]);
    expect(report.ok).toBe(true);
    if (report.ok) {
      expect(report.value.checked).toBe(3);
      expect(report.value.broken).toHaveLength(2);
    }
  });
});
