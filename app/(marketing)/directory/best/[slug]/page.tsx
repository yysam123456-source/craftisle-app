export const revalidate = 86400;
export const dynamicParams = false;

/**
 * /directory/best/[slug]
 * "Best X Tools 2026" - 程序化 SEO 页面
 *
 * 支持三类 slug：
 * 1. fmhy-index.json 中的分类（AI Tools, Education 等）
 * 2. alternatives 数据中的分类（Design, Productivity 等）
 * 3. home-blocks.json 中的 block ID（weekly-hottest, rising-stars 等）
 */
import { clipTitleSubject } from "@/lib/seo/title";
import { notFound, permanentRedirect } from "next/navigation";
import { getAllResources, getAllCategories, hasContentPage, type Resource, type Category } from "@/lib/fmhy-data";
import { getEnhancedDescription } from "@/lib/tool-descriptions";
import { getCombinedMap, type AlternativeEntry } from "@/lib/alternatives";
import {
  buildEditorial,
  buildDirectoryJsonLd,
  type Editorial,
  type EditorialResource,
} from "@/lib/directory-editorial";
import type { Metadata } from "next";
import { constructMetadata } from "@/lib/utils";
import {
  GlassCard
} from "@/components/ui/glass-card";
import { Badge } from "@/components/ui/badge";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { readFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

interface BestPageProps {
  params: Promise<{ slug: string }>;
}

// ── 分类展示名映射（更友好的名称）────────────────────────────
const CATEGORY_DISPLAY_NAMES: Record<string, string> = {
  "AI": "AI & ML",
  "Video": "Video & Multimedia",
  "Design": "Design & Creativity",
  "Productivity": "Productivity & Office",
  "Communication": "Communication & Chat",
  "Development": "Development & DevOps",
  "Marketing": "Marketing & SEO",
  "Music": "Music & Audio",
  "Security": "Security & Privacy",
  "Business": "Business & CRM",
  "Cloud Storage": "Cloud Storage",
  "Data Analysis": "Data Analysis",
  "DevOps": "DevOps & Cloud",
  "E-Commerce": "E-Commerce",
  "Customer Support": "Customer Support",
  "CRM": "CRM & Sales",
};

// ── 展示名 → 原始分类名 映射表 ──────────────────────────
const DISPLAY_TO_ORIGINAL: Record<string, string> = {};

// ── slug 工具函数 ─────────────────────────
function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// ── 获取 alternatives 数据中的"虚拟分类" ──────────────────────────
function getAlternativesCategories(): Category[] {
  const map = getCombinedMap();
  const seen = new Set<string>();
  const cats: Category[] = [];
  for (const entry of Object.values(map) as AlternativeEntry[]) {
    const catName = entry.category || "Other";
    if (!seen.has(catName)) {
      seen.add(catName);
      const displayName = CATEGORY_DISPLAY_NAMES[catName] || catName;
      DISPLAY_TO_ORIGINAL[displayName] = catName;
      cats.push({
        id: toSlug(displayName),
        name: displayName,
      } as Category);
    }
  }
  return cats;
}

// ── 构建 slug → Category 映射 ─────────────────────────
function buildSlugMaps() {
  const categories = getAllCategories();
  const slugToCat: Record<string, Category> = {};
  const slugToCat2026: Record<string, Category> = {};

  for (const cat of categories) {
    const s1 = toSlug(cat.name);
    slugToCat[s1] = cat;
    slugToCat2026[`${s1}-2026`] = cat;

    const s2 = toSlug(cat.id);
    slugToCat[s2] = cat;
    slugToCat2026[`${s2}-2026`] = cat;
  }

  // 也加入 alternatives 分类（含 "{Name} Tools" 风格 slug）
  const altCats = getAlternativesCategories();
  for (const cat of altCats) {
    const s = toSlug(cat.name);
    if (!slugToCat[s]) slugToCat[s] = cat;
    if (!slugToCat2026[`${s}-2026`]) slugToCat2026[`${s}-2026`] = cat;

    // 同时映射 "{Name} Tools" 风格（用户自然访问方式）
    const sTools = toSlug(cat.name + " Tools");
    if (!slugToCat[sTools]) slugToCat[sTools] = cat;
    if (!slugToCat2026[`${sTools}-2026`]) slugToCat2026[`${sTools}-2026`] = cat;

    // 同时映射原始分类名短 slug（如 "Productivity" → "productivity"）
    const originalName = DISPLAY_TO_ORIGINAL[cat.name];
    if (originalName && originalName !== cat.name) {
      const sRaw = toSlug(originalName);
      if (!slugToCat[sRaw]) slugToCat[sRaw] = cat;
      if (!slugToCat2026[`${sRaw}-2026`]) slugToCat2026[`${sRaw}-2026`] = cat;
    }
  }

  return { slugToCat, slugToCat2026 };
}

// ── 读取 home-blocks.json（Server-side）─────────────────────────
function getHomeBlocks(): any[] {
  try {
    // ESM __dirname：app/(marketing)/directory/best/[slug]/page.tsx → 向上 5 层到项目根
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = dirname(__filename);
    const PROJECT_ROOT = join(__dirname, "..", "..", "..", "..", "..");
    const filePath = join(PROJECT_ROOT, "public", "data", "home-blocks.json");
    if (!existsSync(filePath)) return [];
    const raw = readFileSync(filePath, "utf-8");
    const data = JSON.parse(raw);
    return data.blocks || [];
  } catch {
    return [];
  }
}

// ── 根据 slug 查找分类（大小写不敏感） ─────────────────────────
function findCategory(slug: string): Category | null {
  const { slugToCat, slugToCat2026 } = buildSlugMaps();
  const lowerSlug = slug.toLowerCase();
  return slugToCat[lowerSlug] || slugToCat2026[lowerSlug] || slugToCat[slug] || slugToCat2026[slug] || null;
}

// ── 根据 slug 查找 home-blocks.json 中的 block ─────────────────────────
function findBlock(slug: string): any | null {
  const blocks = getHomeBlocks();
  return blocks.find((b: any) => b.id === slug) || null;
}

/**
 * 🔴 单一 canonical slug（2026-10-10 加）。
 *
 * 背景：generateStaticParams 对每个分类最多生成 6 个 slug变体
 * （cat.name / cat.name-2026 / cat.id / cat.id-2026 / "{Name} Tools" / 其-2026），
 * 它们全部解析到同一个分类、渲染同一份内容，而**每页都 self-canonical** ⇒
 * 同一批列表页互相分流，且除 1–2 个变体外没有入站内链。
 *
 * 处置：所有变体 308 到本函数返回的基址（= generateStaticParams 第一个 push 的
 * `toSlug(cat.name)`，或 block.id），canonical 也指向它。变体本身继续存在，
 * 保证任何历史外链都不会 404。
 */
function canonicalSlug(slug: string): string {
  const block = findBlock(slug.replace(/-2026$/, ""));
  if (block) return block.id;

  const category = findCategory(slug);
  if (category) return toSlug(category.name);

  // 解析不到就只做最小归一：去掉年份后缀
  return slug.replace(/-2026$/, "");
}

// ── 获取 block 对应的资源详情 ─────────────────────────
function getBlockResources(blockId: string): Resource[] {
  const blocks = getHomeBlocks();
  const block = blocks.find((b: any) => b.id === blockId);
  if (!block || !block.resources) return [];

  // 从 block 中的资源摘要，去 fmhy 数据里找完整信息
  const all = getAllResources();
  const result: Resource[] = [];
  for (const summary of block.resources) {
    const full = all.find((r: Resource) => r.id === summary.id);
    if (full) {
      // 合并摘要信息（保留 githubStars 等）
      result.push({
        ...full,
        githubStars: summary.githubStars || full.githubStars || 0,
      });
    } else {
      // 找不到完整信息，用摘要凑合
      result.push({
        id: summary.id,
        name: summary.name,
        description: summary.description || "",
        url: summary.url || "",
        category: summary.category || "",
        categoryName: summary.categoryName || "",
        githubStars: summary.githubStars || 0,
        isFree: summary.isFree !== false,
        isOpenSource: summary.isOpenSource || false,
      } as Resource);
    }
  }
  return result;
}

// ── 获取分类下的资源（fmhy 数据）──────────────────────────
function getResourcesByCategory(categoryId: string): Resource[] {
  const all = getAllResources();
  return all
    .filter((r) => r.category === categoryId || r.categoryName === categoryId)
    .slice(0, 12);
}

// ── 获取分类下的替代品条目（alternatives 数据）──────────────────────────
function getAlternativesByCategory(categoryName: string): AlternativeEntry[] {
  const originalName = DISPLAY_TO_ORIGINAL[categoryName] || categoryName;
  const map = getCombinedMap();
  return Object.values(map).filter(
    (e) => (e.category || "Other") === originalName
  ) as AlternativeEntry[];
}

// ── 判断是否是 alternatives 虚拟分类 ─────────────────────────
function isAlternativesCategory(categoryName: string): boolean {
  const fmhyCats = getAllCategories();
  return !fmhyCats.some(
    (c) => c.name === categoryName || c.id === toSlug(categoryName)
  );
}

// ── 静态生成参数 ─────────────────────────
// 🔴 2026-12-27：只生成 canonical 基址，变体交给 public/_redirects 做 308。
//
// 此前每个分类都铺 4~6 个 slug 变体（{base} / {base}-2026 / {base}-tools /
// {base}-tools-2026），全部 permanentRedirect 到同一个基址。实测 out/directory/best
// 下有 750 个 slug，其中 444 个是纯跳转壳 —— 每个都要走一遍完整的页面渲染，
// 产出 2 个文件（HTML + RSC payload），合计 888 个产物文件，占全站文件的 9.6%。
//
// 而 Cloudflare Pages 免费档单次构建硬超时 20 分钟，842af876 那次实测已跑满 20 分钟。
// 这 888 个文件既不进 sitemap 也没有入站内链，纯粹在吃构建与上传预算。
//
// 现在：只为「所有变体最终指向的那个基址」生成真实页面；444 个变体由
// scripts/build-static.mjs 在构建后写入 out/_redirects（308），URL 一个不丢。
export async function generateStaticParams() {
  const variants: string[] = [];

  for (const cat of getAllCategories()) {
    variants.push(toSlug(cat.name));
    variants.push(`${toSlug(cat.name)}-2026`);
    variants.push(toSlug(cat.id));
    variants.push(`${toSlug(cat.id)}-2026`);
  }

  for (const cat of getAlternativesCategories()) {
    const nameSlug = toSlug(cat.name);
    const toolsSlug = toSlug(cat.name + " Tools");
    variants.push(nameSlug);
    variants.push(`${nameSlug}-2026`);
    variants.push(toolsSlug);
    variants.push(`${toolsSlug}-2026`);
  }

  for (const block of getHomeBlocks()) {
    variants.push(block.id);
    variants.push(`${block.id}-2026`);
  }

  // 把所有变体折叠成它们真正的落点，只对落点生成页面
  const targets = new Set(variants.map((v) => canonicalSlug(v)));

  // 🔴 把「变体 → 落点」的精确映射导出给 build-static.mjs，由它在构建后
  // 写进 out/_redirects 做 308。不靠猜后缀（{base}-2026 / -tools 这类推演
  // 会漏掉 id 与 name 不同 slug 的边角情况），保证 563 个历史 URL 一个不丢。
  if (process.env.EXPORT_STATIC === "1") {
    try {
      const map: Record<string, string> = {};
      for (const v of variants) {
        const t = canonicalSlug(v);
        if (t !== v) map[v] = t;
      }
      const { writeFileSync } = await import("fs");
      writeFileSync(join(process.cwd(), ".best-variants.json"), JSON.stringify(map));
    } catch {
      // 写不出来不影响构建主流程，build-static 会退回后缀推演
    }
  }

  return [...targets].map((slug) => ({ slug }));
}

// ── Metadata ─────────────────────────
export async function generateMetadata(props: BestPageProps): Promise<Metadata> {
  const { slug: rawSlug } = await props.params;
  const slug = canonicalSlug(rawSlug);
  const base = `https://craftisle.com/directory/best/${slug}`;

  // 先检查是不是 block ID
  const block = findBlock(slug);
  if (block) {
    const title = clipTitleSubject(`${block.title}`);
    // 描述也走同一套编辑层生成，保证与正文口径一致、且每页不同
    const blockResources = getBlockResources(block.id);
    const editorial = buildEditorial({
      slug,
      displayName: block.title,
      resources: blockResources as EditorialResource[],
    });
    return constructMetadata({
      title,
      description: editorial.metaDescription,
      canonical: base,
    });
  }

  const category = findCategory(slug);
  if (!category) return {};

  const displayName = displayNameOf(category.name);
  const isAltCat = isAlternativesCategory(category.name);
  const resources = isAltCat ? [] : getResourcesByCategory(category.id);
  const altEntries = isAltCat ? getAlternativesByCategory(category.name) : [];
  const editorial = buildEditorial({
    slug,
    displayName,
    resources: resources as EditorialResource[],
    altEntries: altEntries.map((e) => ({
      paidTool: e.paidTool,
      tagline: e.tagline,
      alternatives: e.alternatives as any,
    })),
  });

  const title = clipTitleSubject(`Best ${displayName} Tools — Free & Open Source`);

  return constructMetadata({
    title,
    description: editorial.metaDescription,
    canonical: base,
  });
}

// ── 页面组件 ─────────────────────────

/**
 * 展示名归一。
 *
 * 分类名自己就带 "Tools" 时（如 "AI Tools"、"Productivity Tools"），
 * 再拼 `Best ${name} Tools` 会得到 "Best AI Tools Tools" —— 线上确实出现过。
 * 这里统一收口：名称已含 Tools 就不再追加。
 */
function displayNameOf(name: string): string {
  return name.replace(/\s+Tools?$/i, "");
}

/** 编辑层正文：插在工具列表之后、FAQ 之前 */
function EditorialSections({ editorial }: { editorial: Editorial }) {
  return (
    <article className="max-w-none mt-12 mb-10">
      {editorial.blocks.map((block) => (
        <section key={block.heading} className="mb-8">
          <h2 className="text-xl font-semibold mb-3">{block.heading}</h2>
          {block.paragraphs.map((p, i) => (
            <p key={i} className="text-sm md:text-base text-gray-600 leading-relaxed mb-3">
              {p}
            </p>
          ))}
        </section>
      ))}
    </article>
  );
}

/** FAQ：内容由 buildEditorial 按分类族生成，不再是两句万能问答 */
function FaqSection({ editorial }: { editorial: Editorial }) {
  return (
    <GlassCard className="p-6">
      <h2 className="text-lg font-semibold mb-4">FAQ</h2>
      <div className="space-y-4">
        {editorial.faqs.map((f) => (
          <div key={f.q}>
            <h3 className="font-medium text-sm">{f.q}</h3>
            <p className="text-sm text-gray-600 mt-1 leading-relaxed">{f.a}</p>
          </div>
        ))}
      </div>
    </GlassCard>
  );
}

/** 结构化数据：ItemList + BreadcrumbList + FAQPage */
function DirectoryJsonLd({ data }: { data: ReturnType<typeof buildDirectoryJsonLd> }) {
  return (
    <>
      {[data.itemList, data.breadcrumb, data.faqPage].map((obj, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(obj) }}
        />
      ))}
    </>
  );
}

