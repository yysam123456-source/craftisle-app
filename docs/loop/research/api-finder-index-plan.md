# api-finder 分类页索引治理（B7 · 2027-01-03）

## 现状（2026-12 基线）

- 51 个 `/api-finder/category/pa-*` 分类页；GSC 抽样 15 条里 9 条 `Discovered - currently not indexed`，集中在此类。
- 一半分类只有 3–6 个 API、描述总词数不足百词 → 薄页，白耗抓取预算。

## 规则（单一事实源：`lib/api-finder-index.ts`）

| 级别 | 判定 | 处理 |
|---|---|---|
| **G1** | provider 数 ≥ **5** 且 分类内 API 描述词数合计 ≥ **120** | `index,follow`；进 sitemap；IndexNow 可提交 |
| **G2** | 其余 | `robots: noindex,follow`（页面保留、仍传递内链权重）；**从 sitemap 移除**；IndexNow 排除 |

阈值常量：`API_FINDER_G1_MIN_PROVIDERS = 5`，`API_FINDER_G1_MIN_DESC_WORDS = 120`。
「分类描述字数」= 该分类下全部 API 的 `description` 词数之和（上游 public-apis 分类本身没有介绍文字，这是唯一可复算来源）。

2027-01-03 实测：51 个分类中 **G1 = 32、G2 = 19**。

## 落地

1. `app/(marketing)/api-finder/category/[slug]/page.tsx`：`generateMetadata` 对 G2 覆盖 `robots:{index:false,follow:true}`；G2 页正文尾部渲染 `Browse all API categories →`（`/api-finder`）。
2. `app/sitemap.ts`：分类页只收 G1（`listApiCategories().filter(c=>c.indexable)`）。
3. `scripts/indexnow-ping.mjs --sitemap-diff`：sitemap 差集提交，单次上限 200，**排除 G2**（同一套阈值从 `public/data/public-apis-resources.json` 复算）；由 `.github/workflows/seo-cron.yml` 每日执行（`--apply`）。
4. `/api-finder` 主站页已有 20 个分类的直链列表（G2 页可从主站到达）。

## 调阈值

改 `lib/api-finder-index.ts` 两个常量（并同步 `scripts/indexnow-ping.mjs` 的 `g2CategoryUrls` 里的 5/120，和本文档表格）。
