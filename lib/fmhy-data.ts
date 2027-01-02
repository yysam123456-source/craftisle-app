/**
 * unified-data.ts
 * 统一的多源资源数据访问层
 * 支持 FMHY + free-for.dev + public-apis + awesome-selfhosted
 */
import { readFileSync } from "fs";
import { join } from "path";
import { getGeneratedContentByName, getGeneratedContentById, namesMatch } from "./generated-content-index";

// ── Review lookup (lazy-loaded) ────────────────────

let _reviewLookup: Set<string> | null = null;

function getReviewLookup(): Set<string> {
  if (_reviewLookup) return _reviewLookup;
  _reviewLookup = new Set<string>();
  try {
    const manifestPath = join(process.cwd(), "public", "data", "reviews", "_manifest.json");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf-8"));
    for (const entry of manifest.reviews || []) {
      if (entry.resourceId) _reviewLookup.add(entry.resourceId);
      if (entry.resourceName) _reviewLookup.add(entry.resourceName.toLowerCase());
    }
  } catch {
    // ignore — no reviews available
  }
  return _reviewLookup;
}

function hasReviewFor(resource: { id?: string; name?: string }): boolean {
  const lookup = getReviewLookup();
  // ✅ 只检查 resourceId（唯一标识），不检查 resourceName（可能不够唯一，比如很多资源都叫 "GitHub"）
  if (resource.id && lookup.has(resource.id)) return true;
  return false;
}

// ── Types ──────────────────────────────────────────

export interface Resource {
  id: string;
  name: string;
  url: string;
  description: string;
  category: string;
  source: string;
  /** FMHY 特有 */
  categoryName?: string;
  categoryIcon?: string;
  dateAdded?: string;
  popularity?: number;
  githubUrl?: string;
  /** free-for-dev 特有 */
  freeTier?: string;
  /** public-apis 特有 */
  auth?: string;
  https?: boolean;
  cors?: boolean;
  /** awesome-selfhosted 特有 */
  isOpenSource?: boolean;
  license?: string;
  language?: string;
  /** GitHub enrichment（P0-2b 脚本补充） */
  githubStars?: number;
  githubLastUpdated?: string;
  githubLicense?: string;
  isSelfHosted?: boolean;
  techStack?: string[];
  /** 通用 */
  tags?: string[];
  isFree?: boolean;
  /** 是否有 AI Review */
  hasReview?: boolean;
  /** 资源图标（emoji 或 icon url） */
  icon?: string;
  /**
   * 服务端预计算：是否有丰富详情页（供客户端 ResourceCard 使用）
   * 由 getEditorPicks()、getQuickRankingsByCategory() 等函数设置
   */
  _hasRichInfo?: boolean;
}

export interface Category {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  count?: number;
  slug?: string;
  source?: string;
}

export interface SourceMeta {
  id: string;
  name: string;
  type: string;
  icon: string;
  resourceCount: number;
  categoryCount: number;
}

// ── Source definitions ─────────────────────────────

const SOURCE_FILES: Record<string, { file: string; name: string; icon: string }> = {
  fmhy: { file: "fmhy-resources.json", name: "FMHY", icon: "📚" },
  "free-for-dev": { file: "free-for-dev-resources.json", name: "Free for Dev", icon: "🛠️" },
  "public-apis": { file: "public-apis-resources.json", name: "Public APIs", icon: "🔌" },
  "awesome-selfhosted": { file: "awesome-selfhosted-resources.json", name: "Self-Hosted", icon: "🏠" },
};

// ── Cache ──────────────────────────────────────────

let _cachedAll: Resource[] | null = null;
let _cachedBySource: Record<string, Resource[]> = {};
let _cachedCategories: Category[] | null = null;

// ── Internal loaders ───────────────────────────────

