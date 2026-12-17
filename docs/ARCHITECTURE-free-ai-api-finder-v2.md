# 增量架构设计 + 有序任务列表 v2 — Free AI API Finder

> 架构师：高见远（Gao）· 日期：2026-12-17
> 基线：`/Users/Lenovo/Projects/craftisle-app`，HEAD `fdd9413c`（已与 `origin/main` 同步，工作区干净）
> 输入：主理人 3 条新要求（**A 移出 /tools 独立路由** / **B 失败通知落 Issue** / **C 修完 QA 六条**）+ `docs/QA-REPORT-free-ai-api-finder.md` §E、§遗留 + `docs/ARCHITECTURE-free-ai-api-finder.md`（v1）
> 本轮为 **v2 增量**：v1 的架构结论（数据快照、纯函数层、每日 diff 驱动同步、骤降硬闸、CC BY 4.0 三处署名）**全部继承，不动**。
>
> **纪律声明**：本轮只做设计与任务分解，未改任何产品文件、未 commit。

---

## 0. 复核结论（主理人给的 6 条事实已逐条验过，另补 6 条新发现）

主理人给的 6 条事实全部与源码一致：`config/marketing.ts` 的 `mainNav`（6 项）· `navbar.tsx:66` 与 `mobile-nav.tsx` 都读 `marketingConfig.mainNav` · `navbar.tsx:66` 用 `item.href.startsWith('/'+selectedLayout)` 做高亮 · 实现挂在 `toolMeta["free-ai-api-finder"]` + `app/tools/[tool]/page.tsx:113` 条件渲染 · `audit-related-tools.mjs:109` `BASELINE=190` · `app/sitemap.ts:208` 从 `Object.keys(toolMeta)` 自动生成。

**我复核后新增的 6 条发现（直接决定方案，工程师必读）：**

| # | 发现（带证据） | 对方案的硬影响 |
| --- | --- | --- |
| **N1** | `components/ui/card.tsx` **不是** shadcn 的朴素 Card，而是**玻璃拟态** Card：`card.tsx:14` 默认 class 含 `rounded-2xl border-white/20 bg-white/70 shadow-lg backdrop-blur-xl`，且 `card.tsx:27` 有一层 `<div className="relative p-5 sm:p-6">` 内壳（实测全仓 **113 个文件**在 import 它：`grep -rl 'from "@/components/ui/card"' components app \| wc -l` = 113，但都是「一页 1~3 张」的单面板包装） | QA §E③「卡片改用 Card 原语」**不能照做**：89 张卡 = 89 层 `backdrop-blur-xl`（滚动性能）+ 内壳固定 padding 且不继承 `h-full` ⇒ `mt-auto` 按钮底部对齐失效；要修就得改 113 个消费者共享的原语。详见 §3.5（**该项按「评估后不改」结案并给出反证**） |
| **N2** | `scripts/sync-content-lastmod.mjs:41` 的 `PATH_RE = /^\/(tools\|l\|directory\/alternatives\|c\|blog\|guides\|about\|compare)...$/i` **不含 `api-finder`** | 台账 target 改成 `/api-finder` 后会被脚本按「复合/歧义 target」**保守跳过** ⇒ 新 URL 永远拿不到 lastmod（不会红，但丢 sitemap freshness）。必须在 T4 把 `api-finder` 加进白名单 |
| **N3** | `scripts/audit-schema.mjs` 的 `EXPECTED` 是**固定 5 类页面清单**（替代页 / `/l/[slug]` / compare / 分类页 / `/tools/[tool]`），不含独立路由 | `audit:schema` **不会挂**（新页不在清单里）；但反过来说新页 schema 无护栏 ⇒ T4 建议补 1 条（`required` 只放 `SoftwareApplication`，其余放 `recommended`，即使名字对不上也只 P1 不阻断） |
| **N4** | `components/tools/ToolDetailLayout.tsx:84` 给**所有**走模板的工具硬拼一句 `Free online tool, no registration required, 100% client-side processing — your files never leave your device.`；`:118-125` 还有「Your files stay on this device / Drop / choose file or paste Ctrl+V」信任条 | 这些话对「目录页」是**事实错误**（本工具不处理文件、也不托管服务）。v1 借 `ToolDetailLayout` 复用 hero，等于把这句错话挂在了目录页上。**走独立路由顺手把它拿掉了**（这是 A 的额外收益，不再需要改共享组件） |
| **N5** | `NavBar` / `NavMobile` 的 `useSelectedLayoutSegment()` 在 `/api-finder` 返回 `"api-finder"`；高亮判定是 `href.startsWith('/'+selectedLayout)`，`/api-finder`.startsWith(`/api-finder`) 命中且**只有**该项命中 | 高亮逻辑**一行都不用改**。唯一缺口：高亮只是视觉的（`text-primary`），`mobile-nav` 连视觉高亮都没有 ⇒ 本轮补 `aria-current="page"`（读屏/键盘可感知） |
| **N6** | `.github/workflows/generate-content.yml:13-15` 的 job 带 **job 级 `continue-on-error: true`** ⇒ 该 job 失败不会让 run 变红，`if: failure()` 永不触发 | 本轮告警只接 **`sync-data.yml` + `seo-cron.yml`**；`generate-content.yml` **不接**（接了是死代码），理由写进注释。要覆盖它必须先摘掉 `continue-on-error`（属行为变更，不在本轮范围） |

> 顺带确认：仓库**没有 `middleware.ts`**，所以 `next.config.js` 的 `redirects()` 是唯一的重定向层，无中间件抢先；`app/(marketing)/[slug]/page.tsx` 存在，但静态段 `/api-finder` 优先级高于动态段（与 `about` / `presets` / `blog` 同构），不会互相遮蔽。

---

## 1. 相对 v1 的变更摘要

| # | v1（已上线） | v2（本轮） | 变更性质 | 理由 |
| --- | --- | --- | --- | --- |
| **V1** | 页面在 `/tools/free-ai-api-finder`，走 `app/tools/[tool]/page.tsx` 模板 + `ToolDetailLayout` + `ToolLoader` | **独立顶层路由 `/api-finder`**，`app/(marketing)/api-finder/page.tsx`（server component）自带 hero，直接 import `FreeAiApiFinderTool`（不再走 `ToolLoader`），`ToolDetailLayout` 不用 | 新增 + 修改 | 用户要求「不要挂在 tool 里，上方导航栏单独添加」；同时摆脱 N4 的「文件/设备」错文案 |
| **V2** | `toolMeta["free-ai-api-finder"]` 是唯一注册点 + `relatedTools` 入链 + `BASELINE=190` | **全部保留**（不改 BASELINE、不撤入链、不删 loader 注册） | **不动** | 保留条目可直接兼容旧链接（308 收口），且 4 个门禁（pages/related/sitemap/schema）零改动、零 P1 噪音；删条目会新增 2 条 P1 孤儿组件告警（详见 §7 附录回退方案） |
| **V3** | `/tools/free-ai-api-finder` 是唯一入口 | 新增 `next.config.js` **308 → `/api-finder`** 收口；`sitemap` 排除该 URL、改收 `/api-finder` | 新增 | 旧链接/搜索引擎/GSC 已抓路径不 404；sitemap 里放 308 源 URL 会被 GSC 判 `Page with redirect` |
| **V4** | nav 6 项（Home/Tools/Directory/Blog/About/Contact） | 第 7 项 **`API Finder` → `/api-finder`**（插在 Tools 之后） | 新增 | 用户要求；高亮逻辑天然成立（N5），只补 `aria-current` |
| **V5** | 页面 JSON-LD 由 `buildToolJsonLd` 生成，url/breadcrumb 写死 `/tools/<id>` | 抽出 **`buildAppJsonLd({url, meta, breadcrumb})`**，`buildToolJsonLd` 变成薄封装；独立页用 **2 级面包屑**（Home → API Finder） | 重构 | 独立页不能把自己的 schema/canonical 指向 308 源 URL；抽核心函数避免复制 60 行 |
| **V6** | 无任何失败通知 | **`.github/actions/notify-ci-failure`** 复合 action + `sync-data.yml` / `seo-cron.yml` 各加 `notify-failure` job：自动开/追 GitHub Issue，label `ci-failure` | 新增 | 用户要求；同时覆盖 QA 遗留 #3（骤降保护需人工确认） |
| **V7** | QA §E 六条建议未处理 | **五条落代码、一条（③）给出否决反证**（N1） | 修改 | 用户说「不要再问，六条全修」——其中 ③ 若照做是**倒退**，故按「评估后不改 + 书面反证」结案，见 §3.5 |
| **V8** | `toolMeta.description` 里写死 `Data snapshot: 2026-12-10 · 89 providers · 504 models` | 去掉这句**易漂移**的时间/计数硬编码（快照行由 `SnapshotBar` + `StaticIndex` 真实渲染），其余文案（含 CC BY 4.0 署名）不动 | 修改 | 每日同步会改计数，散文里写死的 89/504/2026-12-10 一定会过期；权威数字只留一处 |

**不动的**：`public/data/free-ai-apis/*.json`、`lib/free-ai-apis.ts` 的过滤/聚合语义、`scripts/sync-free-ai-apis.mjs`、每日 workflow 的数据 job、`BASELINE=190`、`relatedTools` 入链、`lib/tool-privacy.ts` 相关行为。

