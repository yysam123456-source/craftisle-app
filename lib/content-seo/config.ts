/**
 * 内容层 SEO 的单一事实源（T1）。
 *
 * 事实纪律：这里的每个数字都来自 docs/ARCHITECTURE-content-seo.md 的【实测】结论，
 * 不是「看起来合理」的默认值。任何页面类型的最低词数只允许在此处定义一次；
 * 门禁脚本与渲染层都读这里，禁止在别处复制魔法数字或调低阈值。
 */

/** 由内容 SEO 门禁管辖的页面类型。 */
export type ContentPageType = "guide" | "provider" | "translation";

/**
 * 页面厚度门槛。
 *   guide      —— 新增人工审校指南的可见正文最低词数（对齐 alternatives 的 800 阈值）
 *   provider   —— 每家 provider 的编辑层独有正文最低词数（数据字段另计，不靠它凑字数）
 *   translation—— 人工审校翻译必须齐备的字段数（结构门槛，不是词数）
 */
export const THRESHOLDS: Record<ContentPageType, number> = {
  guide: 800,
  provider: 600,
  translation: 12,
};

/** Provider 双门槛的数据层规则（实测筛出 41/89 合格）。 */
export interface ProviderRule {
  minNotesWords: number;
  minDistinctFields: number;
  blockingFlags: readonly string[];
  minModels: number;
  minEditorialWords: number;
}

export const PROVIDER_RULE: ProviderRule = {
  minNotesWords: 40,
  minDistinctFields: 4,
  blockingFlags: ["models-unconfirmed", "base-url-unconfirmed"],
  minModels: 1,
  minEditorialWords: 600,
};

/** 参与「独有字段 ≥4」计数的上游字段（顺序固定，保证计数可复现）。 */
export const PROVIDER_DATA_FIELDS = [
  "free_offer",
  "rate_limit",
  "quota",
  "signup",
  "extra_setup",
  "verification",
  "notes",
] as const;

/** 关键词从「假设」升级为「实测」的闸门；未达标只允许保留试点页。 */
export interface KeywordUnlockRule {
  minSnapshots: number;
  minImpressions: number;
  maxPosition: number;
}

export const KEYWORD_UNLOCK: KeywordUnlockRule = {
  minSnapshots: 2,
  minImpressions: 20,
  maxPosition: 20,
};

/**
 * public/locales/ 的短码 ↔ app/sitemap.ts 的 BCP47 码。
 * 两套码在仓库里本就不一致（DEBT 遗留），此处写死映射，禁止运行时猜测。
 * en 是英文原页，不走 /api-finder/l/<lang> 路由。
 */
export const LOCALE_MAP: Record<string, string> = {
  ar: "ar",
  cn: "zh-CN",
  de: "de",
  en: "en",
  es: "es",
  fr: "fr",
  hi: "hi",
  it: "it",
  jp: "ja",
  ko: "ko",
  pt: "pt",
  ru: "ru",
  th: "th",
  tr: "tr",
};

/** BCP47 → 短码的反查表（由 LOCALE_MAP 派生，单一事实源）。 */
export const BCP47_TO_SHORT: Record<string, string> = Object.fromEntries(
  Object.entries(LOCALE_MAP).map(([short, bcp47]) => [bcp47, short])
);

/** 内容页路由构造器；渲染层与 sitemap 必须共用，避免两套 URL 规则漂移。 */
export const CONTENT_ROUTES = {
  guide: (slug: string): string => `/blog/tools/${slug}`,
  providerHub: "/api-finder/provider" as const,
  provider: (id: string): string => `/api-finder/provider/${id}`,
  translated: (lang: string): string => `/api-finder/l/${lang}`,
  finder: "/api-finder" as const,
};

/**
 * zh-CN 试点的 12 个顶层字段。缺一或多项即 P0；`faq` 的条数另由
 * toolMeta["free-ai-api-finder"].faq 决定（当前 6 条）。
 */
export const TRANSLATION_FIELDS = [
  "lang",
  "source",
  "title",
  "description",
  "quickAnswer",
  "h2",
  "h3",
  "faq",
  "disclaimer",
  "reviewedBy",
  "reviewedAt",
  "sourceHash",
] as const;

/** 现有 api-finder 页的标题/小标题条数（用于翻译完整性断言）。 */
export const API_FINDER_HEADING_COUNTS = { h2: 6, h3: 6 } as const;

/** 证据状态。measured-nearby = 邻近词有真实曝光，但本页主题词本身仍是假设。 */
export type EvidenceStatus = "measured" | "measured-nearby" | "hypothesis";

export const EVIDENCE_STATUSES: readonly EvidenceStatus[] = [
  "measured",
  "measured-nearby",
  "hypothesis",
];

/** 零曝光词清单：只能标 hypothesis + impressions=0，禁止写成「实测有需求」。 */
export const ZERO_IMPRESSION_QUERIES = [
  "claude code",
  "no card",
  "no credit card",
  "free api",
  "api key",
  "gemini api",
  "free gemini",
  "claude api",
  "anthropic",
] as const;

/** 唯一有邻近实测信号的查询词（28d / 4 快照：31 imp / 0 clk / pos 10）。 */
export const MEASURED_NEARBY_QUERY = "google gemini vs chatgpt" as const;