function loadFmhyResources(): Resource[] {
  const filePath = join(process.cwd(), "public", "data", "fmhy-resources.json");
  try {
    const raw = readFileSync(filePath, "utf-8");
    const data = JSON.parse(raw);
    const all: Resource[] = [];
    for (const catData of Object.values(data.categories || {}) as any[]) {
      for (const r of (catData as any).resources || []) {
        // ✅ 过滤垃圾数据（FMHY 格式噪音）
        const name = r.name || "";
        if (!name || name.length < 2) continue;
        if (name.startsWith("◄") || /Back to Wiki/i.test(name)) continue;
        if (/^[=\-—_]{2,}$/.test(name)) continue;
        if (/wiki\s*index/i.test(name)) continue;
        if (/^===/.test(name)) continue;
        if (!r.id || !r.url) continue;
        all.push({
          ...r,
          source: "fmhy",
          category: r.category || "uncategorized",
          hasReview: hasReviewFor(r),
        });
      }
    }
    return all;
  } catch (e) {
    // 🔴 不要再静默 return []：2026-09-22 这个文件坏掉后，站点悄悄从 1.6 万条降到 0 条，
    // 而构建与线上都零报错，直到有人手动校验 JSON 才发现。必须出声。
    console.error(
      `[fmhy-data] ❌ 无法加载 ${filePath}：${(e as Error).message}\n` +
        `  → 该数据源本次返回 0 条，页面会缺少 FMHY 资源。` +
        `请检查文件是否为合法 JSON（历史上曾因非原子写入被写坏）。`
    );
    return [];
  }
}

function loadSourceResources(source: string): Resource[] {
  if (source === "fmhy") return loadFmhyResources();
  if (_cachedBySource[source]) return _cachedBySource[source];

  try {
    const filePath = join(process.cwd(), "public", "data", `${source}-resources.json`);
    const raw = readFileSync(filePath, "utf-8");
    const data = JSON.parse(raw);
    // Dedup by id
    const seen = new Set<string>();
    const resources: Resource[] = [];
    for (const r of (data.resources || [])) {
      // 🔴 2026-12-27：数据源里可能有整批条目没有 id（awesome-selfhosted 1,211 条
      //    只有 26 条带 id，其余是 scrape 时漏赋的裸条目）。原先直接拿 r.id 去重，
      //    undefined 与 undefined 相等 ⇒ 第 2 条起全部被判重复丢弃，
      //    1,185 条资源在站内「存在但不可见」：搜不到、目录不列、分类不统计。
      //    这里按全站统一规则补出 id：{source}--{name 的 slug}，与 reviews 的
      //    `awesome-selfhosted--changedetection-io` 完全一致，保证旧链接不错位。
      const rid = r.id || `${source}--${slugifyName(r.name || "")}`;
      if (!seen.has(rid)) {
        seen.add(rid);
        resources.push({ ...r, id: rid, source, hasReview: hasReviewFor({ ...r, id: rid }) });
      }
    }
    _cachedBySource[source] = resources;
    return resources;
  } catch (e) {
    console.error(`[fmhy-data] ❌ 无法加载数据源 "${source}"：${(e as Error).message}`);
    return [];
  }
}

/** 与 lib/alternatives.ts 的 toSlug 保持同一套字符处理，避免同一个资源出现两个 id */
function slugifyName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function loadFmhyCategories(): Category[] {
  const filePath = join(process.cwd(), "public", "data", "fmhy-index.json");
  try {
    const raw = readFileSync(filePath, "utf-8");
    const data = JSON.parse(raw);
    return (data.categories || []).map((c: any) => ({
      ...c,
      source: "fmhy",
    }));
  } catch (e) {
    console.error(`[fmhy-data] ❌ 无法加载 ${filePath}：${(e as Error).message}`);
    return [];
  }
}

function loadSourceCategories(source: string): Category[] {
  if (source === "fmhy") return loadFmhyCategories();
  try {
    const filePath = join(process.cwd(), "public", "data", `${source}-resources.json`);
    const raw = readFileSync(filePath, "utf-8");
    const data = JSON.parse(raw);
    const categories: Category[] = (data.categories || []).map((c: any) => ({
      ...c,
      source,
      slug: c.slug || c.id,
    }));

    // Compute count from actual resources (non-FMHY JSONs don't have count field)
    const resources = loadSourceResources(source);
    const countMap = new Map<string, number>();
    for (const r of resources) {
      countMap.set(r.category, (countMap.get(r.category) || 0) + 1);
    }
    for (const cat of categories) {
      cat.count = countMap.get(cat.id) || 0;
    }

    return categories;
  } catch {
    return [];
  }
}

// ── Public API ─────────────────────────────────────