---

## 2. 完整文件列表

### 2.1 新建

| 文件 | 任务 | 职责 |
| --- | --- | --- |
| `app/(marketing)/api-finder/page.tsx` | **T1** | 独立页（server component）：面包屑 + hero + Quick Answer + JSON-LD + `<FreeAiApiFinderTool/>` + `<FreeAiApiFinderStaticIndex/>` + `<ToolDetailSections/>`；`export const metadata` |
| `.github/actions/notify-ci-failure/action.yml` | **T3** | 复合 action：建 label → 解析 `needs` → 开/追 `ci-failure` Issue |

### 2.2 修改

| 文件 | 任务 | 改动摘要 |
| --- | --- | --- |
| `config/marketing.ts` | T1 | `mainNav` 在 Tools 之后插入 `{ title: "API Finder", href: "/api-finder" }` |
| `next.config.js` | T1 | `redirects()` 末尾加 `{ source: "/tools/free-ai-api-finder", destination: "/api-finder", permanent: true }` + 注释 |
| `lib/tool-seo.ts` | T1 | 新增 `STANDALONE_TOOL_PATHS` / `standaloneToolUrl()` / `buildAppJsonLd()`；`buildToolJsonLd()` 改为薄封装（对外签名不变） |
| `app/sitemap.ts` | T1 | 从 `toolPages` 排除独立路由 id，新增 `standaloneToolPages`（`/api-finder`, priority 0.8, weekly） |
| `app/tools/[tool]/page.tsx` | T1 | 删 1 行 import + 删 `{tool === "free-ai-api-finder" ? <FreeAiApiFinderStaticIndex /> : null}`（该路由已 308，属死代码） |
| `components/layout/navbar.tsx` | T1 | 加 `aria-current="page"`（`href === '/'+selectedLayout` 时）；**高亮 class 逻辑不动** |
| `components/layout/mobile-nav.tsx` | T1 | 加 `aria-current="page"` + 当前项 `text-primary` |
| `components/tools/FreeAiApiFinderTool.tsx` | **T2** | QA ①（4 个布尔筛选用 `Switch`）②（flag 徽章改语义 token）④（Tab 感知的 placeholder/hint）⑤（`formatContext`）⑥（首帧 `Skeleton`）；保留 `<article>`（见 §3.5） |
| `lib/free-ai-apis.ts` | T2 | 新增纯函数 `formatContext(n)`（`1,050,000 → 1.05M`） |
| `styles/globals.css` | T2 | `:root` / `.dark` 各加 `--warning` / `--warning-surface` / `--warning-border` / `--info` / `--info-surface` / `--info-border` |
| `tailwind.config.ts` | T2 | `extend.colors` 加 `warning` / `info`（含 `surface` / `border` 子键） |
| `scripts/sync-content-lastmod.mjs` | **T4** | `PATH_RE` 白名单加 `api-finder`（**N2，必做**） |
| `scripts/audit-schema.mjs` | T4 | `EXPECTED` 补 1 条 `/api-finder`（`required: ["SoftwareApplication"]`，其余 `recommended`） |
| `data/ledger-snapshot.json` | T4 | 动作 `2026-12-17-free-ai-api-finder` 的 `target`：`/tools/free-ai-api-finder` → `/api-finder` |
| `data/content-lastmod.json` | T4 | 由 `npm run sync:lastmod` **重新生成**（勿手改）：URL 键变成 `https://craftisle.com/api-finder` |
| `lib/tools.ts` | T4 | 去掉 description 里 `Data snapshot: 2026-12-10 · 89 providers · 504 models` 这句易漂移硬编码（V8） |
| `../growth-ledger.json`（仓库外 canonical） | T4（主理人执行） | 同一 action 的 `target` 改为 `/api-finder`，命令见 §3.6 |
| `.github/workflows/sync-data.yml` | T3 | 新增 job 9 `notify-failure`（`needs` 8 个 job + `if: failure()` + `permissions: issues: write, contents: read`） |
| `.github/workflows/seo-cron.yml` | T3 | 同上（`needs: [ping]`） |

---

## 3. 关键实现 spec

### 3.1 路由与注册（要求 A）

#### 3.1.1 最终结论

| 决策点 | 结论 | 依据 |
| --- | --- | --- |
| 独立路由 | **`/api-finder`**（`app/(marketing)/api-finder/page.tsx`） | ① 单段顶层路由，与「上方导航栏单独一项」语义一致；② `useSelectedLayoutSegment()` 直接返回 `"api-finder"` ⇒ 现有高亮公式天然命中（N5）；③ 短、可记忆、与 nav 标签同形；④ 不与 `app/api`（API 路由）冲突——`/api` 与 `/api-finder` 是不同 segment；⑤ 放在 `(marketing)` 路由组下 ⇒ 自动获得 `NavBar + NavMobile + SiteFooter`，**不会**继承 `app/tools/layout.tsx` 的 `ToolsSidebar` 与工具面包屑（这正是要「不挂在 tool 里」的另一半） |
| `toolMeta` 条目 | **保留** `toolMeta["free-ai-api-finder"]` 与 `componentLoaders` 注册 | 保留 ⇒ `BASELINE` 仍 190、入链仍有效、`audit:pages` 四方对齐仍闭合、`FreeAiApiFinderTool.tsx` 不会被判成「现成代码没接上」的孤儿组件（P1）。删条目反而要同时撤 BASELINE/入链/loader，并新增 2 条 P1 告警 —— 净增工作量、净增噪音 |
| 旧链接 | `next.config.js` `redirects()`：`/tools/free-ai-api-finder` → `/api-finder`，`permanent: true` | Next.js 的 `redirects()` 在 filesystem 路由**之前**求值，会覆盖 `generateStaticParams` 生成的那张页；仓库现有 18 条同款 redirect 作为范式。**注意 `permanent: true` 输出的是 308 而非 301**（Next 只支持 307/308）——Google 对 308 与 301 等价处理，为与现有 18 条保持一致不改写法，请勿「顺手改成 301」（做不到，除非引入 middleware） |
| `/tools/free-ai-api-finder` 那张预渲染页 | 仍在构建产物里（`generateStaticParams` 未改），但永不对外服务；`app/tools/[tool]/page.tsx` 里的 `StaticIndex` 条件渲染随之删除 | 删掉 2 行死代码；`toolMeta` 条目保留是门禁需要，不是页面需要 |
| `/tools` 列表页仍会出现该工具卡 | **保留**（点击 → 308 → `/api-finder`） | ① 卡片的 href 由 `toolMeta` 自动派生，摘掉要额外过滤；② 这条内链对新页面是**正向**的（发现路径 + 权重传递）；③ 用户要的是「别挂在 tool 路由下」，不是「从工具库消失」。若主理人日后想从 `/tools` 网格里隐藏，改 `app/tools/page.tsx:43` 的 `Object.keys(toolMeta)` 加 1 行过滤即可，不影响门禁 |
| `ToolLoader` 还用不用 | **`/api-finder` 不用**（直接 `import FreeAiApiFinderTool`）；`componentLoaders` 里的注册**保留** | 直接 import：① 页面本体就是工具，无需「按需懒加载 / 坏组件隔离」；② SSR 首帧就有真实 DOM 结构，不再是 `ToolLoader` 那句空洞的 `Loading...` 二次跳动（QA §E⑥ 的根因）；③ 去掉一层 `useEffect` 动态 import 就少一次瀑布。保留注册：门禁对齐 + 兜底（若 redirect 被误删，`/tools/...` 仍能渲染交互区） |

#### 3.1.2 `next.config.js` 改动（精确）

在 `async redirects()` 数组**末尾**（`batch-background-remover` 那条之后）追加：

```js
    // ★ 2026-12-17：Free AI API Finder 升为顶层独立页 /api-finder（上方导航栏独立一项）。
    //   旧 URL 用 308 收口，避免已索引/GSC 已抓路径 404。
    //   ⚠️ 不要删 toolMeta["free-ai-api-finder"]：它仍在库里供 /tools 列表、relatedTools 入链
    //   与 audit:pages 四方对齐使用；这里只是把「对外 URL」搬走。
    { source: "/tools/free-ai-api-finder", destination: "/api-finder", permanent: true },
```

> `permanent: true` ⇒ **308**。Next.js 不支持在 `redirects()` 里输出 301；308 与 301 在搜索语义上等价（都是永久、可传递权重）。

#### 3.1.3 `lib/tool-seo.ts` 改动（单一事实源 + 可复用 JSON-LD）

