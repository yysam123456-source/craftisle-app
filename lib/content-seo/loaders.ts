/**
 * 内容层 JSON 的统一读取入口（T1）。
 *
 * 约定：缺文件/坏文件不抛异常，返回 { data: null, source, errors }，
 * 由调用方（门禁 / RSC 页面）决定是 404、跳过还是 P0。这样夜间同步写坏一个
 * 文件时页面与门禁都能给出可诊断信息，而不是一个裸 ENOENT。
 */

import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { toolMeta } from "@/lib/tools";
import type { Model, Provider } from "@/lib/free-ai-apis";
import type { EvidenceStatus } from "./config";

const ROOT = process.cwd();

/** 统一返回壳：data 为 null 时 errors 至少有一条。 */
export interface LoadResult<T> {
  data: T | null;
  source: string;
  errors: string[];
}

export interface EditorialSection {
  heading: string;
  body: string;
  citations: string[];
}

export interface EditorialEntry {
  id: string;
  words: number;
  reviewer: string;
  reviewedAt: string;
  status: "draft" | "published";
  sections: EditorialSection[];
}

export interface EditorialManifestEntry {
  id: string;
  words: number;
  reviewer: string;
  reviewedAt: string;
  status: "draft" | "published";
}

export interface EvidenceRef {
  status: EvidenceStatus;
  queries: string[];
  source: "gsc-top-queries" | "tool-capability" | "prd-p1";
  snapshots: string[];
}

export interface GuideEntry {
  slug: string;
  title: string;
  toolName: string;
  toolUrl: string;
  category: string;
  date: string;
  readTime: number;
  tags: string[];
  evidence?: EvidenceRef;
  relatedIds?: string[];
  content: {
    intro: string;
    sections: { heading: string; body: string }[];
    conclusion: string;
  };
}

export interface TranslationEntry {
  lang: string;
  source: string;
  title: string;
  description: string;
  quickAnswer: string;
  h2: string[];
  h3: string[];
  faq: { q: string; a: string }[];
  disclaimer: string;
  reviewedBy: string;
  reviewedAt: string;
  sourceHash: string;
}

export interface KeywordEvidence {
  query: string;
  impressions: number;
  clicks: number;
  position: number;
  snapshots: string[];
  status: "measured" | "hypothesis";
}

const FILES = {
  providers: path.join(ROOT, "public/data/free-ai-apis/providers.json"),
  models: path.join(ROOT, "public/data/free-ai-apis/models.json"),
  editorialManifest: path.join(ROOT, "public/data/free-ai-apis/editorial/_manifest.json"),
  editorial: (id: string) => path.join(ROOT, "public/data/free-ai-apis/editorial", `${id}.json`),
  guides: path.join(ROOT, "public/data/tool-blogs"),
  guide: (slug: string) => path.join(ROOT, "public/data/tool-blogs", `${slug}.json`),
  i18n: path.join(ROOT, "public/data/i18n/api-finder"),
  translation: (lang: string) => path.join(ROOT, "public/data/i18n/api-finder", `${lang}.json`),
  keywordEvidence: path.join(ROOT, "data/seo/keyword-evidence.json"),
} as const;

/** 读一个 JSON 文件；不存在/解析失败都返回结构化错误，不抛。 */
function readJson<T>(file: string, source: string): LoadResult<T> {
  if (!existsSync(file)) {
    return { data: null, source, errors: [`文件不存在：${source}`] };
  }
  try {
    return { data: JSON.parse(readFileSync(file, "utf8")) as T, source, errors: [] };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { data: null, source, errors: [`JSON 解析失败：${source}（${message}）`] };
  }
}

export function loadProviders(): LoadResult<Provider[]> {
  return readJson<Provider[]>(FILES.providers, "public/data/free-ai-apis/providers.json");
}

export function loadModels(): LoadResult<Model[]> {
  return readJson<Model[]>(FILES.models, "public/data/free-ai-apis/models.json");
}

export function loadEditorialManifest(): LoadResult<EditorialManifestEntry[]> {
  return readJson<EditorialManifestEntry[]>(
    FILES.editorialManifest,
    "public/data/free-ai-apis/editorial/_manifest.json"
  );
}

export function loadEditorial(id: string): LoadResult<EditorialEntry> {
  return readJson<EditorialEntry>(FILES.editorial(id), `public/data/free-ai-apis/editorial/${id}.json`);
}

export function loadGuide(slug: string): LoadResult<GuideEntry> {
  return readJson<GuideEntry>(FILES.guide(slug), `public/data/tool-blogs/${slug}.json`);
}

/** 列出全部 guide slug（含未纳管的 legacy 稿）；_manifest.json 不算正文稿。 */
export function listGuideSlugs(): string[] {
  if (!existsSync(FILES.guides)) return [];
  return readdirSyncSafe(FILES.guides)
    .filter((name) => name.endsWith(".json") && name !== "_manifest.json")
    .map((name) => name.replace(/\.json$/, ""))
    .sort();
}

export function loadTranslation(lang: string): LoadResult<TranslationEntry> {
  return readJson<TranslationEntry>(FILES.translation(lang), `public/data/i18n/api-finder/${lang}.json`);
}

/** 列出已有 i18n 试点语言（BCP47 文件名）。 */
export function listTranslationLangs(): string[] {
  if (!existsSync(FILES.i18n)) return [];
  return readdirSyncSafe(FILES.i18n)
    .filter((name) => name.endsWith(".json"))
    .map((name) => name.replace(/\.json$/, ""))
    .sort();
}

export function loadKeywordEvidence(): LoadResult<KeywordEvidence[]> {
  return readJson<KeywordEvidence[]>(FILES.keywordEvidence, "data/seo/keyword-evidence.json");
}

/**
 * 英文源文案的规范化字符串：只取 toolMeta 中真正出现在 /api-finder 页面上的字段。
 * 门禁与翻译文件校验共用此函数；源文案一改，hash 立刻失配，逼迫人工重译。
 */
export function englishSourceStrings(): string[] {
  const meta = toolMeta["free-ai-api-finder"];
  if (!meta) return [];
  const howToUse = Array.isArray(meta.howToUse) ? meta.howToUse : [];
  const useCases = Array.isArray(meta.useCases) ? meta.useCases : [];
  const faq = Array.isArray(meta.faq) ? meta.faq : [];
  return [
    meta.seoTitle || meta.title || "",
    meta.seoDesc || meta.desc || "",
    meta.desc || "",
    ...howToUse.flatMap((item: { heading?: string; text?: string }) => [item.heading || "", item.text || ""]),
    ...useCases.flatMap((item: { title?: string; text?: string }) => [item.title || "", item.text || ""]),
    ...faq.flatMap((item: { q?: string; a?: string }) => [item.q || "", item.a || ""]),
  ];
}

/** 英文源文案的 sha256（小写 hex）；与 scripts/audit-content-seo.mjs 同算法。 */
export function computeSourceHash(): string {
  return createHash("sha256").update(JSON.stringify(englishSourceStrings()), "utf8").digest("hex");
}

function readdirSyncSafe(dir: string): string[] {
  try {
    return readdirSync(dir);
  } catch {
    return [];
  }
}