/** 获取所有来源的元信息 */
export function getSources(): SourceMeta[] {
  try {
    const filePath = join(process.cwd(), "public", "data", "all-sources-index.json");
    const raw = readFileSync(filePath, "utf-8");
    const data = JSON.parse(raw);
    return data.sources || [];
  } catch {
    // Fallback
    return [
      { id: "fmhy", name: "FMHY", type: "directory", icon: "📚", resourceCount: 6187, categoryCount: 14 },
      { id: "free-for-dev", name: "Free for Dev", type: "dev-tools", icon: "🛠️", resourceCount: 0, categoryCount: 0 },
      { id: "public-apis", name: "Public APIs", type: "apis", icon: "🔌", resourceCount: 0, categoryCount: 0 },
      { id: "awesome-selfhosted", name: "Self-Hosted", type: "selfhosted", icon: "🏠", resourceCount: 0, categoryCount: 0 },
    ];
  }
}

/** 获取所有资源（可指定来源） */
export function getAllResources(source?: string): Resource[] {
  if (source) {
    return loadSourceResources(source);
  }
  if (_cachedAll) return _cachedAll;

  const all: Resource[] = [];
  for (const src of Object.keys(SOURCE_FILES)) {
    all.push(...loadSourceResources(src));
  }
  _cachedAll = all;
  return all;
}

/** 根据 id 获取单个资源（跨源搜索） */
export function getResourceById(id: string): Resource | null {
  // 先从所有缓存中查找
  const all = getAllResources();
  return all.find((r) => r.id === id) || null;
}

/** 获取某分类下的资源 */
export function getResourcesByCategory(categoryId: string): Resource[] {
  // 判断来源：ffd-/pa-/sh- 前缀，fmhy 没有前缀
  let list: Resource[];
  if (categoryId.startsWith("ffd-")) {
    list = loadSourceResources("free-for-dev").filter((r) => r.category === categoryId);
  } else if (categoryId.startsWith("pa-")) {
    list = loadSourceResources("public-apis").filter((r) => r.category === categoryId);
  } else if (categoryId.startsWith("sh-")) {
    list = loadSourceResources("awesome-selfhosted").filter((r) => r.category === categoryId);
  } else {
    // FMHY: 从原始数据结构中获取
    list = loadSourceResources("fmhy").filter((r) => r.category === categoryId);
  }
  // 2026-12-27：卡片是客户端组件，拿不到服务端的 hasContentPage，只能靠
  // _hasRichInfo 这个布尔标记决定「内链到详情页」还是「外链到官网」。
  // 之前这里不标记，ResourceCard 就回退到旧启发式 hasRichInfo(resource)，
  // 把没有详情页的资源也渲染成内链 —— 分类页因此吐出 22 个 404。
  return enrichResourcesWithRichInfo(list);
}

/** 获取所有分类（可指定来源） */
/**
 * 目录分类「显示名 → 路由 id」。
 * 2026-12-27：/directory/resource/[id] 多处以 `href={`/directory/${resource.category}`}`
 * 直接拼**显示名**（"Software"、"Feed Readers"，含空格与大写），
 * 而 /directory/[category] 的 generateStaticParams 用的是 cat.id（连字符形式），
 * 于是产出约 50 个 /directory/<Name> 死链。本函数为唯一换算口径。
 */
export function categorySlugForName(name: string): string | undefined {
  if (!name) return undefined;
  const all = getAllCategories();
  const hit =
    all.find((c) => c.name === name) ||
    all.find((c) => c.name.toLowerCase() === name.toLowerCase()) ||
    all.find((c) => c.id.toLowerCase() === name.toLowerCase());
  return hit?.id;
}

/**
 * 目录分类链接的唯一出口（2026-12-27）。
 *
 * `categorySlugForName` 只解决「显示名 → id」；但目录里还有一整套
 * awesome-selfhosted 子分类（Software / Feed Readers / Analytics / Web Servers…），
 * 它们在 /directory/[category] 里没有落地页（那个路由只枚举 fmhy 的 117 个类目）。
 * 直接拼 `/directory/Software` 就是 404 —— 本轮扫出的 100+ 处死链正是这么来的。
 * 现在没有落地页就回落 /directory，链接永远可达。
 */
export function categoryHrefForName(name: string): string {
  const id = categorySlugForName(name);
  return id ? `/directory/${id}` : "/directory";
}