```ts
const SITE = "https://craftisle.com";   // 已存在
export const toolUrl = (toolId: string) => `${SITE}/tools/${toolId}`;   // 已存在，勿改语义

/**
 * 独立顶层路由的工具（不挂在 /tools 下，导航栏单独一项）。
 * 键 = toolMeta id，值 = 站内路径。
 * 用途：app/sitemap.ts 用它 (a) 把 /tools/<id> 从 sitemap 排除，(b) 收独立 URL；
 *      app/(marketing)/api-finder/page.tsx 用它拼 canonical 与 JSON-LD url。
 * ⚠️ next.config.js 的 redirects() 里有一条手写的对应 308（CJS 无法 import 本模块），改这里要同步改那里。
 */
export const STANDALONE_TOOL_PATHS: Record<string, string> = {
  "free-ai-api-finder": "/api-finder",
};
export const standaloneToolUrl = (toolId: string): string =>
  `${SITE}${STANDALONE_TOOL_PATHS[toolId] ?? `/tools/${toolId}`}`;

/** JSON-LD 核心构建器：URL 与面包屑由调用方给，其余字段全部从 toolMeta 派生。 */
export function buildAppJsonLd(opts: {
  url: string;
  meta: ToolMeta;
  breadcrumb: { name: string; path: string }[];
}): Record<string, unknown>;
// 实现 = 现有 buildToolJsonLd 的函数体，只把 `url` 与 breadcrumb 数组改成参数；
// SoftwareApplication/WebApplication + offers + author + publisher + inLanguage +
// isAccessibleForFree + breadcrumb(buildBreadcrumbJsonLd(trail)) 一字不改；
// meta.faq 非空 ⇒ 挂 mainEntity(FAQPage)；meta.howToUse 非空 ⇒ 挂 tutorial(HowTo)。

/** 对外签名不变，供 app/tools/[tool]/page.tsx 与 8 个静态工具页继续调用。 */
export function buildToolJsonLd(toolId: string, meta: ToolMeta): Record<string, unknown> {
  return buildAppJsonLd({
    url: toolUrl(toolId),
    meta,
    breadcrumb: [
      { name: "Home", path: "/" },
      { name: "Tools", path: "/tools" },
      {
        name: meta.category,
        path: getToolCategorySlug(meta.category) === "other"
          ? "/tools?category=other"
          : `/l/${getToolCategorySlug(meta.category)}-tools`,
      },
      { name: meta.title, path: `/tools/${toolId}` },
    ],
  });
}
```

> 兼容性：`audit:schema.mjs` 是从**文件**里收集 `"@type"` 字面量（`typeHelpers.file = lib/tool-seo.ts`），重构后所有字面量仍在同一文件内 ⇒ `app/tools/[tool]` 那条 recommended 检查不会变红。

#### 3.1.4 `app/sitemap.ts` 改动（精确）

```ts
import { STANDALONE_TOOL_PATHS } from "@/lib/tool-seo";
// ...
  // 独立顶层路由的工具（见 lib/tool-seo.ts STANDALONE_TOOL_PATHS）。
  // 它们的 /tools/<id> 在 next.config.js 里被 308 到独立路由 ⇒ **不能**进 sitemap：
  // GSC 会把「sitemap 里的 308 源 URL」判成 Page with redirect，纯浪费抓取预算。
  const standaloneIds = new Set(Object.keys(STANDALONE_TOOL_PATHS));
  const standaloneToolPages = Object.entries(STANDALONE_TOOL_PATHS).map(([, path]) => ({
    url: `${baseUrl}${path}`,
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  const toolPages = Object.keys(toolMeta)
    .filter((id) => !standaloneIds.has(id))
    .map((id) => ({
      url: `${baseUrl}/tools/${id}`,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    }));
```

并把 `...standaloneToolPages,` 加进 `allEntries`（放在 `...toolPages,` 之后即可）。出口的 `withLastmod()` 会自动给 `/api-finder` 补真实日期（只要台账登记了它，见 §3.6）。

#### 3.1.5 新页面骨架（`app/(marketing)/api-finder/page.tsx`）

```tsx
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { toolMeta } from "@/lib/tools";
import { constructMetadata } from "@/lib/utils";
import {
  STANDALONE_TOOL_PATHS,
  buildAppJsonLd,
  standaloneToolUrl,
} from "@/lib/tool-seo";
import { Badge } from "@/components/ui/badge";
import FreeAiApiFinderTool from "@/components/tools/FreeAiApiFinderTool";
import FreeAiApiFinderStaticIndex from "@/components/tools/FreeAiApiFinderStaticIndex";
import ToolDetailSections from "@/components/tools/ToolDetailSections";

const TOOL_ID = "free-ai-api-finder";
const PATH = STANDALONE_TOOL_PATHS[TOOL_ID];   // "/api-finder"
const meta = toolMeta[TOOL_ID];

export const metadata: Metadata = constructMetadata({
  title: meta.seoTitle || meta.title,
  description: meta.seoDesc || meta.desc,
  keywords: meta.seoKeywords,
  canonical: standaloneToolUrl(TOOL_ID),       // ← 必须显式传：不传既无 canonical 又让 og:url 回退首页
});

export default function ApiFinderPage() {
  const jsonLd = buildAppJsonLd({
    url: standaloneToolUrl(TOOL_ID),
    meta,
    breadcrumb: [
      { name: "Home", path: "/" },
      { name: "API Finder", path: PATH },
    ],
  });

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-8">
      <script type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm text-muted-foreground">
        <Link href="/" className="hover:text-foreground">Home</Link>
        <ChevronRight className="h-3 w-3" aria-hidden="true" />
        <span className="font-medium text-foreground">API Finder</span>
      </nav>

      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-2xl" aria-hidden="true">{meta.icon}</span>
          <h1 className="text-2xl font-bold">{meta.title}</h1>
          {meta.badge ? <Badge variant="secondary" className="text-xs">{meta.badge}</Badge> : null}
        </div>

        {/* Quick Answer（GEO 区块）—— 取代 ToolDetailLayout 的同位区块：
            它给所有工具硬拼「your files never leave your device」，对目录页是错的（N4）。 */}
        <div className="rounded-r-lg border-l-4 border-primary/40 bg-muted/40 p-4">
          <h2 className="mb-1 text-base font-semibold">What is {meta.title}? (Quick Answer)</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            A filterable directory of free-tier AI API providers and their published models.
            Filter by card / phone / account requirements, OpenAI or Anthropic compatibility,
            model type, vision support and context window, then copy a starter snippet.
            Free, no sign-up, runs entirely in your browser — this is an index, not a service provider.
          </p>
        </div>

        <p className="max-w-2xl text-muted-foreground">{meta.desc}</p>
        <p className="text-sm text-muted-foreground">By Craftisle Team</p>
      </header>

      {/* 交互区：直接 import（client 组件，SSR 出壳 + 首帧 Skeleton，见 T2 ⑥） */}
      <FreeAiApiFinderTool />

      {/* SSR 名录块：89 个 provider 名进 HTML（server 组件，勿加 "use client"） */}
      <FreeAiApiFinderStaticIndex />

      {/* 正文：description / howToUse / useCases / FAQ / relatedTools —— 复用，勿复制文案 */}
      <ToolDetailSections toolId={TOOL_ID} />
    </div>
  );
}
```

> **注意**：`<script type="application/ld+json">` 只放这**一处**。`ToolDetailLayout` 内部那份 FAQPage 脚本在这里不存在（我们没走它），所以不会出现双份 FAQPage。
> `ToolDetailSections` 自带 `mx-auto max-w-5xl px-4`，嵌在我们的 `max-w-5xl px-4` 里会多一层内边距——可接受，**不要**去改共享组件。

#### 3.1.6 调用时序

```mermaid
sequenceDiagram
    participant U as 浏览器/爬虫
    participant NX as next.config redirects()
    participant P as app/(marketing)/api-finder/page.tsx (server)
    participant T as FreeAiApiFinderTool (client)
    participant S as FreeAiApiFinderStaticIndex (server)
    participant D as ToolDetailSections (client,SSR)

    U->>NX: GET /tools/free-ai-api-finder
    NX-->>U: 308 → /api-finder
    U->>P: GET /api-finder?proto=anthropic
    P->>P: buildAppJsonLd(url=/api-finder, 2 级面包屑)
    P->>S: SSR 渲染（构建期 import providers.json）
    S-->>P: HTML 含 89 个 provider 名 + 免责 + 署名
    P->>T: SSR 首帧（hydrated=false）
    T-->>P: SnapshotBar + Skeleton 骨架 + 合规 footer
    P->>D: SSR 渲染 description/howToUse/useCases/FAQ/related
    P-->>U: 完整 HTML（canonical=…/api-finder, JSON-LD SoftwareApplication+FAQPage+HowTo）
    Note over U,T: hydration
    U->>T: useEffect → parseFinderState(location.search) / setHydrated(true)
    T-->>U: FilterBar + Tabs + 卡片（?proto=anthropic ⇒ 10 providers）
```

### 3.2 导航与高亮（要求 A 的导航部分）

| 位置 | 改动 |
| --- | --- |
| `config/marketing.ts` | 在 `Tools` 之后插入 `{ title: "API Finder", href: "/api-finder" }`（`mainNav` 变 7 项，两个 layout 自动生效） |
| `navbar.tsx` | map 内新增 `const isActive = item.href === \`/${selectedLayout}\`;` 并在 `<Link>` 上加 `aria-current={isActive ? "page" : undefined}`。**视觉高亮的 `item.href.startsWith('/'+selectedLayout)` 三处条件保持原样不动**（含 hover 滑条那条），避免影响 190 个工具页 |
| `mobile-nav.tsx` | `<Link>` 加 `aria-current={href === \`/${selectedLayout}\` ? "page" : undefined}` 与 `href === ... ? "text-primary" : ""`（该文件此前完全没有当前项指示，属于顺手补的 a11y 缺口） |

