import { MetadataRoute } from "next";
import { CATEGORY_MERGED_SLUGS } from "@/lib/seo/landing-pages";
import { toolMeta, CATEGORY_LIST } from "@/lib/tools";
import { listApiCategories } from "@/lib/api-finder-index";
import { getAllCategories, getAllResources, getHandwrittenResourceIds, isHandwrittenResource } from "@/lib/fmhy-data";
import { getAllAlternativeSlugs, getCombinedMap, toSlug, type AlternativeEntry } from "@/lib/alternatives";
import { DOMAINS } from "@/lib/unified-categories";
import { BLOG_CATEGORIES } from "@/config/blog";
import { LANDING_PAGES } from "@/lib/seo/landing-pages";
import { COMPETITOR_MAP } from "@/lib/seo/compare-competitors";
import taskPagesData from "@/data/task-pages.json";
import { allPosts, allGuides } from "contentlayer/generated";
import { CONVERT_PAIRS } from "@/lib/convert/pairs";
import { STANDALONE_TOOL_PATHS } from "@/lib/tool-seo";
import { INPUT_TYPES } from "@/lib/tool-input-types";
import { eligibleIds } from "@/lib/content-seo/eligibility";
import { getPublishedSlugs } from "@/lib/selfhosted-catalog";
import { CONTENT_ROUTES } from "@/lib/content-seo/config";
import { listTranslationLangs } from "@/lib/content-seo/loaders";
import { readFileSync, readdirSync, existsSync } from "fs";
import { join } from "path";

// V-01 (2026-12-21): 静态化 6h。此前 sitemap 是纯动态路由，每次抓取都回源（x-vercel-cache: MISS）。
// 6h 兼顾新页收录速度与 Fast Origin Transfer 成本。
export const revalidate = 21600;

const baseUrl = "https://craftisle.com";
// 注意：不要给没有真实更新时间来源的页面补 `lastModified: now`。
// 此前全站 578 个 URL 一律写构建时刻的 now，等于每次部署全站「同时更新」，
// Google 无法据此识别真实变更，lastmod 信号完全失效。
//
// 🔴 2026-11-04：改为「真实时间源」——data/content-lastmod.json 由
//    scripts/sync-content-lastmod.mjs 从 growth-ledger.json 的动作日期生成
//    （已落地内容改动才写），配合 Post.date / Guide.date 覆盖主战场页面。
//    **没有真实日期就不输出 lastModified**，绝不退化成 now。
//    更新流程：内容改动 → 台账登记 → node scripts/sync-content-lastmod.mjs → commit。
function loadContentLastmod(): Record<string, Date> {
  try {
    const p = join(process.cwd(), "data", "content-lastmod.json");
    if (!existsSync(p)) return {};
    const data = JSON.parse(readFileSync(p, "utf-8")) as { urls?: Record<string, string> };
    const out: Record<string, Date> = {};
    for (const [url, iso] of Object.entries(data.urls ?? {})) {
      const d = new Date(iso);
      if (!Number.isNaN(d.getTime())) out[url] = d;
    }
    return out;
  } catch {
    // 读不到就当作「无真实日期」，决不 fallback 到构建时间
    return {};
  }
}
/** 给一条 sitemap 记录补真实 lastModified；无真实日期则原样返回。 */
function withLastmod<T extends { url: string }>(entry: T, dates: Record<string, Date>): T {
  const d = dates[entry.url];
  return d ? { ...entry, lastModified: d } : entry;
}
// 翻译目标语言（en 是英文原页，不走 /[lang] 段，故不在此列）
const TRANSLATION_LANGS = ['zh-CN', 'zh-TW', 'ja', 'de', 'fr', 'es', 'pt', 'ru', 'ko', 'vi', 'th', 'id', 'tr'];