export function getAllCategories(source?: string): Category[] {
  if (source) return loadSourceCategories(source);
  if (_cachedCategories) return _cachedCategories;

  const all: Category[] = [];
  for (const s of Object.keys(SOURCE_FILES)) {
    all.push(...loadSourceCategories(s));
  }
  _cachedCategories = all;
  return all;
}

/** 获取热门资源（按综合评分排序，自动更新） */
export function getHotResources(limit = 8): Resource[] {
  return getHotResourcesByScore(limit);
}

/** 获取相同分类的相关资源（排除自身，跨源搜索） */
export function getRelatedResources(resource: Resource, limit = 6): Resource[] {
  const all = getResourcesByCategory(resource.category);
  return all.filter((r) => r.id !== resource.id).slice(0, limit);
}

/** 获取最新资源（按 dateAdded 排序） */
export function getNewResources(limit = 8, source?: string): Resource[] {
  const all = source ? loadSourceResources(source) : getAllResources();
  return [...all]
    .sort((a, b) => {
      if (a.dateAdded && b.dateAdded) {
        return new Date(b.dateAdded).getTime() - new Date(a.dateAdded).getTime();
      }
      return 0;
    })
    .slice(0, limit);
  }

/** 获取最受欢迎资源（按 popularity 排序） */
export function getPopularResources(limit = 8, source?: string): Resource[] {
  const all = source ? loadSourceResources(source) : getAllResources();
  return [...all]
    .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
    .slice(0, limit);
}

/** 获取来源信息 */
export function getSourceInfo(sourceId: string) {
  return SOURCE_FILES[sourceId] || null;
}

/** 统计总数据 */
export function getStats() {
  let total = 0;
  const bySource: Record<string, number> = {};
  for (const src of Object.keys(SOURCE_FILES)) {
    const count = loadSourceResources(src).length;
    bySource[src] = count;
    total += count;
  }
  return { total, bySource };
}

// ── Rich-info filter（供 generateStaticParams / sitemap / 页面组件复用）
// 注意：不缓存，每次调用重新计算（ISR 按需生成页面时需要读取最新数据）
// 【判断标准】预构建两类详情页：
//   1. 有 AI review 的资源（高质量内容）
//   2. 综合评分 TOP 100 的资源（热门资源，自动更新）
let _richInfoIdsCache: Set<string> | null = null;

export function getRichInfoResourceIds(): Set<string> {
  if (_richInfoIdsCache) return _richInfoIdsCache;
  return buildRichInfoResourceIds();
}

/**
 * 内容页判定（2026-12-27 重做）
 *
 * 旧实现是四条纯启发式规则，全部只看「上游 description 有多长 + 有没有 GitHub stars」。
 * 问题有两个：
 *
 * 1. **判定不稳定**。同一套规则在 12-26 返回 796 个 id，数据同步一次后返回 1,354 个
 *    —— 上游多抓几百条带 stars 的描述，内容页就翻一倍，构建时长随之失控。
 * 2. **门槛低于真实价值**。`desc.length > 50 && hasStars` 这种条件，放到页面上就是
 *    「一句上游描述 + 模板拼的 features」，正是 Google 规模化内容政策里点名的
 *    「爬取 Feed 生成大量网页」与「拼贴内容」。这些页既拿不到排名，还会拉低整站质量分。
 *
 * 新规则只有一条主线：**这一页有没有只属于它自己的信息**。
 *   - 有手写评测 / 有 review / 有脚本生成的深度内容 → 留
 *   - 三者都没有，只有一句上游描述 → 必须同时满足「描述够长」且「有可验证的活跃度」
 *     才留，否则不生成页面（URL 走外链跳板，不占索引也不占构建）
 */
function buildRichInfoResourceIds(): Set<string> {
  const all = getAllResources();
  const set = new Set<string>();

  for (const r of all) {
    // 有独立深度内容 —— 留。这是唯一一类「即使没有任何搜索流量，这一页也值得存在」的资源：
    // 手写评测、社区 review、脚本生成的深度介绍，三者至少有一样。
    if (hasReviewFor(r) || isHandwrittenResource(r.id) || hasDeepGeneratedContent(r)) {
      set.add(r.id);
    }

    // 其余资源（只有上游一句 description）不生成详情页。
    // 它们的 URL 由 resource/[id]/page.tsx 的 redirect 直接跳官方站，
    // 既不占索引、不占构建预算，也不会被判定为规模化薄内容。
    // 实测这部分原本有 1,270 页，GSC 里资源页总曝光仅 39 次、点击 0。
  }

  _richInfoIdsCache = set;
  return set;
}