**高亮语义核对（结论：成立，无需改判定逻辑）**

| 当前 URL | `selectedLayout` | 命中项 | 说明 |
| --- | --- | --- | --- |
| `/api-finder` | `api-finder` | **API Finder** | `/api-finder`.startsWith(`/api-finder`) ✅，其余 6 项均不命中 |
| `/api-finder?proto=anthropic` | `api-finder` | API Finder | query 不影响 segment |
| `/tools`, `/tools/bash` | `tools` | Tools（不含 API Finder） | 互不干扰 |
| `/`（首页） | `null` | 无 | 既有行为，本轮不改（Home 项在首页不高亮是仓库既有事实） |
| `/directory/...` | `directory` | Directory | 不变 |

> ⚠️ 已知既有视觉风险（P2，非本轮引入）：`md`（768px）档位下 7 个导航项 + logo + 右侧按钮会略挤，6 项时其实已接近临界。若上线后视觉溢出，最小改动是把 `navbar.tsx:65` 的 `px-3` 调成 `px-2`（单行），**不要**改 `hidden md:flex` 断点。

### 3.3 失败通知（要求 B）

#### 3.3.1 为什么用 Issue 而不是 Actions 默认邮件

GitHub Actions 的失败通知是「按人」的：schedule 触发的失败只发给**最后修改该 workflow 文件的人**，`workflow_dispatch` 发给触发者，且取决于该用户自己的通知偏好；团队其他人零信息，也没有任何可检索的历史。Issue 通道的差别：仓库内持久留痕、带 label 可订阅/筛选、有 `open → close` 的修复语义（关掉 = 修好了）、正文自带 run 链接、可被搜索与回顾。仓库已有两次「管道静默断 4~5 周无人发现」（DEBT-24 / DEBT-27，见 `seo-cron.yml` 注释），属同一类盲区。

#### 3.3.2 `.github/actions/notify-ci-failure/action.yml`（全文，照抄）

```yaml
name: "Notify CI failure"
description: >-
  Open a GitHub Issue when the calling workflow fails, or append a comment to the
  already-open issue for the same workflow (dedup by workflow file name).
  Requires `issues: write`, plus `contents: read` because this composite action
  itself has to be checked out.

inputs:
  workflow-file:
    description: "Workflow file name, e.g. sync-data.yml"
    required: true
  needs-json:
    description: "Pass ${{ toJSON(needs) }} from the calling job so failed jobs can be listed"
    required: false
    default: "{}"
  hint:
    description: "Workflow-specific triage hint appended to the issue body"
    required: false
    default: ""

runs:
  using: composite
  steps:
    - name: Upsert ci-failure issue
      shell: bash
      env:
        GH_TOKEN: ${{ github.token }}
        REPO: ${{ github.repository }}
        WORKFLOW_NAME: ${{ github.workflow }}
        WORKFLOW_FILE: ${{ inputs.workflow-file }}
        NEEDS_JSON: ${{ inputs.needs-json }}
        HINT: ${{ inputs.hint }}
        RUN_ID: ${{ github.run_id }}
        RUN_ATTEMPT: ${{ github.run_attempt }}
        EVENT_NAME: ${{ github.event_name }}
        EVENT_SCHEDULE: ${{ github.event.schedule }}
        ACTOR: ${{ github.actor }}
        SERVER_URL: ${{ github.server_url }}
        REF_NAME: ${{ github.ref_name }}
      run: |
        set -euo pipefail
        RUN_URL="${SERVER_URL}/${REPO}/actions/runs/${RUN_ID}"
        NOW="$(date -u +'%Y-%m-%dT%H:%M:%SZ')"

        TRIGGER="${EVENT_NAME}"
        if [ -n "${EVENT_SCHEDULE:-}" ]; then TRIGGER="${EVENT_NAME} (cron ${EVENT_SCHEDULE})"; fi

        # ① label 必须先建：label 不存在时 `gh issue list --label ci-failure` 会直接报错，
        #    配 `set -e` 会让整条通知静默死掉。`--force` 幂等（存在则更新颜色/描述）。
        gh label create ci-failure --repo "$REPO" --color B60205 \
          --description "Automated CI failure report — close after fixing" --force \
          >/dev/null 2>&1 || echo "::warning::无法创建/更新 label ci-failure（继续）"

        # ② 非 success 的 job 清单（failed / skipped 都列，skipped 通常是被上游拖累）
        JOBS="$(printf '%s' "$NEEDS_JSON" | jq -r '
          to_entries
          | map(select(.value.result != null and .value.result != "success"))
          | if length == 0 then "- (needs 中无 failed/skipped job，请直接看 run 日志)"
            else (.[] | "- `\(.key)` → **\(.value.result)**") end' 2>/dev/null \
          || echo '- (needs 解析失败，请直接看 run 日志)')"

        # ③ 正文（用 printf 拼，避免 heredoc 在 YAML 块标量里的缩进坑）
        BODY="$(printf '%s\n' \
          '## CI failure' \
          '' \
          '| 字段 | 值 |' \
          '| --- | --- |' \
          "| Workflow | \`${WORKFLOW_NAME}\` · \`${WORKFLOW_FILE}\` |" \
          "| Run | [#${RUN_ID}](${RUN_URL}) · attempt ${RUN_ATTEMPT} |" \
          "| Trigger | ${TRIGGER} |" \
          "| Actor / Ref | \`${ACTOR}\` · \`${REF_NAME}\` |" \
          "| 报告生成时间 (UTC) | ${NOW} |" \
          '' \
          '### 未成功的 job（failed / skipped）' \
          "${JOBS}" \
          '' \
          '### 排查入口' \
          "- Run 日志与重跑：${RUN_URL}" \
          '- 这类 job 的失败通常是**故意的**：脚本一律 `exit 1` 且**零写入**，旧数据仍在线上，页面不会白屏，只是当日不更新。' \
          "${HINT}" \
          '' \
          '---' \
          '<sub>由 `.github/actions/notify-ci-failure` 自动生成。修好后请关闭本 issue；下一次失败会重新开一条新 issue。</sub>')"

        # ④ 防重复：按 workflow 文件名在既有 open issue 里找同一管道
        TITLE="[ci-failure] ${WORKFLOW_NAME} (${WORKFLOW_FILE}) failed — run ${RUN_ID}"
        SEARCH="${WORKFLOW_FILE}"

        EXISTING="$(gh issue list --repo "$REPO" --state open --label ci-failure \
          --search "${SEARCH} in:title" --limit 5 --json number \
          --jq '.[0].number // empty')"

        if [ -n "$EXISTING" ]; then
          gh issue comment "$EXISTING" --repo "$REPO" --body "$BODY"
          echo "✅ 已追加到既有 ci-failure issue #${EXISTING}（同一 workflow 已有未关闭工单）"
        else
          gh issue create --repo "$REPO" --title "$TITLE" --body "$BODY" --label ci-failure
          echo "✅ 已新建 ci-failure issue：${TITLE}"
        fi
```

设计要点：**标题含 workflow 名 + 文件名 + run id**（满足「标题含 workflow + run id」），**去重键只用文件名**（`sync-data.yml in:title`），所以「首条开新 issue、后续同管道失败评论追加」成立；`gh` CLI 在 `ubuntu-latest` 运行器上**预装**，无需 `setup-node`/安装步骤；`jq` 同为预装；`--jq '.[0].number // empty'` 无结果时输出空串（配合 `set -u` 安全）。

#### 3.3.3 `sync-data.yml` 新增 job（精确，放在 `push-all` 之后成为 job 9）

```yaml
  # ── Job 9: 失败告警（2026-12-17 新增）──────────────────────────────
  # 覆盖：任一上游 job 失败（含 sync-free-ai-apis 的骤降硬闸，见 QA 遗留 #3）。
  # 为什么不用 Actions 默认邮件：schedule 触发的失败只发给「最后修改该 workflow 的人」，
  # 团队其他人零信息、无历史痕迹；Issue 有 label / 有 open-close 语义 / 可搜索可订阅。
  # 为什么不接 generate-content.yml：那边 job 级 continue-on-error: true，
  # 失败不会让 run 变红 ⇒ if: failure() 永不触发（接上去是死代码）。
  notify-failure:
    runs-on: ubuntu-latest
    needs:
      - sync-fmhy
      - update-stars
      - build-home-blocks
      - update-alternatives
      - update-awesome
      - sync-free-ai-apis
      - update-producthunt
      - push-all
    if: failure()
    permissions:
      issues: write     # 开 / 评论 issue
      contents: read    # 仅用于 checkout 仓库内的 composite action
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
        with:
          sparse-checkout: .github/actions
      - uses: ./.github/actions/notify-ci-failure
        with:
          workflow-file: sync-data.yml
          needs-json: ${{ toJSON(needs) }}
          hint: |
            - `sync-free-ai-apis` 失败时先在日志里搜关键词：`sudden drop` = 骤降硬闸；`ERROR:` = 上游不可达 / 校验硬失败。
            - 骤降意味着上游可能真的删库：先去 https://github.com/RitOnchain/awesome-free-ai-apis 核对，
              再决定「接受新基线」还是「临时下调 `FREE_API_DROP_GUARD`」。**不要**改脚本绕过闸门。
```

