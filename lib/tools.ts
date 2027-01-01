// Tool metadata for SEO
// Used by app/(marketing)/tools/[tool]/layout.tsx to generate dynamic metadata

export interface ToolMeta {
  title: string;
  desc: string;
  icon: string;
  badge?: string;
  category: string;
  external?: boolean;
  url?: string;
  /** Full description for DescriptionSection (HTML allowed) */
  description?: string;
  /** How-to-use steps for HowToUseSection */
  howToUse?: { heading: string; text: string }[];
  /** Use case cards for UseCasesSection */
  useCases?: { title: string; text: string }[];
  /** FAQ items for FAQSection */
  faq?: { q: string; a: string }[];
  /** Related tool IDs for RelatedToolsSection */
  relatedTools?: string[];
  /** Slug of the matching tool guide at /blog/tools/<slug> (see public/data/tool-blogs) */
  guideSlug?: string;
  /** Star rating 1-5, used for homepage Top Tools ranking */
  stars?: number;
  /** SEO-optimized title (for <title> tag) */
  seoTitle?: string;
  /** SEO-optimized description (150-160 chars, for <meta description>) */
  seoDesc?: string;
  /** SEO keywords array for <meta keywords> */
  seoKeywords?: string[];
}

// Category constants — the data now lives in lib/tool-categories.ts so that
// client components can import categories without bundling the whole toolMeta
// record (≈500 KB of prose). Re-exported here so every existing import of
// `CATEGORIES` / `CATEGORY_LIST` / `CategoryKey` from "./tools" still works.
import { CATEGORIES, CATEGORY_LIST } from "./tool-categories";
export { CATEGORIES, CATEGORY_LIST };
export type { CategoryKey } from "./tool-categories";

// 2027-01-01：toolMeta 的 2.1 万行 TS 字面量已拆到 data/tools.json（见 scripts/split-tools-data.mjs），
// 这里只保留类型 + 薄封装，导出符号与旧版完全一致；改动数据请改 data/tools.json 并跑 --check 校验。
import toolMetaData from "../data/tools.json";

export const toolMeta: Record<string, ToolMeta> = toolMetaData as unknown as Record<string, ToolMeta>;

export function getToolMeta(toolName: string): ToolMeta {
  return toolMeta[toolName] || { title: toolName, desc: "Utility tool", icon: "🔧", category: CATEGORIES.other };
}

/** Get all unique categories with tool counts */
export function getCategoryCounts(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const tool of Object.values(toolMeta)) {
    counts[tool.category] = (counts[tool.category] || 0) + 1;
  }
  return counts;
}