/** 该资源是否有脚本生成的深度内容（按名匹配，免疫 id 漂移） */
function hasDeepGeneratedContent(r: { id: string; name: string }): boolean {
  if (getGeneratedContentByName(r.name)) return true;
  const byId = getGeneratedContentById(r.id);
  return !!(byId && namesMatch(byId.name, r.name));
}

export function isRichInfoResource(id: string): boolean {
  return getRichInfoResourceIds().has(id);
}

// ── Hand-written gate（AdSense 质量门禁）───────────────
// 仅"人工手写的原创资源页"可被索引；其余一律 noindex。
// 清单由人工维护：public/data/handwritten-resources.json
let _handwrittenIdsCache: Set<string> | null = null;

export function getHandwrittenResourceIds(): Set<string> {
  if (_handwrittenIdsCache) return _handwrittenIdsCache;
  _handwrittenIdsCache = new Set<string>();
  try {
    const p = join(process.cwd(), "public", "data", "handwritten-resources.json");
    const d = JSON.parse(readFileSync(p, "utf-8"));
    for (const id of d.ids || []) _handwrittenIdsCache.add(id);
  } catch {
    // 清单缺失时视为空集（全部 noindex）
  }
  return _handwrittenIdsCache;
}

export function isHandwrittenResource(id: string): boolean {
  return getHandwrittenResourceIds().has(id);
}

/**
 * 该资源是否真的有一张可访问的详情页。
 *
 * 2026-12-27：静态化后这个判断成了硬约束——`resource/[id]/page.tsx` 的
 * generateStaticParams 只预渲染 `getRichInfoResourceIds() ∪ 手写资源`（882 个），
 * 其余 18,709 个在构建期 `redirect(resource.url)` 到外部站点，静态产物里根本不存在。
 * 之前各卡片组件用「描述长度 / 有 stars」这类启发式判断决定要不要内链，结果
 * 187 个页面里产生了 1,236 个指向空 URL 的内链（AdSense 审核会算作低质信号）。
 * 统一改用本函数后，内链一定会命中真实页面，否则直接外链到资源站点。
 */
/**
 * 资源是否**真的**有静态详情页。
 *
 * 2026-12-27：此前这里只查 `richInfoIds ∪ handwritten`，而 /directory/resource/[id]
 * 的 generateStaticParams 是先取 `getAllResources()` 再按同一条件过滤。两套口径的差集
 * （实测 22 个：gaming-07416 / linux-09502 / downloading-03749 …，都属于
 * awesome-selfhosted 那套子目录）被判成"有内容页"→ 卡片给内链，但页面根本没导出，
 * 于是分类页和 best 页吐出 22 个 404。现在改成与 generateStaticParams 完全同源。
 */
let _staticContentIds: Set<string> | null = null;
function staticContentIds(): Set<string> {
  if (_staticContentIds) return _staticContentIds;
  const rich = getRichInfoResourceIds();
  const ids = new Set<string>();
  for (const r of getAllResources()) {
    if (rich.has(r.id) || isHandwrittenResource(r.id)) ids.add(r.id);
  }
  _staticContentIds = ids;
  return ids;
}

export function hasContentPage(id: string): boolean {
  return staticContentIds().has(id);
}

/**
 * 服务端辅助：给资源列表中的每个资源设置 _hasRichInfo 标志
 * 供服务端组件（editor-picks.tsx、quick-rankings.tsx 等）在传递资源给 ResourceCard 前调用
 */
export function enrichResourcesWithRichInfo(resources: Resource[]): Resource[] {
  const richSet = getRichInfoResourceIds();
  for (const r of resources) {
    (r as any)._hasRichInfo = hasContentPage(r.id);
  }
  return resources;
}

/**
 * Editor's Picks — 编辑精选（6 个资源，确保分类多样化）
 * 选择逻辑：
 *   1. 按综合评分排序
 *   2. 每个分类最多选 2 个（确保多样化）
 *   3. 优先选择有真实描述的资源
 */
