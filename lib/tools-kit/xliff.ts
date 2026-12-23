/**
 * Translation file checks — XLIFF 1.2 / 2.0 and gettext PO.
 *
 * A translation ships broken in a handful of well-known ways: an empty target,
 * a target that is still the source string, a placeholder that was dropped or
 * duplicated while translating, and an inline tag that moved. All four are
 * detectable without knowing the language.
 */

import { fail, ok, type ToolOutcome } from "./types";

export interface TranslationUnit {
  id: string;
  source: string;
  target: string;
  /** XLIFF state attribute, or "fuzzy" for an untranslated PO entry. */
  state: string;
  notes: string[];
}

function decodeEntities(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&amp;/g, "&");
}

function stripCdata(text: string): string {
  return text.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
}

/**
 * Inner text of an element. Inline tags are kept — a translator dropping
 * `<b>` is exactly the defect this file exists to catch — while placeholder
 * elements (`<ph>`, `<x>`) collapse to their text because they carry no markup.
 */
function innerText(xml: string, tag: string): string | null {
  const match = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`).exec(xml);
  if (!match) return null;
  const raw = stripCdata(match[1])
    .replace(/<ph\b[^>]*\/>/g, "")
    .replace(/<ph\b[^>]*>([\s\S]*?)<\/ph>/g, "$1")
    .replace(/<x\b[^>]*\/>/g, "");
  return decodeEntities(raw).trim();
}

function attr(xml: string, name: string): string {
  const match = new RegExp(`\\b${name}="([^"]*)"`).exec(xml);
  return match ? decodeEntities(match[1]) : "";
}

/** Parse a .xliff / .xlf document (1.2 trans-unit, 2.0 unit/segment). */
export function parseXliff(text: string): ToolOutcome<TranslationUnit[]> {
  if (!/<(xliff|file|unit|trans-unit)\b/.test(text)) {
    return fail("没找到 XLIFF 结构（xliff / file / trans-unit / unit）。");
  }
  const units: TranslationUnit[] = [];

  const transUnit = /<trans-unit\b([^>]*)>([\s\S]*?)<\/trans-unit>/g;
  let match: RegExpExecArray | null;
  while ((match = transUnit.exec(text))) {
    const body = match[2];
    units.push({
      id: attr(match[1], "id") || `unit-${units.length + 1}`,
      source: innerText(body, "source") ?? "",
      target: innerText(body, "target") ?? "",
      state: attr(match[1], "state") || (/<target\b[^>]*\bstate="([^"]*)"/.test(body) ? attr(/<target\b[^>]*>/.exec(body)?.[0] ?? "", "state") : ""),
      notes: [],
    });
  }

  if (!units.length) {
    const unitTag = /<unit\b([^>]*)>([\s\S]*?)<\/unit>/g;
    while ((match = unitTag.exec(text))) {
      const body = match[2];
      const segments = body.split(/<segment\b/).slice(1);
      const source = innerText(body, "source") ?? "";
      const target = innerText(body, "target") ?? "";
      units.push({
        id: attr(match[1], "id") || `unit-${units.length + 1}`,
        source,
        target,
        state: segments.length ? attr(`<segment ${segments[0]}`, "state") : "",
        notes: [],
      });
    }
  }

  if (!units.length) return fail("结构存在但没有可读的 source/target 单元。");
  return ok(units);
}

/** Parse a gettext .po file, plural entries collapsed to their first form. */
export function parsePo(text: string): TranslationUnit[] {
  const units: TranslationUnit[] = [];
  const blocks = text.replace(/\r\n/g, "\n").split(/\n{2,}/);
  let index = 0;

  const unquote = (line: string): string => {
    const match = /"((?:[^"\\]|\\.)*)"/.exec(line);
    if (!match) return "";
    return match[1].replace(/\\n/g, "\n").replace(/\\t/g, "\t").replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  };

  for (const block of blocks) {
    const lines = block.split("\n").filter((line) => line.trim().length > 0);
    if (!lines.length) continue;
    let id = "";
    let msgid = "";
    let msgstr = "";
    let fuzzy = false;
    let plural = "";
    let current: "id" | "str" | "other" | null = null;

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith("#,")) {
        if (/fuzzy/.test(trimmed)) fuzzy = true;
        continue;
      }
      if (trimmed.startsWith("#")) continue;
      if (trimmed.startsWith("msgctxt")) {
        current = "other";
        id = unquote(trimmed);
        continue;
      }
      if (trimmed.startsWith("msgid_plural")) {
        current = "other";
        plural = unquote(trimmed);
        continue;
      }
      if (trimmed.startsWith("msgid")) {
        current = "id";
        msgid = unquote(trimmed);
        continue;
      }
      if (/^msgstr(\[\d+\])?/.test(trimmed)) {
        current = "str";
        if (/^msgstr(\[0\])?/.test(trimmed)) msgstr = unquote(trimmed);
        continue;
      }
      if (trimmed.startsWith('"')) {
        const piece = unquote(trimmed);
        if (current === "id") msgid += piece;
        else if (current === "str") msgstr += piece;
      }
    }

    if (!msgid) continue;
    index += 1;
    units.push({
      id: id || msgid.slice(0, 40),
      source: msgid,
      target: msgstr,
      state: fuzzy ? "fuzzy" : msgstr ? "translated" : "new",
      notes: plural ? [`复数形式：${plural}`] : [],
    });
  }

  return units;
}

