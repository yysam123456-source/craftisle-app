/**
 * 工具页 SEO 构建器 —— 从 app/tools/[tool]/page.tsx 抽出。
 *
 * 抽出的原因：有 8 个工具（ai-watermark-remover / handwriting-animation /
 * html-visual-editor / image-compress / image-convert / media-downloader /
 * regex-vis / text-translator）在 app/tools/<name>/page.tsx 各有独立的静态页，
 * 静态段优先于 [tool] 动态段 ⇒ 它们不经过模板，拿不到模板的 JSON-LD 与正文区块。
 * 修法是让这 8 页复用同一套构建器，而不是把同样 80 行 JSON-LD 复制 9 遍。
 *
 * 🔴 2026-12-17（v2）：Free AI API Finder 升级为顶层独立路由 `/api-finder`。
 *   它不再挂在 /tools 下 ⇒ 不能再调用 buildToolJsonLd()（那会把 url 与面包屑写成
 *   /tools/free-ai-api-finder，而该 URL 已被 next.config.js 308 走了）。
 *   为此把「URL + 面包屑由调用方给、其余字段从 toolMeta 派生」的公共部分抽成
 *   buildAppJsonLd()，buildToolJsonLd() 退化为薄封装（对外签名与 4 级面包屑不变）。
 */
import type { ToolMeta } from "./tools";
import { CATEGORY_LIST } from "./tools";
import { buildBreadcrumbJsonLd } from "./breadcrumb-schema";

const SITE = "https://craftisle.com";

export const toolUrl = (toolId: string) => `${SITE}/tools/${toolId}`;

/**
 * 独立顶层路由的工具（不挂在 /tools 下，导航栏单独一项）。
 * 键 = toolMeta id，值 = 站内路径。
 * 用途：app/sitemap.ts 用它 (a) 把 /tools/<id> 从 sitemap 排除，(b) 收独立 URL；
 *      app/(marketing)/api-finder/page.tsx 用它拼 canonical 与 JSON-LD url。
 * ⚠️ next.config.js 的 redirects() 里有一条手写的对应 308（CJS 无法 import 本模块），
 *    改这里要同步改那里。
 */
export const STANDALONE_TOOL_PATHS: Record<string, string> = {
  "free-ai-api-finder": "/api-finder",
};

/**
 * 独立工具的对外绝对 URL。
 * 未登记在 STANDALONE_TOOL_PATHS 时回退到 /tools/<id>（保持旧行为，不抛错）。
 */
export const standaloneToolUrl = (toolId: string): string =>
  `${SITE}${STANDALONE_TOOL_PATHS[toolId] ?? `/tools/${toolId}`}`;

/** 工具所属分类的对外 slug（用于 ToolDetailLayout 的分类面包屑/内链） */
export function getToolCategorySlug(categoryLabel: string): string {
  const entry = CATEGORY_LIST.find((c) => c.label === categoryLabel);
  return entry?.key ?? "utility";
}

/** buildAppJsonLd 的入参：URL 与可见面包屑由调用方给，其余全部从 meta 派生。 */
export interface BuildAppJsonLdOptions {
  /** 本页对外的绝对 URL（同时写入 JSON-LD 的 url 字段）。 */
  url: string;
  /** 该工具/页面在 toolMeta 里的条目。 */
  meta: ToolMeta;
  /** 可见面包屑轨迹（与页面上的 <nav> 严格一致）。 */
  breadcrumb: { name: string; path: string }[];
}

/**
 * JSON-LD 核心构建器：SoftwareApplication + FAQPage + HowTo + BreadcrumbList。
 *
 * URL 与面包屑由调用方给（走 /tools 模板的 4 级、独立路由的 2 级），其余字段
 * （name / description / offers / author / publisher / inLanguage /
 * isAccessibleForFree）全部从 toolMeta 派生，避免各入口各写一份。
 *
 * FAQPage 与 HowTo 只有在该工具确实填了 faq / howToUse 时才挂上 ——
 * 空数组不能挂（会被 Search Console 判为无效结构化数据）。
 */
export function buildAppJsonLd(opts: BuildAppJsonLdOptions): Record<string, unknown> {
  const { url, meta, breadcrumb } = opts;

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": ["SoftwareApplication", "WebApplication"],
    name: meta.title,
    description: meta.desc,
    url,
    applicationCategory: "UtilityApplication",
    operatingSystem: "Any",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    author: {
      "@type": "Organization",
      name: "Craftisle Team",
      url: `${SITE}/about`,
    },
    publisher: {
      "@type": "Organization",
      name: "Craftisle",
      url: SITE,
      logo: {
        "@type": "ImageObject",
        url: `${SITE}/logo.png`,
      },
    },
    inLanguage: "en-US",
    isAccessibleForFree: true,
    // 🔴 2026-11-27：BreadcrumbList 嵌为 breadcrumb 字段，层级与可见面包屑严格一致。
    //    放在这里而非各页面 ⇒ 所有调用方一次覆盖。
    breadcrumb: buildBreadcrumbJsonLd(breadcrumb),
  };

  // 🔴 2026-12-27：移除原先挂在 jsonLd.mainEntity 上的 FAQPage。
  //    SoftwareApplication 没有 mainEntity 这个属性，把一个 FAQPage 实体塞进去
  //    属于非标准用法，Search Console 会判「不适用于此项目的结构化数据」。
  //    而 FAQPage 本来就由 components/tools/ToolDetailLayout.tsx 输出为独立块，
  //    这里那份是重复的 —— 删掉不影响可见内容，也不减少一份有效结构化数据。
  //    （Google 2023-08 起已把 FAQ 富结果限制在政府/医疗类站点，本站拿到富结果的
  //     概率本就接近 0；保留独立 FAQPage 只为让页面结构可被机器理解，不指望它。）

  if (meta.howToUse && meta.howToUse.length > 0) {
    // tutorial 是 SoftwareApplication 的合法属性（Schema.org 定义），
    // 保留嵌套形态：HowTo 独立成块在 Google 侧已无富结果收益，嵌套反而语义更准。
    jsonLd.tutorial = {
      "@type": "HowTo",
      name: `How to Use ${meta.title}`,
      description: meta.desc || `Step-by-step guide for using ${meta.title} free online.`,
      step: meta.howToUse.map((s, i) => ({
        "@type": "HowToStep",
        position: i + 1,
        name: s.heading,
        text: s.text,
      })),
    };
  }

  return jsonLd;
}

/**
 * 走 /tools/<id> 模板（含 [tool] 动态段 + 8 个静态工具页）的完整结构化数据。
 *
 * 对外签名不变；内部改为 buildAppJsonLd 的薄封装，4 级面包屑
 * （Home / Tools / Category / Tool）逐字保留。
 */
export function buildToolJsonLd(toolId: string, meta: ToolMeta): Record<string, unknown> {
  const categorySlug = getToolCategorySlug(meta.category);

  return buildAppJsonLd({
    url: toolUrl(toolId),
    meta,
    breadcrumb: [
      { name: "Home", path: "/" },
      { name: "Tools", path: "/tools" },
      {
        name: meta.category,
        // 2026-12-27：与可见面包屑、侧栏同源。此前这里指 /l/<key>-tools，
        // 那批页已 301 到 /categories/<key>，schema 里不该再写跳转地址。
        path: categorySlug === "other" ? "/tools?category=other" : `/categories/${categorySlug}`,
      },
      { name: meta.title, path: `/tools/${toolId}` },
    ],
  });
}