export function getEditorsPicks(): Resource[] {
  const all = getAllResources();
  const scored = [...all]
    .filter(r => r.description && r.description !== '**' && r.description.length > 50)
    .sort((a, b) => calculateResourceScore(b) - calculateResourceScore(a));

  const picks: Resource[] = [];
  const categoryCount: Record<string, number> = {};

  for (const r of scored) {
    if (picks.length >= 6) break;
    const cat = r.category || 'other';
    if ((categoryCount[cat] || 0) >= 2) continue;
    categoryCount[cat] = (categoryCount[cat] || 0) + 1;
    (r as any)._hasRichInfo = hasContentPage(r.id);
    picks.push(r);
  }

  // 如果不足 6 个，放宽条件（不要求 description 长度 > 50）
  if (picks.length < 6) {
    for (const r of scored) {
      if (picks.length >= 6) break;
      if (picks.some(p => p.id === r.id)) continue;
      const cat = r.category || 'other';
      if ((categoryCount[cat] || 0) >= 2) continue;
      categoryCount[cat] = (categoryCount[cat] || 0) + 1;
      picks.push(r);
    }
  }

  // 设置 _hasRichInfo 标志（供客户端 ResourceCard 使用）
  const richSet = getRichInfoResourceIds();
  for (const r of picks) (r as any)._hasRichInfo = hasContentPage(r.id);
  return picks;
}

/**
 * Quick Rankings — 按分类获取 TOP 资源（排除 Editor's Picks）
 */
export function getQuickRankingsByCategory(categoryId: string, limit = 5): Resource[] {
  const all = getAllResources();
  const picksIds = new Set(getEditorsPicks().map(r => r.id));

  const results = [...all]
    .filter(r => r.category === categoryId)
    .filter(r => !picksIds.has(r.id))
    .sort((a, b) => calculateResourceScore(b) - calculateResourceScore(a))
    .slice(0, limit);

  // 设置 _hasRichInfo 标志（供客户端 ResourceCard 使用）
  return enrichResourcesWithRichInfo(results);
}

// ── Resource scoring system（供 hot resources / rich info 判断复用）
/**
 * 综合评分系统（满分 ~100 分）
 * 维度：GitHub Stars(30) + AI Review(25) + 描述质量(15) + 数据丰富度(15) + 时效性(5) + 数据源特性(15)
 */

/**
 * 返回资源评分的各维度分解（用于可视化）
 * 返回 { total, stars, review, description, dataRichness, timeliness, sourceRichness }
 */
export function getResourceScoreBreakdown(resource: Resource): Record<string, number> {
  let scores: Record<string, number> = {
    stars: 0,
    review: 0,
    description: 0,
    dataRichness: 0,
    timeliness: 0,
    sourceRichness: 0,
  };

  // 1. GitHub Stars（0-30 分）
  if (resource.githubStars && resource.githubStars > 0) {
    scores.stars = Math.min(Math.log10(resource.githubStars) * 10, 30);
  }

  // 2. 有 AI Review（0-25 分）
  if (hasReviewFor(resource)) {
    scores.review = 25;
  }

  // 3. 描述质量（0-15 分）
  const descLen = (resource.description || "").length;
  if (descLen > 500) scores.description = 15;
  else if (descLen > 200) scores.description = 10;
  else if (descLen > 100) scores.description = 5;

  // 4. 数据丰富度（0-15 分）
  let dataR = 0;
  if (resource.description && resource.description !== '**' && resource.description.length > 50) dataR += 5;
  if (resource.githubUrl) dataR += 3;
  if (resource.tags && resource.tags.length > 0) dataR += 3;
  if (resource.techStack && resource.techStack.length > 0) dataR += 2;
  if (resource.isOpenSource !== undefined) dataR += 2;
  scores.dataRichness = Math.min(dataR, 15);

  // 5. 时效性（0-5 分）
  if (resource.githubLastUpdated) {
    const daysSince = Math.floor((Date.now() - new Date(resource.githubLastUpdated).getTime()) / (1000 * 60 * 60 * 24));
    if (daysSince <= 30) scores.timeliness = 5;
    else if (daysSince <= 90) scores.timeliness = 4;
    else if (daysSince <= 365) scores.timeliness = 3;
    else if (daysSince <= 730) scores.timeliness = 1;
  }

  // 6. 数据源特性（0-15 分）
  let srcR = 0;
  if (resource.auth !== undefined) srcR += 5;
  if (resource.https !== undefined) srcR += 3;
  if (resource.cors !== undefined) srcR += 2;
  if (resource.freeTier && resource.freeTier.length > 20) srcR += 5;
  scores.sourceRichness = Math.min(srcR, 15);

  scores.total = Math.round(
    scores.stars + scores.review + scores.description + 
    scores.dataRichness + scores.timeliness + scores.sourceRichness
  );

  return scores;
}


