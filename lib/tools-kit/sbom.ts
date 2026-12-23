/**
 * SBOM reading and comparison — CycloneDX JSON and SPDX 2.x JSON.
 *
 * The two formats describe the same thing with different field names, so both
 * are normalised into one component shape first; everything after that (diff,
 * licence roll-up, risk buckets) works on the normalised list.
 */

import { fail, ok, type ToolOutcome } from "./types";

export type SbomFormat = "cyclonedx" | "spdx";

export interface SbomComponent {
  name: string;
  version: string;
  /** Package URL when the document carries one, else "". */
  purl: string;
  licenses: string[];
}

export interface Sbom {
  format: SbomFormat;
  specVersion: string;
  name: string;
  components: SbomComponent[];
}

export type LicenseRisk = "permissive" | "weak-copyleft" | "strong-copyleft" | "unknown";

const PERMISSIVE = new Set([
  "mit", "apache-2.0", "apache 2.0", "bsd-2-clause", "bsd-3-clause", "isc", "0bsd",
  "unlicense", "cc0-1.0", "zlib", "python-2.0", "postgresql", "blueoak-1.0.0", "wtfpl",
]);

const WEAK = new Set([
  "lgpl-2.1", "lgpl-2.1-only", "lgpl-2.1-or-later", "lgpl-3.0", "lgpl-3.0-only",
  "lgpl-3.0-or-later", "mpl-2.0", "epl-1.0", "epl-2.0", "cddl-1.0", "cddl-1.1",
]);

const STRONG = new Set([
  "gpl-2.0", "gpl-2.0-only", "gpl-2.0-or-later", "gpl-3.0", "gpl-3.0-only",
  "gpl-3.0-or-later", "agpl-3.0", "agpl-3.0-only", "agpl-3.0-or-later", "sspl-1.0",
  "osl-3.0", "eupl-1.2",
]);

/** Classify one SPDX licence identifier (expression operators are ignored). */
export function licenseRisk(id: string): LicenseRisk {
  const key = id.trim().toLowerCase().replace(/^\(|\)$/g, "");
  if (!key) return "unknown";
  if (PERMISSIVE.has(key)) return "permissive";
  if (WEAK.has(key)) return "weak-copyleft";
  if (STRONG.has(key)) return "strong-copyleft";
  return "unknown";
}

/** Split an SPDX expression into its licence identifiers. */
export function licenseIds(expression: string): string[] {
  if (!expression) return [];
  const cleaned = expression.replace(/[()]/g, " ").replace(/\b(AND|OR|WITH)\b/gi, " ");
  return cleaned
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0 && !/^[0-9.]+$/.test(token));
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function cyclonedx(json: Record<string, unknown>): Sbom {
  const metadata = (json.metadata ?? {}) as Record<string, unknown>;
  const root = (metadata.component ?? {}) as Record<string, unknown>;
  const raw = Array.isArray(json.components) ? json.components : [];
  const components: SbomComponent[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Record<string, unknown>;
    const name = asString(item.name);
    if (!name) continue;
    const list = Array.isArray(item.licenses) ? item.licenses : [];
    const licenses: string[] = [];
    for (const licence of list) {
      if (!licence || typeof licence !== "object") continue;
      const holder = licence as Record<string, unknown>;
      const inner = (holder.license ?? {}) as Record<string, unknown>;
      const id = asString(inner.id) || asString(inner.name) || asString(holder.expression);
      if (id) licenses.push(id);
    }
    components.push({ name, version: asString(item.version), purl: asString(item.purl), licenses });
  }

  return {
    format: "cyclonedx",
    specVersion: asString(json.specVersion),
    name: asString(root.name),
    components,
  };
}