export default async function BestToolsPage(props: BestPageProps) {
  const { slug: rawSlug } = await props.params;

  // 🔴 所有非基址变体统一 308 到基址，避免同一内容多 URL 互相分流
  const slug = canonicalSlug(rawSlug);
  if (slug !== rawSlug) {
    // 🔴 必须用 permanentRedirect（308）而不是 redirect（307）：
    // 307 是「暂时」，搜索引擎会继续把权重和索引留在原变体 URL 上，收敛就白做了。
    permanentRedirect(`/directory/best/${slug}`);
  }

  // ✅ 先检查是不是 home-blocks.json 中的 block ID
  const block = findBlock(slug);
  if (block) {
    return <BlockBestPage block={block} slug={slug} />;
  }

  // 否则按原来的分类逻辑
  const category = findCategory(slug);
  if (!category) notFound();

  const is2026 = slug.endsWith("-2026");
  const displayName = displayNameOf(category.name);
  const isAltCat = isAlternativesCategory(category.name);
  const resources = getResourcesByCategory(category.id);
  const altEntries = isAltCat ? getAlternativesByCategory(category.name) : [];

  // 编辑层：数字、判据、坑、FAQ、meta description 全部按「这一页的真实数据 + 它的分类族」生成。
  // 这是本批改造的核心——同一族共享判据，但数字、工具名、许可证构成每页都不一样。
  const altInput = altEntries.map((e) => ({
    paidTool: e.paidTool,
    tagline: e.tagline,
    alternatives: e.alternatives as any,
  }));
  const editorial = buildEditorial({
    slug,
    displayName,
    resources: resources as unknown as EditorialResource[],
    altEntries: altInput,
  });
  const jsonLd = buildDirectoryJsonLd({
    slug,
    displayName,
    resources: resources as unknown as EditorialResource[],
    altEntries: altInput,
    editorial,
  });

  // ── Case 1: alternatives 虚拟分类 ──
  if (isAltCat && altEntries.length > 0) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12">
        <DirectoryJsonLd data={jsonLd} />

        {/* 面包屑 */}
        <nav className="text-sm text-gray-500 mb-6">
          <a href="/directory" className="hover:underline">Directory</a>
          <span className="mx-2">/</span>
          <span className="text-gray-900">
            Best {displayName}
          </span>
        </nav>

        <h1 className="text-3xl font-bold mb-2">
          Best {displayName} Alternatives to Use in 2026
        </h1>
        <p className="text-gray-600 mb-8 max-w-2xl">
          {editorial.lead}
        </p>

        {/* 每个付费工具 + 它的替代品 */}
        <div className="space-y-10">
          {altEntries.map((entry) => (
            <section key={entry.paidTool}>
              <div className="flex items-center gap-3 mb-4">
                <h2 className="text-xl font-semibold">
                  {entry.paidTool} Alternatives
                </h2>
                <Badge variant="secondary" className="text-xs">
                  {entry.alternatives.length} options
                </Badge>
              </div>
              <p className="text-sm text-gray-600 mb-4 line-clamp-2">
                {entry.tagline}
              </p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {entry.alternatives.slice(0, 6).map((alt) => (
                  <Link
                    key={alt.name}
                    href={`/directory/alternatives/${toSlug(entry.paidTool)}`}
                    className="no-underline"
                  >
                    <GlassCard className="p-4 hover:shadow-md transition-shadow h-full">
                      <h3 className="font-medium text-sm mb-1">{alt.name}</h3>
                      <p className="text-xs text-gray-500 line-clamp-2">
                        {alt.reason}
                      </p>
                      <div className="flex gap-1 mt-2 flex-wrap">
                        {alt.isFree && (
                          <Badge className="bg-green-100 text-green-800 hover:bg-green-100 text-xs">
                            Free
                          </Badge>
                        )}
                        {alt.isOpenSource && (
                          <Badge variant="outline" className="text-xs">
                            Open Source
                          </Badge>
                        )}
                        {alt.isSelfHosted && (
                          <Badge variant="outline" className="text-xs">
                            Self-hosted
                          </Badge>
                        )}
                      </div>
                    </GlassCard>
                  </Link>
                ))}
              </div>
              {entry.alternatives.length > 6 && (
                <div className="mt-3">
                  <Link
                    href={`/directory/alternatives/${toSlug(entry.paidTool)}`}
                  >
                    <span className="text-sm text-primary hover:underline font-medium">
                      View all {entry.alternatives.length} alternatives →
                    </span>
                  </Link>
                </div>
              )}
            </section>
          ))}
        </div>

        {/* 编辑层：数据画像 + 选型判据 + 免费边界 + 避坑 */}
        <EditorialSections editorial={editorial} />

        <div className="mb-10">
          <FaqSection editorial={editorial} />
        </div>

        {/* CTA */}
        <section className="mt-12 text-center border-t pt-8">
          <p className="text-gray-600 mb-4">
            Looking for more? Browse all tool alternatives.
          </p>
          <Link href="/directory/alternatives">
            <span className="inline-flex items-center gap-1 text-primary hover:underline font-medium">
              Browse All Alternatives <ArrowRight className="h-4 w-4" />
            </span>
          </Link>
        </section>
      </div>
    );
  }

  // ── Case 2: fmhy 原分类（原有逻辑）──
  const pageTitle = `Best ${displayName} Tools (2026)`;

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <DirectoryJsonLd data={jsonLd} />

      {/* 面包屑 */}
      <nav className="text-sm text-gray-500 mb-6">
        <a href="/directory" className="hover:underline">Directory</a>
        <span className="mx-2">/</span>
        <span className="text-gray-900">
          Best {displayName}
        </span>
      </nav>

      <h1 className="text-3xl font-bold mb-2">
        Best {displayName} Tools to Use in 2026
      </h1>
      <p className="text-gray-600 mb-8 max-w-2xl">
        {editorial.lead}
      </p>

      {/* Top Picks */}
      {resources.length > 0 ? (
        <div className="mb-8">
          <h2 className="text-xl font-semibold mb-4">Top Picks</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {resources.slice(0, 6).map((r) => (
              <Link
                key={r.id}
                href={hasContentPage(r.id) ? `/directory/resource/${r.id}` : r.url}
                {...(hasContentPage(r.id) ? {} : { target: "_blank", rel: "noopener noreferrer nofollow" })}
                className="no-underline"
              >
                <GlassCard className="p-4 hover:shadow-md transition-shadow h-full">
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-lg font-bold text-primary">
                      {(r.icon || r.name?.charAt(0) || "?").toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-medium text-sm truncate">{r.name}</h3>
                      <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                        {getEnhancedDescription(r.name, r.description, r.category) || r.description || `${r.categoryName || r.category || "Free"} tool`}
                      </p>
                      <div className="flex gap-1 mt-2 flex-wrap items-center">
                        {r.isFree !== false && (
                          <Badge className="bg-green-50 text-green-700 border-green-200 text-xs px-1.5 py-0">
                            Free
                          </Badge>
                        )}
                        {r.isOpenSource && (
                          <Badge variant="outline" className="text-xs px-1.5 py-0">
                            OSS
                          </Badge>
                        )}
                        {r.githubStars && (
                          <span className="text-xs text-muted-foreground ml-auto">
                            {"⭐"}{r.githubStars > 1000 ? `${(r.githubStars / 1000).toFixed(1)}k` : r.githubStars}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </GlassCard>
              </Link>
            ))}
          </div>
        </div>
      ) : (
        <div className="text-center py-12 text-muted-foreground">
          <p>No resources found in this category yet.</p>
          <Link href="/directory" className="text-primary hover:underline">
            Browse all categories →
          </Link>
        </div>
      )}

      {/* Full List */}
      {resources.length > 6 && (
        <div className="mb-8">
          <h2 className="text-xl font-semibold mb-4">More Great Options</h2>
          <div className="space-y-3">
            {resources.slice(6).map((r, i) => (
              <Link
                key={r.id}
                href={hasContentPage(r.id) ? `/directory/resource/${r.id}` : r.url}
                {...(hasContentPage(r.id) ? {} : { target: "_blank", rel: "noopener noreferrer nofollow" })}
                className="no-underline"
              >
                <GlassCard className="p-4 hover:bg-muted/30 transition-colors">
                  <div className="flex items-center gap-4">
                    <span className="text-lg font-bold text-gray-300 w-6 text-right">
                      {i + 7}
                    </span>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium">{r.name}</h3>
                      <p className="text-sm text-gray-500 truncate">
                        {getEnhancedDescription(r.name, r.description, r.category) || r.description || `${r.categoryName || r.category || "Free"} tool`}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  </div>
                </GlassCard>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* 编辑层：数据画像 + 选型判据 + 免费边界 + 避坑 */}
      <EditorialSections editorial={editorial} />

      <div className="mb-10">
        <FaqSection editorial={editorial} />
      </div>
    </div>
  );
}

// ── Block 专属页面组件 ─────────────────────────
function BlockBestPage({ block, slug }: { block: any; slug: string }) {
  const resources = getBlockResources(block.id);
  const is2026 = slug.endsWith("-2026");

  // block 的 title 带装饰性 emoji，生成正文时剥掉，标题本身保持原样
  const plainTitle = String(block.title || "")
    .replace(/[^\p{L}\p{N}\s&'\-.+/]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  const editorial = buildEditorial({
    slug,
    displayName: plainTitle,
    resources: resources as unknown as EditorialResource[],
  });
  const jsonLd = buildDirectoryJsonLd({
    slug,
    displayName: plainTitle,
    resources: resources as unknown as EditorialResource[],
    editorial,
  });

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <DirectoryJsonLd data={jsonLd} />

      {/* 面包屑 */}
      <nav className="text-sm text-gray-500 mb-6">
        <a href="/directory" className="hover:underline">Directory</a>
        <span className="mx-2">/</span>
        <a href="/directory" className="hover:underline">Trending Now</a>
        <span className="mx-2">/</span>
        <span className="text-gray-900">
          {block.title} {is2026 ? "2026" : ""}
        </span>
      </nav>

      <h1 className="text-3xl font-bold mb-2">
        {block.title} {is2026 ? "2026" : ""}
      </h1>
      <p className="text-gray-600 mb-8 max-w-2xl">
        {editorial.lead}
      </p>

      {/* 资源列表 */}
      {resources.length > 0 ? (
        <div className="mb-8">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {resources.map((r: Resource) => (
              <Link
                key={r.id}
                href={hasContentPage(r.id) ? `/directory/resource/${r.id}` : r.url}
                {...(hasContentPage(r.id) ? {} : { target: "_blank", rel: "noopener noreferrer nofollow" })}
                className="no-underline"
              >
                <GlassCard className="p-4 hover:shadow-md transition-shadow h-full">
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-lg font-bold text-primary">
                      {(r.icon || r.name?.charAt(0) || "?").toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-medium text-sm truncate">{r.name}</h3>
                      <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                        {getEnhancedDescription(r.name, r.description, r.category) || r.description || ""}
                      </p>
                      <div className="flex gap-1 mt-2 flex-wrap items-center">
                        {r.isFree !== false && (
                          <Badge className="bg-green-50 text-green-700 border-green-200 text-xs px-1.5 py-0">
                            Free
                          </Badge>
                        )}
                        {r.isOpenSource && (
                          <Badge variant="outline" className="text-xs px-1.5 py-0">
                            OSS
                          </Badge>
                        )}
                        {r.githubStars && (
                          <span className="text-xs text-muted-foreground ml-auto">
                            {"⭐"}{r.githubStars > 1000 ? `${(r.githubStars / 1000).toFixed(1)}k` : r.githubStars}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </GlassCard>
              </Link>
            ))}
          </div>
        </div>
      ) : (
        <div className="text-center py-12 text-muted-foreground">
          <p>No resources found in this block yet.</p>
          <Link href="/directory" className="text-primary hover:underline">
            Browse all categories →
          </Link>
        </div>
      )}

      {/* 编辑层：数据画像 + 选型判据 + 免费边界 + 避坑 */}
      <EditorialSections editorial={editorial} />

      <div className="mb-10">
        <FaqSection editorial={editorial} />
      </div>

      {/* CTA */}
      <section className="mt-12 text-center border-t pt-8">
        <p className="text-gray-600 mb-4">
          Looking for more? Browse all directory.
        </p>
        <Link href="/directory">
          <span className="inline-flex items-center gap-1 text-primary hover:underline font-medium">
            Browse Directory <ArrowRight className="h-4 w-4" />
          </span>
        </Link>
      </section>
    </div>
  );
}
