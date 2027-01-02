/**
 * api-finder 分类页索引准入（B7，2027-01-03）
 *
 * 背景：线上抽样 15 条里 9 条 "Discovered - currently not indexed"，集中在 /api-finder/category/*。
 * 51 个分类页里有一半只有 3–6 条 API、描述加起来几十个词 —— 属于 Google 规模化内容政策
 * 里的「薄页」，既拖累整站抓取预算，也不可能被收录。
 *
 * 规则（阈值写死、可测，改阈值必须同步 docs/loop/api-finder-index-plan.md）：
 *   G1：provider 数 ≥ 5 **且** 分类内 API 描述总词数 ≥ 120 → 保留 index,follow，进 sitemap
 *   G2：其余 → noindex,follow（页面保留、仍可访问），**从 sitemap 移除**
 *
 * 「分类描述字数」口径：该分类下全部 API 的 description 词数之和（上游 public-apis
 * 分类本身没有介绍文字，这是唯一可复算、不靠人肉改写的数据源）。
 */
import { getAllCategories, getResourcesByCategory } from "./fmhy-data";

export const API_FINDER_G1_MIN_PROVIDERS = 5;
export const API_FINDER_G1_MIN_DESC_WORDS = 120;

export interface ApiCategoryIndexInfo {
  slug: string;
  name: string;
  providers: number;
  descWords: number;
  indexable: boolean;
}

function descWordCount(items: Array<{ description?: string }>): number {
  let n = 0;
  for (const it of items) {
    const d = String(it.description || "").trim();
    if (d) n += d.split(/\s+/).length;
  }
  return n;
}

export function listApiCategories(): ApiCategoryIndexInfo[] {
  const cats = (getAllCategories("public-apis") ?? []).filter(
    (c) => typeof c.slug === "string" && c.slug.startsWith("pa-"),
  );
  return cats
    .map((c) => {
      const items = getResourcesByCategory(c.slug as string);
      const providers = items.length;
      const descWords = descWordCount(items);
      return {
        slug: c.slug as string,
        name: c.name,
        providers,
        descWords,
        indexable: providers >= API_FINDER_G1_MIN_PROVIDERS && descWords >= API_FINDER_G1_MIN_DESC_WORDS,
      };
    })
    .sort((a, b) => b.providers - a.providers);
}

export function getApiCategoryIndexInfo(slug: string): ApiCategoryIndexInfo | null {
  return listApiCategories().find((c) => c.slug === slug) ?? null;
}