const PLACEHOLDER = /%(\d+\$)?[-+ 0#]*\d*(?:\.\d+)?[sdifuxX@]|\{\d+\}|\{\{[^{}]+\}\}|\$\{[^}]+\}|%[A-Za-z_][A-Za-z0-9_]*%|<\/?[A-Za-z][^>]*>/g;

/** Placeholders and inline tags, as a multiset (sorted strings). */
export function placeholders(text: string): string[] {
  return (text.match(PLACEHOLDER) ?? []).map((token) => token.toLowerCase()).sort();
}

export type IssueKind = "untranslated" | "identical" | "placeholder" | "tag" | "fuzzy" | "whitespace";

export interface TranslationIssue {
  id: string;
  kind: IssueKind;
  detail: string;
}

export interface TranslationCheck {
  total: number;
  translated: number;
  issues: TranslationIssue[];
  byKind: Record<IssueKind, number>;
}

/** Check every unit; `identical` is skipped when the language marks it as valid. */
export function checkTranslations(
  units: TranslationUnit[],
  options: { allowIdentical?: boolean; flagFuzzy?: boolean } = {},
): TranslationCheck {
  const issues: TranslationIssue[] = [];
  const byKind: Record<IssueKind, number> = {
    untranslated: 0, identical: 0, placeholder: 0, tag: 0, fuzzy: 0, whitespace: 0,
  };
  let translated = 0;

  for (const unit of units) {
    const push = (kind: IssueKind, detail: string) => {
      byKind[kind] += 1;
      issues.push({ id: unit.id, kind, detail });
    };

    if (unit.state === "fuzzy" && (options.flagFuzzy ?? true)) push("fuzzy", "标记为 fuzzy，通常不会发布。");

    if (!unit.target.trim()) {
      if (unit.source.trim()) push("untranslated", "目标为空。");
      continue;
    }
    translated += 1;

    if (!options.allowIdentical && unit.target.trim() === unit.source.trim() && /[A-Za-z\u4e00-\u9fa5]/.test(unit.source)) {
      push("identical", "译文与原文完全相同。");
    }

    const sourceTokens = placeholders(unit.source);
    const targetTokens = placeholders(unit.target);
    const tags = (list: string[]) => list.filter((token) => token.startsWith("<"));
    const vars = (list: string[]) => list.filter((token) => !token.startsWith("<"));

    if (vars(sourceTokens).join("|") !== vars(targetTokens).join("|")) {
      push("placeholder", `占位符不一致：原文 [${vars(sourceTokens).join(" ") || "无"}]，译文 [${vars(targetTokens).join(" ") || "无"}]。`);
    }
    if (tags(sourceTokens).join("|") !== tags(targetTokens).join("|")) {
      push("tag", `内嵌标签不一致：原文 [${tags(sourceTokens).join(" ") || "无"}]，译文 [${tags(targetTokens).join(" ") || "无"}]。`);
    }

    const sourceHead = /^\s/.test(unit.source);
    const targetHead = /^\s/.test(unit.target);
    const sourceTail = /\s$/.test(unit.source);
    const targetTail = /\s$/.test(unit.target);
    if (sourceHead !== targetHead || sourceTail !== targetTail) {
      push("whitespace", "首尾空白与原文不一致，拼接时可能缺空格。");
    }
  }

  return { total: units.length, translated, issues, byKind };
}

/** One-screen text summary of a check. */
export function checkReport(check: TranslationCheck, fileLabel: string): string {
  const lines = [
    `# 译文校验 — ${fileLabel}`,
    ``,
    `- 条目 ${check.total} · 已译 ${check.translated} · 未译 ${check.byKind.untranslated}`,
    `- 问题：占位符 ${check.byKind.placeholder} · 标签 ${check.byKind.tag} · 同原文 ${check.byKind.identical} · fuzzy ${check.byKind.fuzzy} · 空白 ${check.byKind.whitespace}`,
  ];
  if (!check.issues.length) {
    lines.push("", "没有发现问题。");
    return lines.join("\n");
  }
  lines.push("", `## 明细（${check.issues.length}）`, "");
  for (const issue of check.issues.slice(0, 200)) {
    lines.push(`- [${issue.kind}] ${issue.id} — ${issue.detail}`);
  }
  if (check.issues.length > 200) lines.push(`- …还有 ${check.issues.length - 200} 条`);
  return lines.join("\n");
}
