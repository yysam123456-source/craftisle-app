import { describe, expect, it } from "vitest";
import { diffReport, diffSbom, licenseBuckets, licenseReport, licenseRisk, parseSbom } from "../sbom";
import { checkReport, checkTranslations, parsePo, parseXliff, placeholders } from "../xliff";
import { cutoffHz, defaultSpan, eng, opAmpSolve, resonantHz, response, sampleResponse } from "../electronics";

const CDX = JSON.stringify({
  bomFormat: "CycloneDX",
  specVersion: "1.5",
  metadata: { component: { name: "shop-front" } },
  components: [
    { name: "react", version: "18.2.0", purl: "pkg:npm/react@18.2.0", licenses: [{ license: { id: "MIT" } }] },
    { name: "left-pad", version: "1.3.0", purl: "pkg:npm/left-pad@1.3.0", licenses: [{ license: { id: "GPL-3.0-only" } }] },
    { name: "mystery", version: "0.1.0" },
  ],
});

const SPDX = JSON.stringify({
  spdxVersion: "SPDX-2.3",
  name: "shop-front",
  packages: [
    { name: "react", versionInfo: "18.3.0", licenseDeclared: "MIT", externalRefs: [{ referenceType: "purl", referenceLocator: "pkg:npm/react@18.3.0" }] },
    { name: "left-pad", versionInfo: "1.3.0", licenseDeclared: "GPL-3.0-only" },
    { name: "zod", versionInfo: "3.22.0", licenseDeclared: "(MIT OR Apache-2.0)", externalRefs: [{ referenceType: "purl", referenceLocator: "pkg:npm/zod@3.22.0" }] },
  ],
});

describe("sbom", () => {
  it("parses CycloneDX and SPDX into one shape", () => {
    const cdx = parseSbom(CDX);
    const spdx = parseSbom(SPDX);
    expect(cdx.ok && spdx.ok).toBe(true);
    if (!cdx.ok || !spdx.ok) return;
    expect(cdx.value.format).toBe("cyclonedx");
    expect(cdx.value.name).toBe("shop-front");
    expect(cdx.value.components.map((c) => c.name)).toEqual(["react", "left-pad", "mystery"]);
    expect(spdx.value.format).toBe("spdx");
    expect(spdx.value.components[2].licenses).toEqual(["MIT", "Apache-2.0"]);
    expect(spdx.value.components[1].purl).toBe("");
  });

  it("rejects documents that are neither format", () => {
    const out = parseSbom('{"hello":1}');
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.issues[0].message).toContain("没认出格式");
    expect(parseSbom("not json").ok).toBe(false);
  });

  it("diffs by purl with a name fallback when purl is missing", () => {
    const before = parseSbom(CDX);
    const after = parseSbom(SPDX);
    if (!before.ok || !after.ok) throw new Error("parse failed");
    const diff = diffSbom(before.value, after.value);
    expect(diff.versionChanged).toEqual([{ name: "react", from: "18.2.0", to: "18.3.0" }]);
    expect(diff.added.map((c) => c.name)).toEqual(["zod"]);
    expect(diff.removed.map((c) => c.name)).toEqual(["mystery"]);
    expect(diff.unchanged).toBe(1);
    const text = diffReport(diff);
    expect(text).toContain("新增 1");
    expect(text).toContain("react: 18.2.0 → 18.3.0");
  });

  it("detects a licence change on an unchanged version", () => {
    const a = parseSbom(JSON.stringify({ bomFormat: "CycloneDX", components: [{ name: "x", version: "1", licenses: [{ license: { id: "MIT" } }] }] }));
    const b = parseSbom(JSON.stringify({ bomFormat: "CycloneDX", components: [{ name: "x", version: "1", licenses: [{ license: { id: "AGPL-3.0-only" } }] }] }));
    if (!a.ok || !b.ok) throw new Error("parse failed");
    const diff = diffSbom(a.value, b.value);
    expect(diff.licenseChanged).toEqual([{ name: "x", from: "MIT", to: "AGPL-3.0-only" }]);
    expect(diff.added).toEqual([]);
    expect(diff.removed).toEqual([]);
  });

  it("ranks licences by risk and flags strong copyleft", () => {
    expect(licenseRisk("MIT")).toBe("permissive");
    expect(licenseRisk("LGPL-2.1-only")).toBe("weak-copyleft");
    expect(licenseRisk("AGPL-3.0-only")).toBe("strong-copyleft");
    expect(licenseRisk("Beerware")).toBe("unknown");

    const parsed = parseSbom(CDX);
    if (!parsed.ok) throw new Error("parse failed");
    const buckets = licenseBuckets(parsed.value.components);
    expect(buckets[0].license).toBe("GPL-3.0-only");
    expect(buckets[buckets.length - 1].license).toBe("MIT");
    const report = licenseReport(parsed.value);
    expect(report).toContain("强著佐权");
    expect(report).toContain("left-pad");
    expect(report).toContain("未声明");
  });
});

const XLIFF12 = `<?xml version="1.0"?>
<xliff version="1.2"><file source-language="en" target-language="zh-CN"><body>
<trans-unit id="a1"><source>Hello %s</source><target>你好</target></trans-unit>
<trans-unit id="a2"><source>Save &amp; close</source><target>保存</target></trans-unit>
<trans-unit id="a3"><source>Delete <g id="1">file</g></source><target>删除文件</target></trans-unit>
<trans-unit id="a4" state="needs-translation"><source>Cancel</source><target></target></trans-unit>
</body></file></xliff>`;