export function calculateResourceScore(resource: Resource): number {
  let score = 0;

  // 1. GitHub Stars（0-30 分）
  if (resource.githubStars && resource.githubStars > 0) {
    score += Math.min(Math.log10(resource.githubStars) * 10, 30);
  }

  // 2. 有 AI Review（0-25 分）
  if (hasReviewFor(resource)) {
    score += 25;
  }

  // 3. 描述质量（0-15 分）
  const descLen = (resource.description || "").length;
  if (descLen > 500) score += 15;
  else if (descLen > 200) score += 10;
  else if (descLen > 100) score += 5;

  // 4. 数据丰富度（0-15 分）
  let dataRichness = 0;
  if (resource.tags && resource.tags.length > 0) dataRichness += 5;
  if (resource.license) dataRichness += 5;
  if (resource.language) dataRichness += 3;
  if (resource.isOpenSource) dataRichness += 2;
  score += Math.min(dataRichness, 15);

  // 5. 时效性（0-5 分）
  if (resource.dateAdded) {
    try {
      const daysSinceAdded = (Date.now() - new Date(resource.dateAdded).getTime()) / (1000 * 60 * 60 * 24);
      if (daysSinceAdded < 30) score += 5;
      else if (daysSinceAdded < 90) score += 3;
      else if (daysSinceAdded < 180) score += 1;
    } catch {}
  }

  // 6. 数据源特性（0-15 分）
  let sourceRichness = 0;
  // public-apis: auth / https / cors
  if (resource.auth) sourceRichness += 5;
  if (resource.https !== undefined) sourceRichness += 3;
  if (resource.cors !== undefined) sourceRichness += 2;
  // free-for-dev: freeTier
  if (resource.freeTier && resource.freeTier.length > 20) sourceRichness += 5;
  score += Math.min(sourceRichness, 15);

  return Math.round(score);
}

/** 获取按综合评分排序的热门资源（默认取前 20 个，预构建详情页用） */
export function getHotResourcesByScore(limit = 20): Resource[] {
  const all = getAllResources();
  return [...all]
    .sort((a, b) => calculateResourceScore(b) - calculateResourceScore(a))
    .slice(0, limit);
}

/**
 * 根据资源数据自动生成"优势"列表（用于详情页"为什么选这个"板块）
 * 返回最多 3 个优势点
 */
export function generateAdvantages(resource: Resource): string[] {
  const advantages: string[] = [];

  // 1. GitHub Stars 高
  if (resource.githubStars && resource.githubStars > 10000) {
    advantages.push(`⭐ Popular：GitHub ${resource.githubStars.toLocaleString()} stars`);
  } else if (resource.githubStars && resource.githubStars > 1000) {
    advantages.push(`⭐ 受欢迎：GitHub ${resource.githubStars.toLocaleString()} stars`);
  }

  // 2. License友好
  if (resource.githubLicense === "MIT" || resource.githubLicense === "Apache-2.0") {
    advantages.push(`📖 License：${resource.githubLicense}, free to use`);
  } else if (resource.githubLicense) {
    advantages.push(`📖 License：${resource.githubLicense}`);
  }

  // 3. 开源 + 可自部署
  if (resource.isOpenSource) {
    advantages.push("🔓 开源：代码透明，可自部署");
  }

  // 4. Detailed Documentation
  if (resource.description && resource.description.length > 200) {
    advantages.push("📚 Detailed Documentation: comprehensive usage instructions");
  }

  // 5. 有 AI Review
  if (hasReviewFor(resource)) {
    advantages.push("✅ AI Review available: detailed analysis inside");
  }

  return advantages.slice(0, 3); // 最多 3 个
}