要点：
- `needs` 必须把 8 个 job 全列上（`push-all` 会被跳，但它也是失败链的一环；`if: failure()` 在「有 job 失败」时为真，被 skip 的 job 不影响判断）。
- `permissions` 是**job 级覆盖**，会顶掉 workflow 顶部的 `contents: write` —— 这是想要的最小权限。注意 **`contents: read` 不能省**，否则 `actions/checkout` 拿不到仓库、本地 composite action 无法加载。
- 若 `sparse-checkout: .github/actions` 在运行器上报错（cone 模式异常），退路是 `sparse-checkout: .github` 或直接不写 `with:`（全量 checkout）。
- `toJSON(needs)` 只能在**有 `needs:` 的 job** 的 step 里用；本 job 满足。

#### 3.3.4 覆盖范围判断（明确结论）

| workflow | 是否接告警 | 理由 |
| --- | --- | --- |
| `sync-data.yml` | **接（P0）** | 每日数据管道 + 骤降硬闸，最需要人来看；也是 QA 遗留 #3 的落点 |
| `seo-cron.yml` | **接（P1，同一任务内做）** | 该文件里有 6 个阻断门禁 + 云端 cron 触发；历史上静默断过 4 天（DEBT-27）与 5 周（DEBT-24）。假日志 `permissions: {}`，job 级 `issues: write` 覆盖即可 |
| `generate-content.yml` | **不接** | job 级 `continue-on-error: true`（N6）⇒ `if: failure()` 永不触发，接上是死代码。要覆盖必须先摘掉 `continue-on-error`（行为变更，另议） |

`seo-cron.yml` 的 job（照抄，放 `ping` 之后）：

```yaml
  notify-failure:
    runs-on: ubuntu-latest
    needs: [ping]
    if: failure()
    permissions:
      issues: write
      contents: read
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
        with:
          sparse-checkout: .github/actions
      - uses: ./.github/actions/notify-ci-failure
        with:
          workflow-file: seo-cron.yml
          needs-json: ${{ toJSON(needs) }}
          hint: |
            - `ping` 的阻断步骤：`validate:data` / `audit:pages` / `audit:sitemap|related|overrides|schema|handwritten` /
              `audit:word-count` / `audit:types` / `check:lastmod` / 触发 `pull-gsc-data`·`pull-trends`。
            - 本管道曾静默断过 4 天与 5 周（DEBT-24 / DEBT-27）——看到这条 issue 请当天处理。
```

```mermaid
flowchart TD
    A["cron 0 18 * * *<br/>或 workflow_dispatch"] --> B["sync-data.yml<br/>job 1..8"]
    B -->|"任一 job 失败<br/>(含骤降硬闸 exit 1)"| C["notify-failure<br/>if: failure()<br/>permissions: issues:write + contents:read"]
    C --> D["actions/checkout@v4<br/>sparse-checkout .github/actions"]
    D --> E["gh label create ci-failure --force<br/>(先建 label，否则 gh issue list 会报错)"]
    E --> F["jq 解析 toJSON(needs)<br/>列出 failed / skipped job"]
    F --> G{"gh issue list --state open<br/>--label ci-failure<br/>--search 'sync-data.yml in:title'"}
    G -->|"已有 open issue"| H["gh issue comment<br/>追加本次 run（不新建）"]
    G -->|"无"| I["gh issue create<br/>标题含 workflow + run id<br/>label=ci-failure"]
    H --> J["值班人在 Issue 里看到<br/>run 链接 → 日志 → 修好 → 关 issue"]
    I --> J
    B -->|"全部成功"| K["notify-failure 被 skip<br/>零噪音"]
```

### 3.4 QA §E 六条修法（要求 C）

#### ① 筛选开关 a11y（Switch 而非 aria-pressed）

**结论：4 个布尔筛选换成 `Switch`；tier / protocol 保持 `aria-pressed` 切换按钮（它们的语义本来就是 toggle button）。**

```tsx
import { useId } from "react";
import { Switch } from "@/components/ui/switch";

/** 布尔筛选：Switch + <label htmlFor>，读屏播报「复选框/开关，已开启」，不再是「按钮已按下」。 */
function SwitchFilter({ checked, onChange, children }: {
  checked: boolean; onChange: (v: boolean) => void; children: string;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-2 rounded-lg border bg-muted/30 px-3 py-1.5">
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
      <label htmlFor={id} className="cursor-pointer select-none text-sm">{children}</label>
    </div>
  );
}
```

替换点：`No card` / `No phone` / `No account` / `Vision only` 四处 `ToggleChip` → `SwitchFilter`（状态翻转逻辑不变：`onChange={(v) => update({ noCard: v })}`）。
补两处 `role="group"`：Free type 那一行 `<div role="group" aria-label="Free type">`、Protocol 那一行 `<div role="group" aria-label="Protocol">`，让 `aria-pressed` 按钮有组语境。

#### ② flag 徽章语义 token（不再硬编码 amber / sky）

`styles/globals.css`：

```css
    /* :root（浅色）—— 语义状态色，替代组件里硬编码的 amber/sky 色阶 */
    --warning: 32 95% 34%;              /* 深琥珀文字，浅底对比度 ≥ 4.5:1 */
    --warning-surface: 45 93% 94%;
    --warning-border: 40 90% 72%;
    --info: 205 88% 32%;                /* 深天蓝文字 */
    --info-surface: 205 92% 96%;
    --info-border: 205 85% 74%;
```

```css
    /* .dark —— 同义反转 */
    --warning: 43 96% 68%;
    --warning-surface: 32 60% 14%;
    --warning-border: 35 55% 32%;
    --info: 205 90% 76%;
    --info-surface: 205 55% 14%;
    --info-border: 205 50% 34%;
```

`tailwind.config.ts` 的 `theme.extend.colors`（与 `destructive` 并列，纯新增，不动既有键）：

```ts
        warning: {
          DEFAULT: "hsl(var(--warning))",
          surface: "hsl(var(--warning-surface))",
          border: "hsl(var(--warning-border))",
        },
        info: {
          DEFAULT: "hsl(var(--info))",
          surface: "hsl(var(--info-surface))",
          border: "hsl(var(--info-border))",
        },
```

组件侧两处替换：

```tsx
// badgeForFlag()
const className = info.tone === "warn"
  ? "border-warning-border bg-warning-surface text-warning"
  : "border-info-border bg-info-surface text-info";

// SnapshotBar 的 >90 天过期横幅
className="flex items-start gap-2 rounded-xl border border-warning-border bg-warning-surface p-3 text-sm text-warning"
```

**验收用 grep**：`grep -c "amber\|sky-" components/tools/FreeAiApiFinderTool.tsx` 必须为 **0**。

#### ④ Providers Tab 搜索不匹配模型名 → 明确提示（不改行为）

`FilterBar` 已经拿到 `state`（含 `state.tab`），改 3 处即可：

```tsx
<Input
  aria-label={state.tab === "providers" ? "Search providers" : "Search models and families"}
  placeholder={state.tab === "providers"
    ? "Provider name, id or website…"
    : "Model, family or id…"}
  ... />
{state.tab === "providers" ? (
  <p className="mt-1 text-xs text-muted-foreground">
    Providers search covers provider name, id and website. Model names are searchable on the Models tab.
  </p>
) : null}
```

> 为什么改提示而不改匹配逻辑：`filterProviders` 的语义（按 provider 维度过滤）是 v1 设计的一部分，扩到模型名会让「Providers 结果数」与「Models 结果数」互相污染，且要改 40 条纯函数断言覆盖的行为。提示是成本最低且语义正确的解。

#### ⑤ context 显示 `1,050K` → `1.05M`

`lib/free-ai-apis.ts` 新增纯函数（可单测、无副作用）：

```ts
/** 1000 → "1K"；128000 → "128K"；1000000 → "1M"；1050000 → "1.05M"；null/非法 → "—" */
const trimZeros = (n: number) => n.toFixed(2).replace(/\.?0+$/, "");
export function formatContext(context: number | null | undefined): string {
  if (context == null || !Number.isFinite(context) || context <= 0) return "—";
  if (context >= 1_000_000) return `${trimZeros(context / 1_000_000)}M`;
  if (context >= 1_000) return `${trimZeros(context / 1_000)}K`;
  return String(context);
}
```

组件里两处替换（**输出与旧实现保持一致的空值行为**）：
- 家族行徽章：`{formatContext(group.maxContext)} ctx`（`null` → `— ctx`，与旧代码逐字相同）
- 模型行：`{formatContext(model.context)}`（`null` → `—`，同上）

> 决定：`1,050,000` 显示 **`1.05M`** 而不是 `1M`（不四舍五入丢掉信息），`1,000,000` 显示 `1M`（无冗余尾零）。这满足「用 M 缩写」的诉求且不虚报容量。

#### ⑥ CSR 首帧加 Skeleton