function loadReviewSlugs(): string[] {
  try {
    const dir = join(process.cwd(), "public", "data", "reviews");
    const files = readdirSync(dir).filter(f => f.endsWith(".json") && !f.startsWith("_"));
    return files.map(f => {
      const r = JSON.parse(readFileSync(join(dir, f), "utf-8"));
      return r.resourceName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    });
  } catch { return []; }
}

export default function sitemap(): MetadataRoute.Sitemap {
  const staticPages = [
    { url: `${baseUrl}/`, priority: 1.0, changeFreq: "daily" as const },
    { url: `${baseUrl}/tools`, priority: 0.8, changeFreq: "weekly" as const },
    { url: `${baseUrl}/categories`, priority: 0.7, changeFreq: "weekly" as const },
    { url: `${baseUrl}/presets`, priority: 0.7, changeFreq: "weekly" as const },
    { url: `${baseUrl}/tools/craftisle-image-tools`, priority: 0.8, changeFreq: "weekly" as const },
    { url: `${baseUrl}/tools/craftisle-dev-tools`, priority: 0.8, changeFreq: "weekly" as const },
    // 2026-12-24：输入类型落地页 —— /tools/input/<type>，10 张静态页。
    // 它们只从 ⌘K 面板、Universal Drop 和 /tools 底部的输入类型区入链，
    // 不进 sitemap 就会重演 /l/* 的孤儿问题。
    ...INPUT_TYPES.map((type) => ({
      url: `${baseUrl}/tools/input/${type.toLowerCase()}`,
      priority: 0.6,
      changeFreq: "weekly" as const,
    })),
    // 注：/tools/ai-image-editor、/tools/image-upscale、/tools/ocr-text 曾因
    // 「有静态路由但不在 toolMeta」而在此处手工补收（见 2026-09 提交）。
    // 2026-09-22 三者已补进 toolMeta 并删掉各自的静态 page.tsx（它们此前是
    // 逐字节相同的错页），改由 app/tools/[tool] 动态段统一渲染 ⇒ 由下方
    // toolPages（Object.keys(toolMeta)）自动覆盖。若在此处保留就会**双份收录**，
    // 实测 sitemap.xml 里这 3 条 URL 各出现 2 次。故删除。
    { url: `${baseUrl}/about/craftisle-vs-craft-island`, priority: 0.7, changeFreq: "monthly" as const },
    { url: `${baseUrl}/directory`, priority: 0.7, changeFreq: "weekly" as const },
    // 2027-01-02: Curated Tools 落地页（原 /directory/new 301 到这里）与投稿页此前都不在 sitemap。
    { url: `${baseUrl}/directory/curated`, priority: 0.75, changeFreq: "weekly" as const },
    { url: `${baseUrl}/directory/submit`, priority: 0.6, changeFreq: "monthly" as const },
    // 2026-12-28: self-hosted 目录（1 个索引 + 21 个厚分类页）。
    // 只收「资源 ≥16 且有手写导语」的分类；更低门槛的子分类继续留在 /directory 总索引里，
    // 不提交进 sitemap —— 薄页进 sitemap 只会制造「已抓取-尚未编入索引」。
    { url: `${baseUrl}/directory/self-hosted`, priority: 0.7, changeFreq: "weekly" as const },
    ...getPublishedSlugs().map((slug) => ({
      url: `${baseUrl}/directory/self-hosted/${slug}`,
      priority: 0.65,
      changeFreq: "weekly" as const,
    })),
    // 🔴 2026-12-22：/directory/best/* 此前完全不在 sitemap —— `audit:sitemap-coverage`
    // 长期挂 1 条红灯：4 个页面合计 165 次真实曝光（46/46/41/32 imp）却只能靠外链被动被发现。
    // 只收这 4 个「已有真实曝光」的基址，不做全量收：
    // `/directory/best/[slug]` 的 generateStaticParams 对每个分类会生成 6 个 slug 变体
    // （cat.name / cat.id / "{Name} Tools" 及各自 -2026 后缀），它们 308 到同一基址，
    // 无脑全收会把数百条 308 变体灌进 sitemap（正是 GSC「网页会自动重定向」的来源）。
    { url: `${baseUrl}/directory/best/finance`, priority: 0.6, changeFreq: "weekly" as const },
    { url: `${baseUrl}/directory/best/data-visualization-on-maps`, priority: 0.6, changeFreq: "weekly" as const },
    { url: `${baseUrl}/directory/best/design-creativity`, priority: 0.6, changeFreq: "weekly" as const },
    { url: `${baseUrl}/directory/best/apis-data-and-ml`, priority: 0.6, changeFreq: "weekly" as const },
    // 2026-12-21 GSC 修复：以下两页不进 sitemap。
    //  - /directory/search 是站内搜索结果页，属薄/无限组合页，提交 sitemap 只会
    //    制造「已抓取-尚未编入索引」噪音。
    //  - /directory/favorites 自身输出 meta robots="noindex,nofollow"，同时在
    //    sitemap 里等于给 Google 互相矛盾的信号（GSC 的「被 noindex 标记排除」）。
    // 实测审计：这两页是 sitemap 1560 条里唯一的 noindex 与纯搜索页。
    // ★ 孤儿簇枢纽（2026-11-05 索引覆盖修复）：/l 落地页簇、/c 对转簇的统一入口，
    // 此前无首页级内链 ⇒ Google 仅能靠 sitemap 被动发现、权重近零。现补 hub + 页脚链路。
    { url: `${baseUrl}/l`, priority: 0.7, changeFreq: "weekly" as const },
    { url: `${baseUrl}/c`, priority: 0.7, changeFreq: "weekly" as const },
    { url: `${baseUrl}/blog`, priority: 0.7, changeFreq: "weekly" as const },
    { url: `${baseUrl}/guides`, priority: 0.7, changeFreq: "monthly" as const },
    { url: `${baseUrl}/privacy`, priority: 0.4, changeFreq: "monthly" as const },
    { url: `${baseUrl}/terms`, priority: 0.4, changeFreq: "monthly" as const },
    { url: `${baseUrl}/cookie-policy`, priority: 0.4, changeFreq: "monthly" as const },
    { url: `${baseUrl}/disclaimer`, priority: 0.4, changeFreq: "monthly" as const },
    { url: `${baseUrl}/about`, priority: 0.5, changeFreq: "monthly" as const },
    { url: `${baseUrl}/contact`, priority: 0.5, changeFreq: "monthly" as const },
  ].map((r) => ({
    url: r.url,
    changeFrequency: r.changeFreq,
    priority: r.priority,
  }));

  // 资源分类页面
  const resourceCategories = getAllCategories();
  const categoryPages = resourceCategories.map((cat) => ({
    url: `${baseUrl}/directory/${cat.id}`,
    changeFrequency: "weekly" as const,
    priority: 0.6,
  }));

  // 资源详情页：仅收录「人工手写的原创资源」（避免收录任何薄内容/模板页）
  // 🔴 2026-12-16（工单 T1.1）：以手写清单为主键，数据源只做校验。
  //    旧写法 getAllResources().filter(handwrittenIds.has) 是「从数据源里挑手写」——
  //    只要某条手写在 4 个源 JSON 中缺失，它就从 sitemap 静默消失（曾有 31 篇因此
  //    零曝光）。新写法清单驱动，缺数据源的条目仍会输出 URL，由 audit:handwritten
  //    在构建门禁里报错（页面会 404 的事实不会被 sitemap 隐藏）。
  const handwrittenIds = getHandwrittenResourceIds();
  const sourceIds = new Set(getAllResources().map((r) => r.id)); // 仅用于校验
  const resourceDetailPages = [...handwrittenIds]
    .filter((id) => sourceIds.has(id))
    .map((id) => ({
      url: `${baseUrl}/directory/resource/${id}`,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    }));

  // 替代品页面
  // 用 getAllAlternativeSlugs()（含 lib/alternatives.ts 里 39 个 batch JSON 的条目），
  // 此前只遍历手写 ALTERNATIVES_MAP，导致 ~125 个已渲染页面从未进入 sitemap。
  // 同时它的 toSlug() 与路由 getAlternativeBySlug() 的匹配规则一致，
  // 旧的 tool.toLowerCase().replace(/\s+/g,"-") 对含特殊字符的名称会算出不一致的 slug。
  const alternativePages: MetadataRoute.Sitemap = getAllAlternativeSlugs().map((slug) => ({
    url: `${baseUrl}/directory/alternatives/${encodeURIComponent(slug)}`,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));
  // 2026-12-27：alternatives 枢纽页（148 个付费工具的 A–Z 索引）。
  // compare 收敛后这一簇的父节点，此前没有入口页，只能靠 sitemap 发现。
  alternativePages.push({
    url: `${baseUrl}/directory/alternatives`,
    changeFrequency: "weekly" as const,
    priority: 0.75,
  });

  // 🔴 2026-12-27: 对比组合页（/directory/compare/[a]/[b]）移出 sitemap。
  //
  // 12-16 时把它们加进来，是因为「页面存在、有内容，但搜索引擎发现不了」。
  // 但后续实测推翻了那个判断：
  //   - 同一付费工具下的多个组合页共享 60~80% 文字（组内 3-gram Jaccard
  //     final-cut-pro 0.643 / framer 0.783），共享的是 Why-Switching、
  //     Pain-Points、Side-by-Side 这几段只跟付费工具有关的内容；
  //   - 718 个组合页占 sitemap 39.7%，只有 71 个曾有过曝光（3136 次）、点击 0；
  //   - 这正是 Google 规模化内容政策点名的「拼贴内容」形态。
  //
  // 现在这些 URL 全部 308 到 /directory/alternatives/{paidTool}（见 public/_redirects），
  // 由那一页用一张表横向对比该付费工具的全部替代品。sitemap 只留 alternatives，
  // 不再收录会跳转的 URL —— sitemap 里出现 3xx 本身就是质量信号问题。
  const comparePages: MetadataRoute.Sitemap = [];
  console.log(`[sitemap] compare pages: 0（已收敛到 alternatives）`);

  // ★ 新增：MDX 博客文章
  const mdxBlogPages = allPosts.map((post) => ({
    url: `${baseUrl}/blog/${post.slugAsParams}`,
    ...(post.date ? { lastModified: new Date(post.date) } : {}),
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  // ★ 新增：博客分类页
  const blogCategoryPages = BLOG_CATEGORIES.map((cat) => ({
    url: `${baseUrl}/blog/category/${cat.slug}`,
    changeFrequency: "weekly" as const,
    priority: 0.6,
  }));

  // ★ 新增：Guides 页面
  const guidePages = allGuides.map((guide) => ({
    url: `${baseUrl}/guides/${guide.slugAsParams}`,
    ...(guide.date ? { lastModified: new Date(guide.date) } : {}),
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  // ★ 新增：评测博文页面
  const reviewSlugs = loadReviewSlugs();
  const reviewPages = reviewSlugs.map((slug) => ({
    url: `${baseUrl}/blog/review/${slug}`,
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  // ★ 新增：工具教程博文页面
  const toolBlogSlugs = (() => {
    try {
      const manifestPath = join(process.cwd(), "public", "data", "tool-blogs", "_manifest.json");
      const manifest = JSON.parse(readFileSync(manifestPath, "utf-8"));
      return (Array.isArray(manifest) ? manifest : []).map((b: any) => b.slug);
    } catch { return []; }
  })();
  const toolBlogPages = toolBlogSlugs.map((slug: string) => ({
    url: `${baseUrl}/blog/tools/${slug}`,
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  // ★ 工具使用教程页（/blog/how-to/<tool>）—— 覆盖 toolMeta 全量 600 个工具，
  //   与 generateStaticParams 同源，一一对应不会出现 404。实测中位 2954 字符、
  //   最薄 1927 字符，全部为实内容（step-by-step + 用例 + FAQ），非模板空壳。
  //   此前整簇未进 sitemap，等于 600 个长尾页对搜索引擎不可见。
  // 2027-01-02：media-downloader 已改 noindex（AdSense 版权风险 + 0 曝光），不进 sitemap。
  const NOINDEX_TOOL_IDS = new Set(["media-downloader"]);
  const howToPages: MetadataRoute.Sitemap = Object.keys(toolMeta)
    .filter((tool) => !NOINDEX_TOOL_IDS.has(tool))
    .map((tool) => ({
    url: `${baseUrl}/blog/how-to/${tool}`,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  // ★ 工具分类页（/categories/<key>）—— 13 个类目页此前完全不在 sitemap 里，
  //   而它们是「按用途浏览」的唯一落点（/tools 是巨型索引）。0 工具的类目不收录，
  //   与 generateStaticParams 的过滤口径一致。
  const toolCategoryPages: MetadataRoute.Sitemap = CATEGORY_LIST.filter(({ label }) =>
    Object.values(toolMeta).some((m) => m.category === label),
  ).map(({ key }) => ({
    url: `${baseUrl}/categories/${key}`,
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  // ★ SEO 落地页（/l/<slug>）—— 站内只有 /tools 底部一列入口，此前同样不在 sitemap。
  // 与 /categories/<key> 同义的 11 个落地页已 301 到分类页，不能再进 sitemap
  // （否则等于让 Google 反复抓 301 浪费预算）。
  const seoLandingPages: MetadataRoute.Sitemap = Object.keys(LANDING_PAGES)
    .filter((slug) => !CATEGORY_MERGED_SLUGS.includes(slug))
    .map((slug) => ({
    url: `${baseUrl}/l/${slug}`,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  // 2027-01-01（v2 P2-3）：任务词页 /use/<slug>（50 个）与竞品对比页 /compare/<slug>（20 个）
  const taskPages: MetadataRoute.Sitemap = (taskPagesData.tasks || []).map((t) => ({
    url: `${baseUrl}/use/${t.slug}`,
    changeFrequency: "monthly" as const,
    priority: 0.65,
  }));
  const competitorComparePages: MetadataRoute.Sitemap = Object.keys(COMPETITOR_MAP).map((slug) => ({
    url: `${baseUrl}/compare/${slug}`,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  const otherPages = [
    { url: `${baseUrl}/compare`, priority: 0.6, changeFreq: "monthly" as const },
    { url: `${baseUrl}/use`, priority: 0.6, changeFreq: "monthly" as const },
  ].map((r) => ({
    url: r.url,
    changeFrequency: r.changeFreq,
    priority: r.priority,
  }));

  // ★ 格式对转程序化页簇（/c/<from>-to-<to>）
  // 目标词是「png to jpg」这类 4 词长尾 —— 首页被工具站占据时，
  // 这类低竞争长尾是唯一可打的入口，故收录。
  const convertPairPages = CONVERT_PAIRS.map((p) => ({
    url: `${baseUrl}/c/${p.slug}`,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  // ★ 2026-12-17：独立顶层路由的工具（见 lib/tool-seo.ts STANDALONE_TOOL_PATHS）。
  //   它们的 /tools/<id> 在 next.config.js 里被 308 到独立路由 ⇒ **不能**进 sitemap：
  //   GSC 会把「sitemap 里的 308 源 URL」判成 Page with redirect，纯浪费抓取预算。
  const standaloneIds = new Set(Object.keys(STANDALONE_TOOL_PATHS));
  const standaloneToolPages = Object.entries(STANDALONE_TOOL_PATHS).map(([, path]) => ({
    url: `${baseUrl}${path}`,
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  // 🔴 2026-12-27：工具页权重从 0.6/monthly 提到 0.8/weekly。
  //
  // 定位调整后（方案 A：以原创工具站为主身份），/tools 才是主站的核心资产：
  // 600 个工具页全部带 howToUse / faq / useCases / relatedTools，是本站唯一
  // 「原创、可回访、不依赖上游数据」的内容；而 directory 降级为补充资源库。
  // 此前给工具页 0.6、给 compare 组合页 0.5，等于把最强的资产和最强的负资产
  // 摆在同一个权重档位上，与产品定位正好相反。
  const toolPages = Object.keys(toolMeta)
    .filter((id) => !standaloneIds.has(id) && !NOINDEX_TOOL_IDS.has(id))
    .map((id) => ({
      url: `${baseUrl}/tools/${id}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }));

  // 2026-12-29：原先这里有一个恒为空的 landingPages 数组，注释说「/l/* 的 canonical
  // 外指 pdfcraft，所以不进 sitemap」——但 /l/* 其实一直由上面的 seoLandingPages
  // 收录，两处注释与代码互相矛盾（等于不停把「备用网页」提交给 Google）。
  // canonical 已改为自指（见 app/(workbench)/l/[slug]/page.tsx），矛盾自然消失，
  // 空数组一并删除，避免后人再被误导。

  // ★ 多语种资源详情页（**只收录磁盘上真实存在翻译文件的语言**）
  //
  // 🔴 DEBT-19 修复。此前这段对每个手写资源无条件生成 14 种语言 URL（54 × 14 = 756 条，其中
  // en 与 resourceDetailPages 重复），但 public/data/generated-content/ 下只有平铺的 `<id>.json`，
  // **没有任何 <lang>/ 子目录**（已核实：54 个文件、0 个子目录）。而路由
  //   app/(marketing)/directory/resource/[id]/[lang]/page.tsx:87
  // 读的是 `generated-content/${lang}/${resourceId}.json` ⇒ 恒 notFound()。
  // 于是 sitemap 里 702 条 URL 必然 404（实测 /directory/resource/artificial-intelligence-00002/ja = 404），
  // 反复向 Google 提交 404 是典型的 crawl budget 浪费 + 信任度损耗。
  //
  // 改为「按实际存在的 <lang>/<id>.json 枚举」：
  //   - 翻译未落地 ⇒ 产出 0 条，自动归零；
  //   - 跑完 scripts/ai-translate-content.mjs 后 ⇒ 无需改代码即自动收录真实存在的译文。
  // english（en）不在此列：它已由上面的 resourceDetailPages 收录，重复收录会造成双份 URL。
  const contentDir = join(process.cwd(), "public", "data", "generated-content");
  const multiLangPages = existsSync(contentDir)
    ? readdirSync(contentDir, { withFileTypes: true })
        .filter((e) => e.isDirectory() && TRANSLATION_LANGS.includes(e.name))
        .flatMap((langDir) => {
          const lang = langDir.name;
          // 只收录「该语言下确实有翻译文件」且「是手写原创资源」的条目
          return readdirSync(join(contentDir, lang))
            .filter((f) => f.endsWith(".json"))
            .filter((f) => isHandwrittenResource(f.replace(".json", "")))
            .map((f) => {
              const resourceId = f.replace(".json", "");
              return {
                url: `${baseUrl}/directory/resource/${resourceId}/${lang}`,
                changeFrequency: "monthly" as const,
                priority: 0.4,
                alternates: {
                  canonical: `${baseUrl}/directory/resource/${resourceId}/${lang}`,
                  languages: {
                    en: `${baseUrl}/directory/resource/${resourceId}`,
                    [lang]: `${baseUrl}/directory/resource/${resourceId}/${lang}`,
                  },
                },
              };
            });
        })
    : [];

  // ★ 2026-12-18：provider 深度页只收双门槛 id（数据层 41 家中当前 3 家有人工稿）。
  //   与 generateStaticParams 共用 eligibleIds()，保证「索引集合 = 路由集合」。
  //   刻意不输出 lastModified：provider.verified 是数据快照日期，不是页面内容更新时间，
  //   且未登记到 content-lastmod.json；无真实日期就不输出，绝不用 now。
  const providerHubPage = {
    url: `${baseUrl}${CONTENT_ROUTES.providerHub}`,
    changeFrequency: "weekly" as const,
    priority: 0.6,
  };
  const providerDetailPages = eligibleIds().map((id) => ({
    url: `${baseUrl}${CONTENT_ROUTES.provider(id)}`,
    changeFrequency: "monthly" as const,
    priority: 0.5,
  }));

  // ★ 2026-12-27：Public APIs 的 51 个分类表格页（/api-finder/category/<slug>）。
  //   此前 1,544 条 API 只靠 6 条 URL 承载 —— 数据全在 JSON 里，搜索引擎看不到。
  //   但不为单条 API 建详情页：这批 description 中位长度 42 个字符，单条撑不起
  //   一页，硬拆就是刚砍掉的那 1,416 个资源页（上游一句话 + 模板 = 规模化薄内容）。
  //   改为每个分类一页、一页一张对比表（认证方式 / HTTPS / CORS），
  //   一个页面同时服务多条 API 的检索需求，且表格是上游 README 没有的形态。
  // B7（2027-01-03）：只收 G1 分类（provider ≥5 且描述合计 ≥120 词，见 lib/api-finder-index.ts）。
  // G2 薄页标 noindex 且不进 sitemap，避免把抓取预算浪费在几十个词的空壳页上。
  const apiCategoryPages: MetadataRoute.Sitemap = listApiCategories()
    .filter((c) => c.indexable)
    .map((c) => ({
      url: `${baseUrl}/api-finder/category/${c.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.65,
    }));

  // ★ 2026-12-18（T5）：多语言试点页，只枚举磁盘上真实存在的人工审校文件。
  //   self-canonical + en/zh-CN alternates；无真实 lastmod 源，故不输出 lastModified。
  const translatedFinderPages = listTranslationLangs().map((lang) => {
    const selfUrl = `${baseUrl}${CONTENT_ROUTES.translated(lang)}`;
    return {
      url: selfUrl,
      changeFrequency: "monthly" as const,
      priority: 0.5,
      alternates: {
        canonical: selfUrl,
        languages: {
          en: `${baseUrl}${CONTENT_ROUTES.finder}`,
          [lang]: selfUrl,
        },
      },
    };
  });

  const dates = loadContentLastmod();
  // 🔴 2026-12-16（工单 T1.2）：出口 URL 去重。2026-09 出过「同 URL 进 sitemap 两次」，
  //    这里用 Map 保序去重，重复时保留首条（多条来源可能是首页/分类页重复声明）。
  const allEntries = [
    ...staticPages,
    ...categoryPages,
    ...resourceDetailPages,
    ...multiLangPages,
    ...alternativePages,
    ...comparePages,
    ...taskPages,
    ...competitorComparePages,
    ...mdxBlogPages,
    ...blogCategoryPages,
    ...guidePages,
    ...reviewPages,
    ...toolBlogPages,
    ...howToPages,
    ...toolCategoryPages,
    ...seoLandingPages,
    providerHubPage,
    ...providerDetailPages,
    ...apiCategoryPages,
    ...translatedFinderPages,
    ...otherPages,
    ...toolPages,
    ...standaloneToolPages,
    ...convertPairPages,
  ];
  const seen = new Set<string>();
  const deduped = allEntries.filter((entry) => {
    if (seen.has(entry.url)) return false;
    seen.add(entry.url);
    return true;
  });
  if (deduped.length !== allEntries.length) {
    console.warn(`[sitemap] deduped ${allEntries.length - deduped.length} duplicate URLs`);
  }
  // 统一在出口补 lastModified：有真实日期（台账动作 / Post.date / Guide.date）才带，
  // 其余保持不带。这样不会漏掉任何页簇，也不会出现「全站同一时间戳」。
  return deduped.map((entry) => withLastmod(entry, dates)) as MetadataRoute.Sitemap;
}