const PO = `msgid ""
msgstr ""
"Content-Type: text/plain; charset=UTF-8\\n"

msgid "Sign in"
msgstr "登录"

#, fuzzy
msgid "Sign out %s"
msgstr "退出"

msgid "Total: %d items"
msgstr "合计：%d 项"
`;

describe("translation checks", () => {
  it("parses XLIFF 1.2 units and decodes entities", () => {
    const out = parseXliff(XLIFF12);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.value).toHaveLength(4);
    expect(out.value[1].source).toBe("Save & close");
    expect(out.value[2].source).toContain("<g id=\"1\">");
    expect(out.value[3].state).toBe("needs-translation");
  });

  it("parses XLIFF 2.0 units with segment state", () => {
    const out = parseXliff(`<xliff version="2.0"><file id="f"><unit id="u1"><segment state="final"><source>One</source><target>一</target></segment></unit></file></xliff>`);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.value[0]).toMatchObject({ id: "u1", source: "One", target: "一", state: "final" });
  });

  it("treats placeholder tokens as a multiset", () => {
    expect(placeholders("Hi %s, {0} and %1$d <b>x</b>")).toEqual(["%1$d", "%s", "</b>", "<b>", "{0}"]);
  });

  it("flags untranslated, identical, placeholder and tag problems", () => {
    const out = parseXliff(XLIFF12);
    if (!out.ok) throw new Error("parse failed");
    const check = checkTranslations(out.value);
    expect(check.total).toBe(4);
    expect(check.byKind.untranslated).toBe(1);
    expect(check.byKind.placeholder).toBeGreaterThanOrEqual(1);
    expect(check.byKind.tag).toBe(1);
    expect(check.issues.some((issue) => issue.id === "a4" && issue.kind === "untranslated")).toBe(true);
    expect(checkReport(check, "zh-CN.xliff")).toContain("占位符");
  });

  it("parses PO, keeping the fuzzy flag", () => {
    const units = parsePo(PO);
    expect(units.map((unit) => unit.id)).toEqual(["Sign in", "Sign out %s", "Total: %d items"]);
    expect(units[1].state).toBe("fuzzy");
    const check = checkTranslations(units);
    expect(check.byKind.fuzzy).toBe(1);
    expect(check.issues.find((issue) => issue.kind === "fuzzy")?.id).toBe("Sign out %s");
    const tolerant = checkTranslations(units, { flagFuzzy: false });
    expect(tolerant.byKind.fuzzy).toBe(0);
  });
});

describe("electronics", () => {
  it("solves the four op-amp stages", () => {
    expect(opAmpSolve({ config: "non-inverting", r1: 1000, r2: 9000, vin: 0.5 }).gain).toBeCloseTo(10);
    expect(opAmpSolve({ config: "non-inverting", r1: 1000, r2: 9000, vin: 0.5 }).vout).toBeCloseTo(5);
    expect(opAmpSolve({ config: "inverting", r1: 1000, r2: 10000, vin: 0.2 }).vout).toBeCloseTo(-2);
    expect(opAmpSolve({ config: "buffer", r1: 0, r2: 0, vin: 3.3 })).toMatchObject({ gain: 1, vout: 3.3 });
    expect(opAmpSolve({ config: "difference", r1: 2000, r2: 4000, vin: 1.5 }).gain).toBeCloseTo(2);
    expect(Number.isNaN(opAmpSolve({ config: "inverting", r1: 0, r2: 1000, vin: 1 }).gain)).toBe(true);
  });

  it("finds the RC corner and hits −3 dB there", () => {
    const parts = { r: 1000, c: 100e-9, l: 0 };
    const fc = cutoffHz("rc-low", parts);
    expect(fc).toBeCloseTo(1591.55, 1);
    const at = response("rc-low", parts, fc);
    expect(20 * Math.log10(Math.hypot(at.re, at.im))).toBeCloseTo(-3.0103, 3);
    expect((Math.atan2(at.im, at.re) * 180) / Math.PI).toBeCloseTo(-45, 6);
  });

  it("treats the high-pass as the mirror of the low-pass", () => {
    const parts = { r: 1000, c: 100e-9, l: 0 };
    const fc = cutoffHz("rc-high", parts);
    const low = response("rc-low", parts, fc);
    const high = response("rc-high", parts, fc);
    expect(high.re).toBeCloseTo(low.re, 9);
    expect(high.im).toBeCloseTo(-low.im, 9);
  });

  it("resonates a series RLC at 1/(2π√LC) with unity gain", () => {
    const parts = { r: 10, c: 1e-6, l: 1e-3 };
    const f0 = resonantHz(parts);
    expect(f0).toBeCloseTo(5032.9, 0);
    const at = response("rlc-band", parts, f0);
    expect(at.re).toBeCloseTo(1, 3);
    expect(at.im).toBeCloseTo(0, 6);
  });

  it("samples a monotonic roll-off and builds a sensible span", () => {
    const parts = { r: 1000, c: 100e-9, l: 0 };
    const span = defaultSpan("rc-low", parts);
    expect(span.fMin).toBeCloseTo(15.9, 0);
    const points = sampleResponse("rc-low", parts, span.fMin, span.fMax, 120);
    expect(points).toHaveLength(120);
    for (let index = 1; index < points.length; index += 1) {
      expect(points[index].db).toBeLessThan(points[index - 1].db);
    }
    expect(points[0].db).toBeGreaterThan(-0.01);
  });

  it("formats engineering notation", () => {
    expect(eng(4700, "Ω")).toBe("4.7 kΩ");
    expect(eng(470e-9, "F")).toBe("470 nF");
    expect(eng(0, "V")).toBe("0 V");
    expect(eng(Number.NaN, "V")).toBe("—");
  });
});