```tsx
import { Skeleton } from "@/components/ui/skeleton";

function FinderSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <span className="sr-only">Loading the finder…</span>
      <Skeleton className="h-24 w-full rounded-xl" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-10 w-56 rounded-lg" />
        <Skeleton className="h-4 w-40" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-56 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}
```

主组件返回体改成「静态的始终渲染、交互的 hydration 后再上」：

```tsx
    <TooltipProvider delayDuration={250}>
      <div className="space-y-6">
        <SnapshotBar />                          {/* 纯静态 meta，SSR 直接输出 */}
        {hydrated ? (
          <>
            <FilterBar state={state} update={update} onClear={clearAll} />
            <Tabs ...>…</Tabs>
          </>
        ) : (
          <FinderSkeleton />
        )}
        <ComplianceFooter />                     {/* 纯静态，SSR 也输出 → 合规文本进 HTML */}
      </div>
      <ProviderDrawer ... />
    </TooltipProvider>
```

> `hydrated` 已在现有 mount effect 里 `setHydrated(true)`，**不需要新增 state**。这也顺带解决了深链 `?proto=anthropic` 时「先 SSR 出 89 张卡再瞬间塌成 10 张」的布局跳动（旧 `ToolLoader` 用一句 `Loading...` 掩盖，现在是骨架）。

### 3.5 QA §E③「卡片用 Card 原语而非 article」—— 评估后**不改**（含反证）

**结论：保留 `<article className="flex h-full flex-col rounded-xl border bg-card p-4 transition hover:shadow-md">`。**

三条硬证据（N1）：

1. `components/ui/card.tsx:14` 的默认 class 是 `rounded-2xl border border-white/20 bg-white/70 shadow-lg shadow-black/5 backdrop-blur-xl`——它是**玻璃拟态**卡，不是 shadcn 朴素卡。仓库里确实有 **113 个文件**在用它（`grep -rl 'from "@/components/ui/card"' components app | wc -l` = 113），但那些都是「一页 1~3 张」的单面板包装；本页 Providers Tab 最多同时渲染 **89 张** ⇒ 89 层 `backdrop-blur-xl`，长列表滚动会掉帧。而且本页其余面用的是无模糊 token 面（`ToolDetailSections` 的 `rounded-xl bg-muted/30`、Sheet 内 `rounded-lg bg-muted/30`），一屏混两套质感，是对 v1 已上线观感（QA 评 8/10）的设计语言跳变。
2. `components/ui/card.tsx:27` 有一层固定 `<div className="relative p-5 sm:p-6">` 内壳，**不接收 className、不继承 `h-full`** ⇒ 卡片根上的 `flex h-full flex-col` 与内容区 `mt-auto`（把 `Get key / Copy / Details` 按钮组压到底部对齐）全部失效，两列卡片高度不一致时按钮会错位。
3. 要让它成立就必须改 `components/ui/card.tsx`（加 `padded` / `innerClassName`），而该文件被 **113 个文件**引用（`QrScannerTool`、`HashTool`、`CurlToCodeTool`、`JwtDecoderTool`… 覆盖绝大多数工具组件）⇒ 为一个页面的观感去动全站共享原语，风险/收益不成立。

补充：`<article>` 对「一个 provider 条目」是**语义正确**的元素（自我包含的独立内容单元），比 `div` 更贴切。
如果主理人坚持「必须用原语」，唯一低风险路径是给 `card.tsx` 增补可选 prop（`padded?: boolean`、`innerClassName?: string`，默认值保持现状 ⇒ 113 个在用文件零变化），再让 provider 卡传 `padded={false} innerClassName="flex h-full flex-col p-4"`。**本轮不做**，作为备选登记（§7）。

### 3.6 QA 遗留 #2：canonical 台账 `../growth-ledger.json`

本机 `../growth-ledger.json` 不存在（`check:lastmod` 会打印「⚠ 本环境无外部台账，只校验镜像↔映射」），所以本机只能改**镜像**。但镜像被下次「在含 canonical 的机器上跑 `sync:lastmod`」覆盖，**必须同步补登 canonical**，否则 `/api-finder` 的 lastmod 会静默消失。

**本机（T4 内执行）**

```bash
# 1) 改镜像里那条 action 的 target
#    （只改 target，id/date 保持，仍是 2026-12-17 上线动作）
node -e '
const fs=require("fs"); const p="data/ledger-snapshot.json";
const j=JSON.parse(fs.readFileSync(p,"utf8"));
const a=(j.actions||[]).find(x=>x.id==="2026-12-17-free-ai-api-finder");
if(!a) throw new Error("action not found");
a.target="/api-finder";
fs.writeFileSync(p, JSON.stringify(j,null,2)+"\n");
console.log("mirror updated:", a);'
# 2) 重生成映射（勿手改 data/content-lastmod.json）
npm run sync:lastmod && npm run check:lastmod
```

**有台账的机器（主理人补登，一次性）**

```bash
# 仓库根的上一级目录
node -e '
const fs=require("fs"); const p="../growth-ledger.json";
const j=JSON.parse(fs.readFileSync(p,"utf8"));
const a=(j.actions||[]).find(x=>x.id==="2026-12-17-free-ai-api-finder");
if(!a) throw new Error("action not found — 需新增 {id,date,target}");
a.target="/api-finder";
fs.writeFileSync(p, JSON.stringify(j,null,2)+"\n");
console.log("canonical updated:", a);'
cd craftisle-app && npm run sync:lastmod && npm run check:lastmod
git add data/ledger-snapshot.json data/content-lastmod.json \
  && git commit -m "chore(seo): point free-ai-api-finder ledger action to /api-finder"
```

> ⚠️ 若 canonical 里**没有**这条 action（比如换了机器），则要**新增** `{ "id": "2026-12-17-free-ai-api-finder", "date": "2026-12-17", "target": "/api-finder" }`，而不是改。
> ⚠️ 两条命令里的 target 必须是 `/api-finder`（不是 `/tools/...`），且 `PATH_RE` 必须先含 `api-finder`（T4 第 1 步），否则会被当作歧义 target 跳过。

### 3.7 QA 遗留 #1 / #3 / #5 的落点

| 遗留 | 处置 |
| --- | --- |
| #1 线上读回 | 主理人已做（HTTP 200 + 89/89 provider 名读回）。**本轮至少追加一次新 URL 的线上读回**（`https://craftisle.com/api-finder` + 旧 URL 的 308），见 §6 E |
| #3 骤降通知 | 由 §3.3 的 `notify-failure` 覆盖：骤降 ⇒ `sync-free-ai-apis` exit 1 ⇒ issue 开出来，正文带 run 链接 + 骤降排查提示 |
| #5 重跑 build | 纳入 T4 验收（`NODE_OPTIONS= npm run build`，见 §6） |

---

## 4. 有序任务列表（T1–T4）

> 划分原则：**路由/导航先行（用户第一诉求）→ UI 六修 → 告警 → 台账与验收**。每个任务可独立成 1 个 commit。
> 开工前置：`git pull`（本地已与 origin 同步）；`audit-baselines/word-count.json` 若有脏改动先 `git checkout --` 回滚。

```mermaid
graph LR
    T1["T1 独立路由 + 导航 + SEO<br/>8 文件"] --> T2["T2 QA 六修<br/>4 文件"]
    T1 --> T4["T4 台账/门禁 + 构建验收<br/>5 文件"]
    T2 --> T4
    T3["T3 CI 失败告警<br/>3 文件"] --> DONE["上线验收"]
    T1 --> DONE
    T4 --> DONE
```

---

### T1 — `/api-finder` 独立路由 + 导航项 + SEO（P0，先做）

**文件（8）**
新建：`app/(marketing)/api-finder/page.tsx`
修改：`config/marketing.ts`、`next.config.js`、`lib/tool-seo.ts`、`app/sitemap.ts`、`app/tools/[tool]/page.tsx`、`components/layout/navbar.tsx`、`components/layout/mobile-nav.tsx`

**要做什么**
1. `lib/tool-seo.ts`：按 §3.1.3 加 `STANDALONE_TOOL_PATHS` / `standaloneToolUrl` / `buildAppJsonLd`，并把 `buildToolJsonLd` 改成薄封装（**对外签名与 4 级面包屑不变**，8 个静态工具页零改动）。
2. `app/(marketing)/api-finder/page.tsx`：按 §3.1.5 写。**硬要求**：`metadata` 必须显式传 `canonical: standaloneToolUrl(TOOL_ID)`；JSON-LD 只输出一次；Quick Answer 用 §3.1.5 的新文案（**禁止**出现 `your files never leave your device` / `Drop or choose file`）；`FreeAiApiFinderStaticIndex` 保持 server 组件（该文件里不要写 `"use client"`）。
3. `config/marketing.ts`：Tools 之后插 `{ title: "API Finder", href: "/api-finder" }`。
4. `next.config.js`：按 §3.1.2 追加 308 收口条目（`permanent: true`，输出 308，不要试图改 301）。
5. `app/sitemap.ts`：按 §3.1.4 排除 + 新增。
6. `app/tools/[tool]/page.tsx`：删 `import FreeAiApiFinderStaticIndex ...` 与 `{tool === "free-ai-api-finder" ? <FreeAiApiFinderStaticIndex /> : null}`（**只删这两处**，`ToolLoader`、`ToolDetailSections`、`dynamicParams`、`revalidate` 全不动）。
7. `navbar.tsx` / `mobile-nav.tsx`：按 §3.2 只加 `aria-current`（mobile 再加 `text-primary`），**不动 `startsWith` 高亮逻辑**。