function spdx(json: Record<string, unknown>): Sbom {
  const raw = Array.isArray(json.packages) ? json.packages : [];
  const components: SbomComponent[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Record<string, unknown>;
    const name = asString(item.name);
    if (!name) continue;

    let purl = "";
    const refs = Array.isArray(item.externalRefs) ? item.externalRefs : [];
    for (const ref of refs) {
      if (!ref || typeof ref !== "object") continue;
      const holder = ref as Record<string, unknown>;
      if (asString(holder.referenceType).toLowerCase() === "purl") {
        purl = asString(holder.referenceLocator);
        break;
      }
    }

    const declared = asString(item.licenseDeclared);
    const concluded = asString(item.licenseConcluded);
    const expression = declared && !/^NOASSERTION$/i.test(declared) ? declared : concluded;
    const licenses = /^NOASSERTION$/i.test(expression) ? [] : licenseIds(expression);

    components.push({ name, version: asString(item.versionInfo), purl, licenses });
  }

  return {
    format: "spdx",
    specVersion: asString(json.spdxVersion),
    name: asString(json.name),
    components,
  };
}

/** Parse a CycloneDX or SPDX JSON document. */
export function parseSbom(text: string): ToolOutcome<Sbom> {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (cause) {
    return fail(`不是合法 JSON：${(cause as Error).message}`);
  }
  if (!json || typeof json !== "object" || Array.isArray(json)) {
    return fail("顶层必须是 JSON 对象。");
  }
  const doc = json as Record<string, unknown>;

  if (asString(doc.bomFormat).toLowerCase() === "cyclonedx") return ok(cyclonedx(doc));
  if (asString(doc.spdxVersion)) return ok(spdx(doc));
  // Tolerate documents that only carry the shape, not the marker.
  if (Array.isArray(doc.components)) return ok(cyclonedx(doc));
  if (Array.isArray(doc.packages)) return ok(spdx(doc));
  return fail("没认出格式：既不是 CycloneDX（bomFormat/components），也不是 SPDX（spdxVersion/packages）。");
}

function keyOf(component: SbomComponent): string {
  if (component.purl) return component.purl.toLowerCase();
  return `${component.name.toLowerCase()}@${component.version}`;
}

export interface SbomDiff {
  added: SbomComponent[];
  removed: SbomComponent[];
  versionChanged: { name: string; from: string; to: string }[];
  licenseChanged: { name: string; from: string; to: string }[];
  unchanged: number;
}

/** Compare two documents by purl (falling back to name@version). */
export function diffSbom(before: Sbom, after: Sbom): SbomDiff {
  const beforeMap = new Map(before.components.map((component) => [keyOf(component), component]));
  const afterMap = new Map(after.components.map((component) => [keyOf(component), component]));

  const added: SbomComponent[] = [];
  const removed: SbomComponent[] = [];
  const versionChanged: SbomDiff["versionChanged"] = [];
  const licenseChanged: SbomDiff["licenseChanged"] = [];
  let unchanged = 0;

  // Pair by name when a purl is absent on one side but present on the other.
  const beforeByName = new Map<string, SbomComponent[]>();
  for (const component of before.components) {
    const list = beforeByName.get(component.name.toLowerCase()) ?? [];
    list.push(component);
    beforeByName.set(component.name.toLowerCase(), list);
  }

  for (const component of after.components) {
    const direct = beforeMap.get(keyOf(component));
    let match = direct;
    if (!match) {
      const candidates = beforeByName.get(component.name.toLowerCase()) ?? [];
      match = candidates.find((candidate) => !afterMap.has(keyOf(candidate)) || candidate.version === component.version);
    }
    if (!match) {
      added.push(component);
      continue;
    }
    const versionSame = match.version === component.version;
    const licenseSame =
      match.licenses.map((id) => id.toLowerCase()).sort().join(",") ===
      component.licenses.map((id) => id.toLowerCase()).sort().join(",");
    if (!versionSame) versionChanged.push({ name: component.name, from: match.version, to: component.version });
    if (!licenseSame) {
      licenseChanged.push({ name: component.name, from: match.licenses.join(", "), to: component.licenses.join(", ") });
    }
    if (versionSame && licenseSame) unchanged += 1;
  }

  const afterNames = new Set(after.components.map((component) => keyOf(component)));
  const afterByName = new Map(after.components.map((component) => [component.name.toLowerCase(), component]));
  for (const component of before.components) {
    if (afterNames.has(keyOf(component))) continue;
    const sibling = afterByName.get(component.name.toLowerCase());
    if (sibling) continue;
    removed.push(component);
  }

  return { added, removed, versionChanged, licenseChanged, unchanged };
}