/**
 * 根据 tags 或 category，推荐相似资源（用于详情页"类似工具"板块）
 * 返回最多 5 个相似资源
 */
export function findSimilarResources(resource: Resource, limit = 5): Resource[] {
  const all = getAllResources();
  return all
    .filter(r => r.id !== resource.id)
    .filter(r => 
      r.category === resource.category || 
      (r.tags && resource.tags && r.tags.some(t => resource.tags?.includes(t)))
    )
    .sort((a, b) => calculateResourceScore(b) - calculateResourceScore(a))
    .slice(0, limit);
}

/**
 * 根据资源数据自动生成"使用技巧"列表（用于详情页"使用技巧"板块）
 * 返回最多 4 个实用技巧
 */
export function generateUsageTips(resource: Resource): string[] {
  const tips: string[] = [];

  // 1. 开源项目的小贴士
  if (resource.isOpenSource && resource.githubUrl) {
    tips.push(`💡 Star the GitHub repo (${resource.githubUrl}) to get updates and support the developer`);
    tips.push("🔧 Check the GitHub Issues tab for common problems and solutions");
  }

  // 2. 可自部署的小贴士
  if (resource.isSelfHosted) {
    tips.push("🏠 Self-host for full control: deploy with Docker using the official image");
    tips.push("📖 Read the self-hosting docs carefully — configuration can be tricky");
  }

  // 3. GitHub Stars 高的项目
  if (resource.githubStars && resource.githubStars > 1000) {
    tips.push(`🌟 This tool has ${resource.githubStars.toLocaleString()} GitHub stars — join the community for tutorials and support`);
  }

  // 4. 有 AI Review 的资源
  if (hasReviewFor(resource)) {
    tips.push("📝 Read our in-depth review below for pros, cons, and best use cases");
  }

  // 5. 根据数据源类型提供小贴士
  if (resource.source === "free-for-dev" && resource.freeTier) {
    tips.push("🎁 Free tier available — check the limits before heavy use");
    tips.push("⚠️ Monitor your usage to avoid unexpected charges");
  }

  if (resource.source === "public-apis") {
    tips.push("🔌 Test the API with Postman or curl before integrating");
    if (resource.auth === "No") {
      tips.push("✅ No auth required — great for quick prototyping");
    }
  }

  if (resource.source === "awesome-selfhosted") {
    tips.push("🐳 Check Docker Hub for official images — easiest way to deploy");
    tips.push("🔒 Keep self-hosted apps updated for security patches");
  }

  // 6. 通用小贴士
  if (resource.tags && resource.tags.includes("privacy")) {
    tips.push("🔒 Privacy-first tool — no data leaves your device / your server");
  }

  if (resource.tags && resource.tags.includes("ai")) {
    tips.push("🤖 AI-powered — results may vary, always verify important outputs");
  }

  // 7. 最后添加一个通用小贴士
  if (tips.length < 4) {
    tips.push("💬 Join the discussion below to share your experience and ask questions");
  }

  return tips.slice(0, 4); // 最多 4 个
}

// ── Description cleaner（清洗 FMHY 原始数据的 markdown 杂乱格式）───
export function cleanDescription(desc: string, maxLen = 0): string {
  if (!desc) return "";
  let cleaned = desc;
  // 1. 去掉开头的 "** - " 模式
  cleaned = cleaned.replace(/^\*\*\s*-\s*/, "");
  // 2. 将 markdown 链接 [text](url) 替换为 text
  cleaned = cleaned.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  // 3. 去掉多余的 " / " 分隔符（连续多个压缩为一个）
  cleaned = cleaned.replace(/\s*\/\s*/g, " / ");
  // 4. 去掉开头/结尾的 " / " 或 "-"
  cleaned = cleaned.replace(/^[\s\/\-]+|[\s\/\-]+$/g, "");
  // 5. 合并多余空格
  cleaned = cleaned.replace(/\s{2,}/g, " ").trim();
  // 6. 可选截断
  if (maxLen > 0 && cleaned.length > maxLen) {
    cleaned = cleaned.slice(0, maxLen).replace(/\s+[^\s]*$/, "") + "...";
  }
  return cleaned;
}