**验收点**
- `npm run audit:types` / `npx tsc --noEmit` 通过。
- `NODE_OPTIONS= npm run build` 通过，产出中出现独立页（`.next/server/app/api-finder.html`）。
- 本地起服务（或 `curl` 产物）：`curl -sI localhost:3000/tools/free-ai-api-finder | head -1` 是 **308** 且 `location: /api-finder`。**若仍是 200，立刻回退方案见 §7**。
- `curl -s localhost:3000/api-finder | grep -c "Agnes AI"` ≥ 1；抽查 5 个 provider 名全命中（SSR 名录块生效）。
- 产物 HTML 同时含：`Data snapshot`、`CC BY 4.0`、`github.com/RitOnchain/awesome-free-ai-apis`、`Not affiliated with or endorsed by any provider`、`"@type":"SoftwareApplication"`、`"canonical":"https://craftisle.com/api-finder"`；**不含** `your files never leave your device`。
- 顶部导航出现 `API Finder`；在 `/api-finder` 上该项高亮且带 `aria-current="page"`；在 `/tools/bash` 上高亮的是 `Tools`；移动端菜单含该项。
- `/api-finder?nocard=1` 交互计数 = 82（`?proto=anthropic` = 10、`?noaccount=1` = 1、`?tier=permanent` = 32）与 v1 一致。
- `sitemap` 产物含 `https://craftisle.com/api-finder`，**不含** `https://craftisle.com/tools/free-ai-api-finder`。

---

### T2 — QA §E 六修（P0，依赖 T1）

**文件（4）**：`components/tools/FreeAiApiFinderTool.tsx`、`lib/free-ai-apis.ts`、`styles/globals.css`、`tailwind.config.ts`

**要做什么**
1. ① 4 个布尔筛选换 `SwitchFilter`（§3.4①），两处筛选行加 `role="group" aria-label=...`。
2. ② `globals.css` + `tailwind.config.ts` 加 `warning` / `info` 语义 token（§3.4②），`badgeForFlag` 与过期横幅替换为 token class。
3. ④ 搜索 placeholder / aria-label 随 `state.tab` 切换 + Providers Tab 下补一行提示（§3.4④）。
4. ⑤ `lib/free-ai-apis.ts` 加 `formatContext`，家族行与模型行改用它（§3.4⑤）。
5. ⑥ 加 `FinderSkeleton`，主返回体按 §3.4⑥ 改成「SnapshotBar / ComplianceFooter 始终渲染 + FilterBar·Tabs 走 `hydrated` 三元」。
6. ③ **不改**（§3.5）。不要为了「六条全修」去动 `components/ui/card.tsx`。

**验收点**
- `grep -c "amber\|sky-" components/tools/FreeAiApiFinderTool.tsx` = **0**；`grep -c "bg-card" ...` 仍 ≥1（卡片底色未被 token 化过头）。
- 无 JS 环境（curl 产物 HTML）下 `/api-finder` 的 HTML 含 `Loading the finder…`（骨架的 sr-only 文本）与 `Data snapshot`，且**不含** 89 张 provider 卡片（说明首帧是骨架而非脏数据）。
- `Switch` 可 Tab 聚焦 + 空格切换；读屏角色为 switch/checkbox（可用 macOS VoiceOver 或 `aria-*` 静态核对：`Switch` 来自 `@radix-ui/react-switch`，渲染 `role="switch"`）。
- Models Tab 里 context 显示形如 `1.05M` / `128K` / `—`，不出现 `1,050K`；`formatContext(1050000) === "1.05M"`、`formatContext(1000000) === "1M"`、`formatContext(null) === "—"`（可用 `node --experimental-strip-types` 跑 3 条断言）。
- Providers Tab 与 Models Tab 的搜索框 placeholder 文案不同；Providers Tab 下有「model names 请到 Models Tab」提示。
- `NODE_OPTIONS= npm run build` 通过；`npm run audit:word-count` 通过（若刷新 `audit-baselines/word-count.json` 的时间戳，按惯例 `git checkout --` 回滚）。

---

### T3 — CI 失败告警（P0，可与 T1/T2 并行）

**文件（3）**
新建：`.github/actions/notify-ci-failure/action.yml`
修改：`.github/workflows/sync-data.yml`、`.github/workflows/seo-cron.yml`

**要做什么**
1. 按 §3.3.2 写复合 action（`gh label create --force` **必须在** `gh issue list --label` 之前；正文用 `printf` 拼，别用 heredoc）。
2. `sync-data.yml` 末尾加 job 9 `notify-failure`（§3.3.3）：`needs` 列全 8 个 job、`if: failure()`、`permissions: {issues: write, contents: read}`、`sparse-checkout: .github/actions`。
3. `seo-cron.yml` 加同款（`needs: [ping]`，§3.3.4）。
4. `generate-content.yml` **不改**，只在 `sync-data.yml` 的 notify job 注释里写明「为什么不接它」（N6）。

**验收点**
- YAML 合法（`actionlint` 或 `python3 -c "import yaml,sys;yaml.safe_load(open(...))"`）；`sync-data.yml` 的 job 从 8 个变 9 个，happy path 的 job 行为零变化。
- **真实链路验证（推荐做法，改完记得还原）**：把 `sync-free-ai-apis` job 的 env 临时设为 `FREE_API_DROP_GUARD: "1.5"`（数量必然 < 上次 × 1.5 ⇒ 必触发骤降硬闸）→ `workflow_dispatch` 手动跑 → 该 job FAIL、`push-all` skipped、`notify-failure` 运行 → 仓库出现 label `ci-failure`、标题含 workflow 名与 run id 的 issue，正文有 failed/skipped job 表 + run 链接 + 触发时间（UTC）。**再跑一次**同样的失败 → **评论追加到同一条 issue**，不新建。验证完把 `FREE_API_DROP_GUARD` 删掉。
- 首次运行时 label 不存在也不报错（`gh label create --force` 已覆盖该场景）。
- `notify-failure` 在「全部成功」的 run 里是 **skipped**（零噪音）。

---

### T4 — 台账 / 门禁适配 + 构建与线上验收（P0，依赖 T1、T2）

**文件（5）**：`scripts/sync-content-lastmod.mjs`、`scripts/audit-schema.mjs`、`data/ledger-snapshot.json`、`data/content-lastmod.json`（脚本生成）、`lib/tools.ts`（V8 文案）

**要做什么**
1. `scripts/sync-content-lastmod.mjs:41`：`PATH_RE` 加 `api-finder` 进第一组分支：
   `/^\/(api-finder|tools|l|directory\/alternatives|c|blog|guides|about|compare)(\/[a-z0-9._~%-]+)*\/?$/i`
   （不改 ⇒ 台账里 `/api-finder` 会被当歧义 target 保守跳过，新 URL 永远没有 lastmod。）
2. `data/ledger-snapshot.json` 的 action target 改 `/api-finder` → 跑 `npm run sync:lastmod` → 得到 `data/content-lastmod.json` 里的 `https://craftisle.com/api-finder`（§3.6）。
3. `scripts/audit-schema.mjs` 的 `EXPECTED` 追加一条（**保守配置，只 required 一项 ⇒ 即使命名不一致也不会阻断 CI**）：
   ```js
   {
     label: "独立页 /api-finder",
     file: "app/(marketing)/api-finder/page.tsx",
     required: ["SoftwareApplication"],
     recommended: ["BreadcrumbList", "FAQPage", "HowTo"],
     typeHelpers: [{
       call: "buildAppJsonLd",
       file: "lib/tool-seo.ts",
       extraFiles: ["lib/breadcrumb-schema.ts"],
     }],
   },
   ```
4. `lib/tools.ts`：`free-ai-api-finder` 的 `description` 去掉 `Data snapshot: 2026-12-10 · 89 providers · 504 models.` 这句（V8；CC BY 4.0 署名、回链、免责声明**逐字保留**，`seoTitle/seoDesc` 的数字不动）。`audit:word-count` 若刷新时间戳 → `git checkout -- audit-baselines/word-count.json`。
5. 跑全套门禁 + `NODE_OPTIONS= npm run build` + commit/push + 等 Vercel READY + 线上读回（§6）。

**验收点**
- 十个门禁全绿：`validate:data`、`audit:pages`、`audit:related`（**190 == BASELINE 190，未被改动**）、`audit:sitemap`、`audit:schema`、`audit:overrides`、`audit:word-count`、`check:lastmod`、`audit:types`、`audit:handwritten`。
- `check:lastmod` 输出含 `https://craftisle.com/api-finder`，且**不再**含 `https://craftisle.com/tools/free-ai-api-finder`。
- `audit:schema` 打印里出现 `/api-finder` 那一行且无 P0/P1。
- `NODE_OPTIONS= npm run build` 通过（QA 遗留 #5 的补跑）。
- 线上（§6 E）全绿。

---

## 5. 门禁影响一览