export interface LicenseBucket {
  license: string;
  risk: LicenseRisk;
  count: number;
  components: string[];
}

/** Group components by licence, riskiest first then by count. */
export function licenseBuckets(components: SbomComponent[]): LicenseBucket[] {
  const buckets = new Map<string, LicenseBucket>();
  const order: Record<LicenseRisk, number> = { "strong-copyleft": 0, "weak-copyleft": 1, unknown: 2, permissive: 3 };

  for (const component of components) {
    const ids = component.licenses.length ? component.licenses : ["(未声明)"];
    for (const id of ids) {
      const bucket = buckets.get(id) ?? { license: id, risk: licenseRisk(id), count: 0, components: [] };
      bucket.count += 1;
      bucket.components.push(component.name);
      buckets.set(id, bucket);
    }
  }

  return [...buckets.values()].sort((a, b) => order[a.risk] - order[b.risk] || b.count - a.count);
}

/** Render the licence roll-up as a plain-text report. */
export function licenseReport(sbom: Sbom): string {
  const buckets = licenseBuckets(sbom.components);
  const riskLabel: Record<LicenseRisk, string> = {
    "strong-copyleft": "强著佐权",
    "weak-copyleft": "弱著佐权",
    permissive: "宽松",
    unknown: "未识别",
  };
  const lines = [
    `# 许可证报告`,
    ``,
    `- 文档：${sbom.name || "(未命名)"} · ${sbom.format === "cyclonedx" ? "CycloneDX" : "SPDX"} ${sbom.specVersion}`,
    `- 组件：${sbom.components.length} 个，许可证组合 ${buckets.length} 种`,
    ``,
    `| 许可证 | 类型 | 组件数 |`,
    `| --- | --- | --- |`,
  ];
  for (const bucket of buckets) {
    lines.push(`| ${bucket.license} | ${riskLabel[bucket.risk]} | ${bucket.count} |`);
  }
  const flagged = buckets.filter((bucket) => bucket.risk === "strong-copyleft");
  lines.push("", flagged.length ? `## 需要人工确认（强著佐权）` : `## 需要人工确认（强著佐权）`, "");
  if (!flagged.length) {
    lines.push("没有强著佐权许可证。");
  } else {
    for (const bucket of flagged) {
      lines.push(`- **${bucket.license}** — ${bucket.count} 个：${bucket.components.slice(0, 12).join("、")}${bucket.components.length > 12 ? " 等" : ""}`);
    }
  }
  const undeclared = buckets.find((bucket) => bucket.license === "(未声明)");
  if (undeclared) {
    lines.push("", `## 未声明许可证`, "", `${undeclared.count} 个组件没有许可证字段：${undeclared.components.slice(0, 12).join("、")}`);
  }
  return lines.join("\n");
}

/** Render a diff as a plain-text summary. */
export function diffReport(diff: SbomDiff): string {
  const lines = [
    `# SBOM 差异`,
    ``,
    `- 新增 ${diff.added.length} · 移除 ${diff.removed.length} · 版本变化 ${diff.versionChanged.length} · 许可证变化 ${diff.licenseChanged.length} · 未变 ${diff.unchanged}`,
  ];
  const section = (title: string, items: string[]) => {
    if (!items.length) return;
    lines.push("", `## ${title}`, "");
    for (const item of items) lines.push(`- ${item}`);
  };
  section("新增", diff.added.map((component) => `${component.name}@${component.version || "?"}${component.licenses.length ? ` — ${component.licenses.join(", ")}` : ""}`));
  section("移除", diff.removed.map((component) => `${component.name}@${component.version || "?"}`));
  section("版本变化", diff.versionChanged.map((change) => `${change.name}: ${change.from || "?"} → ${change.to || "?"}`));
  section("许可证变化", diff.licenseChanged.map((change) => `${change.name}: ${change.from || "(无)"} → ${change.to || "(无)"}`));
  return lines.join("\n");
}