| 门禁 | 影响 | 需要动作 | 预期 |
| --- | --- | --- | --- |
| `validate:data` | 无 | 无 | PASS |
| `audit:pages` | 无（`toolMeta` 与 `componentLoaders` 都保留 ⇒ 四方对齐不变；`[tool]/page.tsx` 删的那 2 行不在该脚本检查范围） | 无 | PASS，且**不新增 P1**（若删 toolMeta 会新增 2 条孤儿组件 P1 —— 这是保留方案的关键收益） |
| `audit:related` | **BASELINE 保持 190，不动**；入链（`html-visual-editor` / `curl-to-code`）保留 | 无 | PASS |
| `audit:sitemap` | 新 URL `/api-finder` 由 `app/(marketing)/api-finder/page.tsx` 命中（脚本的 `walk()` 会跳过 `(route)` 组目录，与 `about`/`directory` 同构）；`/tools/free-ai-api-finder` 已移出 sitemap | 无 | PASS |
| `audit:schema` | 固定 5 类清单不含 `/api-finder` ⇒ **不会挂**；`/tools/[tool]` 仍调 `buildToolJsonLd`，`@type` 字面量仍在 `lib/tool-seo.ts` 内 | T4 补 1 条 EXPECTED（required 只放 `SoftwareApplication`） | PASS（补前后均 PASS） |
| `audit:word-count` | T4 删一句 description ⇒ 该页词数小幅下降（仍远高于 150 阈值） | 若刷新 `audit-baselines/word-count.json` 时间戳 → 回滚 | PASS |
| `check:lastmod` | target 从 `/tools/free-ai-api-finder` → `/api-finder`；**`PATH_RE` 必须加 `api-finder`**（N2） | T4 第 1、2 步 | PASS |
| `audit:types` | `lib/tool-seo.ts` 新增导出需类型自洽 | 跑 | PASS |
| `audit:overrides` | 新页**不读** page_meta 覆盖层（不走 Prisma，见 §3.1.5 决定） | 无 | PASS |
| `audit:handwritten` | 无 | 无 | PASS |
| `seo-cron.yml` CI | 上述 6 个是它的阻断门禁 | T1/T2/T4 改完先本地全跑一遍再推 | 全绿 |
| `audit:sitemap-coverage`（不阻断） | 线上 GSC 口径，与本次改动无关 | 无 | 观察 |

> **重要**：T1 单独推送也不会红（`check:lastmod` 在「镜像↔映射」口径下仍自洽，只是 `/tools/free-ai-api-finder` 这个 lastmod 键暂时无人使用）。但 **T1 与 T4 必须在同一个上线窗口内完成**，否则 `/api-finder` 在 sitemap 里没有 lastmod（丢 freshness 信号）。

---

## 6. 验收清单

**A. 路由**
1. `curl -sI https://craftisle.com/tools/free-ai-api-finder` → **308** + `location: /api-finder`。
2. `curl -sI https://craftisle.com/api-finder` → **200**。
3. `curl -s https://craftisle.com/api-finder | grep -c "Agnes AI"` ≥ 1；89 个 provider 名归一化后全部命中。
4. HTML 含 `SoftwareApplication` / `BreadcrumbList` / `FAQPage` / `HowTo` 的 JSON-LD，且 `canonical=https://craftisle.com/api-finder`。
5. HTML 含 `Data snapshot`、`CC BY 4.0`、`github.com/RitOnchain/awesome-free-ai-apis`、`Not affiliated with or endorsed by any provider`；**不含** `your files never leave your device`。

**B. 导航**
6. 顶部导航 7 项、顺序 `Home / Tools / API Finder / Directory / Blog / About / Contact`；`/api-finder` 上高亮 API Finder 且 `aria-current="page"`。
7. `/tools/bash`、`/directory`、`/` 的高亮与改动前一致（回归）。
8. 移动端菜单含 `API Finder`，当前项有 `aria-current` 与 `text-primary`。
9. 768px 宽度下导航不换行错位（已知临界，若溢出按 §3.2 的 `px-2` 兜底）。

**C. 交互（回归 + 新增）**
10. `?nocard=1`→82、`?proto=anthropic`→10、`?noaccount=1`→1、`?tier=permanent`→32（与 v1 一致）。
11. 4 个布尔筛选用 Switch（键盘可操作、`role="switch"`）；Tab 焦点顺序合理。
12. flag 徽章与过期横幅颜色来自 `warning`/`info` token；源码 `amber|sky-` 计数为 0。
13. context 显示 `1.05M` / `128K` / `—`。
14. 搜索框 placeholder 随 Tab 变；Providers Tab 有「模型名请去 Models Tab」提示。
15. 首帧（禁 JS）是骨架 + 快照行 + 合规 footer；hydrate 后是筛选区 + 结果。

**D. 告警**
16. 故意失败一次 → 新 issue（label `ci-failure`，标题含 workflow 名 + run id，正文含 failed/skipped job、run 链接、触发时间）。
17. 再失败一次 → **评论追加**同一 issue，不新建。
18. 全部成功的 run → `notify-failure` 为 skipped。
19. 验证用的 `FREE_API_DROP_GUARD` 临时值已还原。

**E. 门禁 / 构建**
20. 十个门禁全绿（见 §5）；`audit:related` 仍是 **190**。
21. `NODE_OPTIONS= npm run build` 通过（QA 遗留 #5）。
22. `git status` 干净：`audit-baselines/word-count.json` 未被时间戳污染。

**F. 台账**
23. `data/content-lastmod.json` 含 `https://craftisle.com/api-finder`，不含旧的 `/tools/free-ai-api-finder`。
24. 主理人已在含 `../growth-ledger.json` 的机器上执行 §3.6 的补登（并 commit 镜像 + 映射）。

---

## 7. 附录：风险与回退

| # | 风险 | 判据 | 处置 |
| --- | --- | --- | --- |
| R1 | `next.config.js` 的 308 没盖住 `[tool]` 预渲染页（理论成立、实测少见） | `curl -sI /tools/free-ai-api-finder` 返回 200 而不是 308 | **回退到 Option B**（下 table）：删 `toolMeta["free-ai-api-finder"]` + 删 `componentLoaders` 里的同名注册 + `BASELINE` 190→189 + 撤 `relatedTools` 里的 3 处入链 + `sitemap` 无需排除（条目已不存在）；此时 `FreeAiApiFinderTool/StaticIndex` 会被 `audit:pages` 报「未被引用的组件」（P1，不阻断），在 `audit-page-matrix.mjs` 的 `NON_TOOL` 白名单里加一行或给新页加静态引用即可 |
| R2 | `sparse-checkout: .github/actions` 在运行器上行为异常 | notify job 在 checkout 步骤失败 | 改成 `sparse-checkout: .github`，或删掉 `with:` 全量 checkout |
| R3 | `gh issue list --label ci-failure` 因 label 未建而报错 | 通知静默失败 | 已在脚本里把 `gh label create --force` 放在最前并把失败降级为 `::warning::` |
| R4 | 主理人只改镜像不改 canonical | 下次在含台账的机器跑 `sync:lastmod` 后 `/api-finder` 的 lastmod 消失 | §3.6 两条命令；`check:lastmod` 在那种机器上会直接报警 |
| R5 | QA §E③ 未按字面执行 | — | §3.5 已给反证；若主理人仍要求，按 §3.5 末段的备选路径改 `card.tsx` 增补 `padded`/`innerClassName`（默认值不变 ⇒ 113 个在用文件零影响） |

**备选登记（本轮不做）**
- `generate-content.yml` 接入告警：需先摘掉 job 级 `continue-on-error: true`。
- 从 `/tools` 列表网格隐藏 `free-ai-api-finder`：在 `app/tools/page.tsx:43` 加 1 行过滤。
- `/api-finder` 若日后要接 page_meta 数据库覆盖层：加 `export const revalidate = 7200` + `getOverrideAsync("/api-finder")`（注意 DEBT-33 的 Prisma 引擎约束）。

---

## 8. 交付摘要

**T1** 把页面从 `/tools/*` 搬到顶层 `/api-finder`（自带 hero + 2 级面包屑 + 正确 JSON-LD/canonical，摆脱「文件不离开设备」错文案），旧 URL 用 308 收口，导航栏加第 7 项（高亮零改动、补 `aria-current`），sitemap 换 URL；**T2** 落地 QA §E 的 ①②④⑤⑥ 并对 ③ 给出反证（`ui/card.tsx` 是玻璃拟态 + 有内壳，89 张卡照用会掉帧且按钮错位）；**T3** 用复合 action 给 `sync-data.yml` / `seo-cron.yml` 加 `if: failure()` 的 `ci-failure` Issue 告警（label 先建、按 workflow 文件名去重、正文含 failed/skipped job + run 链接 + 触发时间）；**T4** 把 `api-finder` 加进 lastmod 的 `PATH_RE` 白名单、把台账 target 改到 `/api-finder`（本机改镜像 + 主理人在 canonical 机器补登）、给 `audit:schema` 补一条独立页护栏、删掉 description 里会漂移的快照硬编码，最后跑十道门禁 + `npm run build` + 线上读回。
**全程零新增依赖、`BASELINE` 保持 190、`toolMeta` 与 `relatedTools` 入链不撤、每日同步逻辑不动。**
