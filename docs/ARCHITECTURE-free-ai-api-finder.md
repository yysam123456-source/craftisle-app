# 增量架构设计 + 有序任务列表 — Free AI API Finder

> 架构师：高见远（Gao）· 日期：2026-12-17
> 输入：PRD-free-ai-api-finder（`/tmp/prd.md`）+ DESIGN 完整设计文档（`/tmp/design-free-ai-api-finder.md`）
> 目标仓库：`/Users/Lenovo/Projects/craftisle-app`（Next.js 16 canary App Router + Tailwind 3 + shadcn/Radix）
> 本文为**增量设计**：设计文档已做的大量实测结论以仓库现状复核后继承；两处用户新硬要求（**每日定时增量同步**、**UI 优先且贴合原站**）相对设计文档有明确偏离，见 §1.2。
>
> **纪律声明**：本轮只做设计与任务分解，未写任何业务代码、未改任何产品文件、未 commit。

---

## 0. 仓库核对结论（设计落地前置事实，全部亲自读过源码）

| 核对项 | 仓库实际 | 对设计的影响 |
| --- | --- | --- |
| `app/tools/[tool]/page.tsx` | `dynamicParams=false`、`revalidate=7200`、`generateStaticParams()` 从 `Object.keys(toolMeta)` 生成；非图片工具分支为 `<ToolDetailLayout><ToolLoader/><ToolDetailSections/></ToolDetailLayout>`（第 108–114 行） | 新 id 自动出静态页；**接线点是第 111 行 `<ToolLoader>` 之后**，仅加条件渲染 1 处，不新建静态段 |
| `lib/tool-components.tsx` | `componentLoaders: Record<string, ComponentLoader>`，`ToolLoader` 在 `useEffect` 中 `loader()`，SSR 首帧 `Component=null` ⇒ `return null`；loading 分支输出 `Loading...` | 确认交互区 **CSR-only**，SSR 不含 provider 名 ⇒ 必须加 server 静态索引块补 DoD |
| `lib/tools.ts` | `ToolMeta` 现有字段 21 个（`title/desc/icon/badge/category/external/url/description/howToUse/useCases/faq/relatedTools/guideSlug/stars/seoTitle/seoDesc/seoKeywords`）；`CATEGORIES.dev = "Developer Tools"`；`toolMeta` 为 `Record<string, ToolMeta>` | 只复用现有字段，**不新增字段** ⇒ 不触发 `audit:word-count` DRIFT_GUARD |
| `components/tools/ToolDetailLayout.tsx` | `"use client"`，但 Next SSR 会预渲染 HTML；输出 H1 / Quick Answer / desc / 信任条 / `{children}` | 其 `{children}` 可安全承载 server 组件（RSC 作为 client 组件 children 是合法模式） |
| `components/tools/ToolDetailSections.tsx` | `"use client"`；互链走 `mergeRelatedTools(toolId, meta.relatedTools, 8)`（自动去重、剔除不存在 slug、补位到 8）；description/howToUse/useCases/faq 均 SSR 输出 | 新工具 `relatedTools` 只需填已存在 id；补位自动完成 |
| 视觉范式 | `DevPlaygroundTool` / `JsonStudioTool` / `UniversalConverterTool`：`"use client"` + `useState/useMemo` + `@/components/ui/*` + `lucide-react` + `toast` from `sonner` + Tailwind token（`rounded-xl border bg-card text-muted-foreground bg-muted/30`） | T1 直接沿用此范式，禁止另起设计语言 |
| `components/ui/` | 已有 `button/badge/tabs/input/card/glass-card/sheet/dialog/collapsible/select/checkbox/switch/tooltip/separator/scroll-area/skeleton/dropdown-menu/command/alert` 等 40+ 基础组件；`sonner.tsx` 为 toast 封装 | **零新增 UI 依赖**；抽屉用 `Sheet`，徽章用 `Badge`，分段用 `Tabs` 或 `toggle-group` |
| `app/layout.tsx:119` | 已全局挂载 `<Toaster richColors closeButton />`（来自 `@/components/ui/sonner`） | 组件内直接 `import { toast } from "sonner"`，不要自带 Toaster |
| `scripts/lib/data-io.mjs` | `readJsonSafe()`（坏文件不抛错）、`writeJsonAtomic()`（tmp + rename，失败清 tmp）、`writeTextAtomic()`、`findInvalidJsonFiles()` | 同步脚本**必须**复用 `writeJsonAtomic`，避免 6MB 写坏事故重演 |
| `scripts/sync-fmhy.mjs` | `fetch(url, { signal: AbortSignal.timeout(30000) })`；失败 `console.warn` 返回 null（继续跑其他页） | 本工具不同：3 个源**任一失败即整体 exit 1**，不做部分成功 |
| `.github/workflows/sync-data.yml` | 已有每日 `cron: '0 18 * * *'`（北京时间 02:00）+ `workflow_dispatch` + 并发锁 `daily-data-sync`；6 个 job 各自 checkout/commit/upload artifact；`push-all` 重新 checkout、下载 `*-data` artifact、跑 `validate-data-json.mjs`、统一 commit & push（3 次重试） | **复用此 workflow 加 job**，不新建 workflow（理由见 §1.2）；新 job 的 artifact 命名必须是 `free-ai-apis-data` 才能被 `*-data` pattern 收走 |
| `scripts/audit-related-tools.mjs` | `BASELINE = Number(process.env.AUDIT_RELATED_BASELINE \|\| 189)`（第 108 行）；`VALID = new Set([...])`；断言 0「地基漂移」`VALID.size !== BASELINE` ⇒ `exitCode=1`；孤儿页只打印不 fail | 新增 1 个 toolMeta id ⇒ **必须把 BASELINE 改 189→190**；入链是防孤儿的最佳实践（非硬失败） |
| `scripts/sync-content-lastmod.mjs` + `check-content-lastmod.mjs` | 台账 `../growth-ledger.json` 为 canonical，仓库内镜像 `data/ledger-snapshot.json`（127 actions）；`PATH_RE` 允许 `/tools/...`；`check` 用同一生成器写临时文件比对，`--out` 不污染工作区 | 新页面 lastmod 只能来自台账 action；**每日数据同步不得写台账**（见 §1.2.2） |
| `app/sitemap.ts` | 明确注释「不要给没有真实更新时间来源的页面补 `lastModified: now`」；统一出口 `withLastmod()` 从 `data/content-lastmod.json` 取，无真实日期则原样返回 | 遵守铁律；新页没登记台账也能出 sitemap（无 lastmod），但 DoD 要求登记 |
| 上游种子数据 | `/tmp/providers.json`(94,374 B)、`/tmp/models.json`(103,085 B)、`/tmp/ended.json`(13,741 B) 均存在；实测与 DESIGN §2.5 全部一致（89/504/26、tier 32/29/28、no-card 82、no-phone 76、no-account 1、openai 84、anthropic 10、anthropic_url 4、base_url 空 6、new 11、flags 7 种、verified max 2026-12-10、model type 9 类、vision 50/hosted 49、hosted 458/local 46） | T1 可直接用这三份文件做种子落盘；验收基线数字可信 |
| 仓库同步状态 | `git fetch` 后本地 `c74daad5` 落后 `origin/main` 7 个提交（`d44c772e` 等），涉及 `components/tools-client.tsx`、`lib/tool-privacy.ts`、`public/sw.js`、`data/indexnow_log.json`，**与本文涉及的核心文件无重叠** | 工程师开工前先 `git pull`；新增 `lib/tool-privacy.ts` 的 `isLocalTool()` 对新工具默认返回 true，符合"Runs locally"叙事 |
| 工作区脏改动 | `M audit-baselines/word-count.json` —— 仅 `generatedAt` 时间戳被 `audit:word-count` 刷新（PRD 记载的已知副作用），无内容实质变化 | **未触碰、未回滚**；工程师开工前自行决定是否 `git checkout -- audit-baselines/word-count.json` |

---

## 1. 实现方案概述

### 1.1 总体架构（三层，沿用 DESIGN §1，渲染分层已复核）

```
上游 RitOnchain/awesome-free-ai-apis（每日 GitHub Actions 拉取）
  data/providers.json + models.json + ended.json
        │  scripts/sync-fmhy 同款机制：fetch → 校验 → diff → 骤降保护 → 原子写
        ▼
public/data/free-ai-apis/{providers,models,meta}.json   ← git 跟踪，diff 驱动 commit
        │  构建期静态 import（webpack 打包，运行期零 fetch）
        ├─► components/tools/FreeAiApiFinderTool.tsx        （client，经 ToolLoader，CSR）
        ├─► components/tools/FreeAiApiFinderStaticIndex.tsx （server，SSR 名录块）
        └─► lib/free-ai-apis.ts                              （类型 + 纯函数）
        ▼
/tools/free-ai-api-finder（app/tools/[tool]/page.tsx 自动承接）
```

**四类渲染分工（已复核，勿混淆）**：

| 层 | 组件 | 渲染 | 说明 |
| --- | --- | --- | --- |
| Hero / 面包屑 / Quick Answer / JSON-LD | `ToolDetailLayout`（client） | SSR 预渲染 | client 组件在 Next SSR 中照样输出 HTML |
| 正文段（description / howToUse / useCases / FAQ / related） | `ToolDetailSections`（client） | SSR 预渲染 | 读 `toolMeta` 字段 |
| 交互筛选区 | `ToolLoader` → `FreeAiApiFinderTool` | **仅 CSR** | `useEffect` 才 import，SSR 输出 `null` |
| 完整 provider 名录 | `FreeAiApiFinderStaticIndex`（**无 `"use client"`**） | **SSR** | `<details>` 默认收起但 HTML 含全部 89 个名字 ⇒ 补 DoD |

### 1.2 相对 DESIGN / PRD 的偏离清单（含理由）

| # | DESIGN / PRD 原结论 | 本设计结论 | 理由（基于仓库实测） |
| --- | --- | --- | --- |
| **D1** | §3.3 / PRD §5：**不做每日 cron，季度手动同步** | **改为每日定时增量同步**；复用 `.github/workflows/sync-data.yml` 新增 `sync-free-ai-apis` job，不新建 workflow | 用户硬要求。复用理由：① 该 workflow 已有每日 cron + `workflow_dispatch` + 并发锁 `daily-data-sync`，新建第二个 workflow 会绕过并发锁、并发写 `public/data/`（仓库已有两次写坏事故复盘，`data-io.mjs` 头注释为证）；② 其 `push-all` 已具备统一 push + 3 次重试 + `validate-data-json` 护栏，零新增基础设施；③ 不增加 cron 数量，符合 Hobby 限额与出网不稳的现实 |
| **D2** | §3.1 脚本「拉取 → 写盘 → 打印 diff」 | **diff 驱动写入**：内容无变化则**一次文件都不写**（含 `meta.json`） | 原语义每天都会因 `fetchedAt` 变化产生 commit，恰好命中 DESIGN 自己担心的"把 CI 变成上游可用性附庸"。改为"每日**检查**，有真实变化才**发版**" |
| **D3** | §2.4 `meta.fetchedAt` 仅定义为抓取时间 | 明确为「**最近一次成功拉取到内容变化并落盘**的 UTC 时间」；无变化日只打印 `checkedAt` 到日志、不落盘 | 避免无意义 commit；同时把"上游核验日"（`lastVerified`）与"我们发现变化的时间"（`fetchedAt`）分开，页面分别呈现，更诚实 |
| **D4** | §3.2 软警告「数量骤降 >20%（提示人工确认）」 | **升级为硬失败**：`providers`/`models` 数量 < 上次 × 0.8 ⇒ `exit 1` 且不写盘（阈值可 env 覆盖） | 每日自动跑时"提示人工确认"等于没人看；必须让 job 失败、阻断 push，才能保护已上线数据不被上游事故/误删清空 |
| **D5** | §8 落地顺序「内容改动 → 写台账 → sync:lastmod → …」用于全部改动 | **首版上线**走完整台账登记；**此后每日数据同步不写台账、不跑 `sync:lastmod`、不改 `content-lastmod.json`** | 铁律「禁止 `lastModified: now`」要求 lastmod 反映页面内容真实变更。每日数据快照更新不改 `toolMeta` 正文，不应伪造 sitemap freshness；时效性由页面内 `Data snapshot` 行 + `fetchedAt` tooltip 承载，二者都是真实时间。`check:lastmod` 只比对「镜像 ↔ 映射」，数据 commit 不碰这两文件 ⇒ 持续绿。**例外**：若上游变更大到需改 `toolMeta` 文案（如 provider 数失实），才人工走一次台账流程 |
| **D6** | §10 Commit 顺序 A(数据) → B(代码) → C(注册) → D(台账) | **T1 先 UI（含种子数据落盘）→ T2 同步脚本 → T3 workflow → T4 闸门/台账 → T5 构建读回** | 用户硬要求"UI 必须先做"。为使 T1 可独立 build，T1 包含从 `/tmp/{providers,models,ended}.json` 复制的**种子快照 + 手写 meta.json**；T2 只做"脚本化再生"，不含首次数据落盘 |
| **D7** | §4.1 接线 2 行 | 接线 1 处（`<ToolLoader>` 之后插入条件渲染），并明确 server 组件可作为 `ToolDetailLayout` 的 children | 源码复核：`ToolDetailLayout` 的 `{children}` 在第 128 行，RSC 作为 client 组件 children 合法；不要改成 client 组件（会失去 SSR 保证） |
| **D8** | 未涉及 | 新增 `origin/main` 的 `lib/tool-privacy.ts` 兼容确认：新工具自动 `isLocalTool() === true` | 远程 7 个新提交引入 /tools 的 "Runs locally" 过滤器；新工具无 `external`、`translate` 不在排除名单 ⇒ 自动纳入，与"本地零上传"叙事一致，无需额外代码 |
| **D9** | 未涉及 | 同步脚本 `sync-free-ai-apis.mjs` **不设白名单**，但 `meta.json` 带 `_generated` 字段、脚本头注释「自动生成，勿手改」 | `sync-fmhy` 事故是"人工策展条目被全量同步覆盖"；本工具 100% 镜像上游，无人工条目，全量替换是**正确语义**，白名单反而会导致上游删除的 provider 永远残留。防覆盖靠"声明自动生成"而非白名单 |

### 1.3 关键取舍（为什么每日同步仍不会拖垮 CI）

1. **每日 = 每日检查，不是每日发版**：diff 驱动写入 + `git diff --staged --quiet` 双保险，无变化零 commit、零 Vercel 部署。
2. **失败即静默保留旧数据**：脚本 fetch/校验/骤降任一失败 → `exit 1` → job fail → `push-all` 因 `needs` 失败被 skip ⇒ 旧数据完好保留，页面不会白屏。
3. **骤降保护是硬闸**：上游删库/改格式导致数量腰斩时，阻断而非上线。
4. **零运行时上游依赖**：页面永远读本地静态 JSON，GitHub 挂了不影响站点。

---

## 2. 完整文件列表（相对路径）

### 2.1 新建

| 文件 | 归属任务 | 职责 |
| --- | --- | --- |
| `public/data/free-ai-apis/providers.json` | **T1（种子）** | 89 条 provider，上游原样 22 字段，来自 `/tmp/providers.json` |
| `public/data/free-ai-apis/models.json` | **T1（种子）** | 504 条 model，上游原样 7 字段，来自 `/tmp/models.json` |
| `public/data/free-ai-apis/ended.json` | **T1（种子）** | 26 条 graveyard，上游原样，来自 `/tmp/ended.json`（供 meta 派生；组件不必读） |
| `public/data/free-ai-apis/meta.json` | **T1（种子）/ T2（脚本接管）** | 派生元信息，见 §3.2 |
| `lib/free-ai-apis.ts` | **T1** | TypeScript 类型、常量映射、纯函数（过滤/聚合/片段/stale 计算） |
| `components/tools/FreeAiApiFinderTool.tsx` | **T1** | `"use client"` 主交互组件（筛选 + 双 Tab + 抽屉 + 复制 + 合规 footer） |
| `components/tools/FreeAiApiFinderStaticIndex.tsx` | **T1** | **server 组件**（无 `"use client"`），SSR 快照行 + 89 个 provider 名录 `<details>` |
| `scripts/sync-free-ai-apis.mjs` | **T2** | 每日增量同步脚本（`--dry-run` / `--check` / 默认拉取写盘） |

### 2.2 修改

| 文件 | 归属任务 | 改动摘要 |
| --- | --- | --- |
| `lib/tool-components.tsx` | **T1** | `componentLoaders` 加 1 行：`"free-ai-api-finder": () => import("@/components/tools/FreeAiApiFinderTool")` |
| `lib/tools.ts` | **T1** | `toolMeta["free-ai-api-finder"]` 条目（`category: CATEGORIES.dev`，只用现有字段，文案骨架见 §5 T1） |
| `app/tools/[tool]/page.tsx` | **T1** | 顶部 1 行 import；非图片工具分支 `<ToolLoader>` 之后加 `{tool === "free-ai-api-finder" ? <FreeAiApiFinderStaticIndex /> : null}` |
| `lib/tools.ts`（同类工具条目） | T4 | 在 1~2 个已存在工具（如 `dev-playground`、`curl-to-code`）的 `relatedTools` 数组加入 `"free-ai-api-finder"`，保证入度 >0 |
| `scripts/audit-related-tools.mjs` | **T4** | `BASELINE` 189 → 190，并更新注释（仿 2026-12-16 的 176→189） |
| `data/ledger-snapshot.json` + `data/content-lastmod.json` | **T4** | 本地登记台账 action → `npm run sync:lastmod` 重生成两文件（**勿手改**，`sync-content-lastmod.mjs` 自动生成） |
| `package.json` | **T2** | `scripts` 加 `sync:free-ai-apis` / `check:free-ai-apis`（可选 `sync:free-ai-apis:dry`） |
| `.github/workflows/sync-data.yml` | **T3** | 新增 `sync-free-ai-apis` job；`push-all.needs` 与 `if` 加该 job 的 `has_changes` |
| `../growth-ledger.json`（仓库外 canonical） | **T4** | 追加一条 `{ id, date, target: "/tools/free-ai-api-finder" }`（不在本仓库，由主理人登记） |
| `audit-baselines/word-count.json` | 无需改 | ⚠️ 工作区现有脏改动仅 `generatedAt` 时间戳，工程师开工前自行 `git checkout --` 回滚，本方案不依赖它 |

---

## 3. 数据结构与接口

### 3.1 TypeScript 类型（`lib/free-ai-apis.ts`）

```ts
/** 上游字段一律 snake_case 原样保留，禁止在前端改成 camelCase。 */
export type Tier = "permanent" | "renewable" | "trial";

export interface Provider {
  id: string; name: string; tier: Tier;
  website: string; key_url: string;
  base_url: string | null; native_url: string | null; anthropic_url: string | null;
  free_offer: string | null; rate_limit: string; quota: string;
  signup: string; card: boolean; phone: boolean; openai_compatible: boolean;
  extra_setup: string | null; notes: string; verification: string;
  verified: string;               // YYYY-MM-DD
  flags: string[]; anthropic: boolean; new: boolean;
}

export interface Model {
  provider: string; name: string; id: string; family: string;
  type: "chat" | "embedding" | "transcription" | "moderation" | "image"
      | "speech" | "ocr" | "video" | "rerank";
  context: number | null; vision: boolean;
}

export interface ApiMeta {
  fetchedAt: string;              // ISO 8601 UTC —— 见 D3
  lastVerified: string;           // YYYY-MM-DD —— max(providers[].verified)
  sourceUrl: string;
  sources: { providers: string; models: string; ended: string };
  license: { code: "MIT"; data: "CC BY 4.0"; attribution: string };
  counts: { providers: number; models: number; ended: number };
  graveyard: { count: number; latestEnded: string | null };
  _generated: string;             // "scripts/sync-free-ai-apis.mjs — do not edit by hand"
}

export type ModelType = Exclude<Model["type"], "transcription"> | "speech";
// UI 8 项：chat/embedding/speech(=speech+transcription)/image/video/ocr/moderation/rerank

export interface FinderState {
  tier: "all" | Tier;
  noCard: boolean; noPhone: boolean; noAccount: boolean;
  protocol: "all" | "openai" | "anthropic";
  modelType: "all" | ModelType;
  visionOnly: boolean;
  minContext: 0 | 32000 | 128000 | 256000 | 1000000;
  q: string;
  tab: "providers" | "models";
  providerId: string | null;       // 抽屉打开的 provider id
}

export interface FamilyGroup {
  family: string;
  models: Model[];
  providerCount: number;           // 只数 providers.json 中存在的 id
  maxContext: number | null;
  vision: boolean;
  types: ModelType[];
}

// —— 常量表 ——
export const TIER_LABELS: Record<Tier, string>;
export const FLAG_META: Record<string, { label: string; tone: "warn" | "info" }>;
export const STALE_AFTER_DAYS = 90;

// —— 纯函数（全部可单测，无副作用、无 window 依赖）——
export function deriveNoAccount(p: Provider): boolean;          // /^None\b|no account/i
export function isHosted(m: Model, providers: Provider[]): boolean; // !provider.startsWith("local-")
export function filterProviders(list: Provider[], s: FinderState, models: Model[]): Provider[];
export function filterModels(list: Model[], s: FinderState, providers: Provider[]): Model[];
export function groupModelsByFamily(models: Model[], providers: Provider[]): FamilyGroup[];
export function buildOpenAiCurl(p: Provider, modelId: string): string;
export function buildOpenAiPython(p: Provider, modelId: string): string;
export function buildAnthropicEnv(p: Provider): string;          // anthropic_url || base_url
export function staleDays(lastVerified: string, now?: number): number;
export function parseFinderState(search: string): FinderState;   // 仅读 URL，SSR 安全
export function toQueryString(s: FinderState): string;           // 固定 key 顺序，只写非默认值
```

**关键过滤语义（继承 DESIGN §4.3，已复核数据）**：

- Provider 维度（tier / card / phone / account / protocol）在**两个 Tab 都生效**；Models tab 通过 `provider` join 过滤宿主。
- Model 维度（type / vision / context）在 Models tab 过滤模型；在 Providers tab 表示"宿主有 ≥1 个匹配 model"。
- `mtype=speech` 命中 `type ∈ {speech, transcription}`；**不提供 Reasoning 筛选**（数据无该字段，DESIGN §4.3 偏离说明保留）。
- `local-*` 的 46 条 model（8 个 id）以 "Local runtime" 徽章单列，**不计入 `#free providers`**。
- `context == null` 不命中任何 `≥N`，卡片显示 `—`。
- 代码文件头必须注明：`// Data: Awesome Free AI APIs by @RitOnchain — CC BY 4.0 (data) / MIT (code)`。

### 3.2 `meta.json` schema（T1 种子值 → T2 脚本派生）

```json
{
  "fetchedAt": "2026-12-17T00:00:00.000Z",
  "lastVerified": "2026-12-10",
  "sourceUrl": "https://github.com/RitOnchain/awesome-free-ai-apis",
  "sources": {
    "providers": "https://raw.githubusercontent.com/RitOnchain/awesome-free-ai-apis/main/data/providers.json",
    "models": "https://raw.githubusercontent.com/RitOnchain/awesome-free-ai-apis/main/data/models.json",
    "ended": "https://raw.githubusercontent.com/RitOnchain/awesome-free-ai-apis/main/data/ended.json"
  },
  "license": {
    "code": "MIT",
    "data": "CC BY 4.0",
    "attribution": "Awesome Free AI APIs by @RitOnchain - https://github.com/RitOnchain/awesome-free-ai-apis"
  },
  "counts": { "providers": 89, "models": 504, "ended": 26 },
  "graveyard": { "count": 26, "latestEnded": "2026-12-08" },
  "_generated": "scripts/sync-free-ai-apis.mjs — do not edit by hand"
}
```

派生规则：`lastVerified = max(providers[].verified)`；`counts` = 三数组长度；`graveyard.latestEnded` = `ended[].ended` 中可解析为 `YYYY-MM-DD` 的最大值（忽略 `Before Aug 2026` / `date n/a`）；`license.attribution` 逐字抄上游 LICENSE。

### 3.3 `scripts/sync-free-ai-apis.mjs` 契约（纯 Node 22 内置模块，零依赖）

```
node scripts/sync-free-ai-apis.mjs              # 拉取 → 校验 → diff → 骤降保护 → 原子写
node scripts/sync-free-ai-apis.mjs --dry-run    # 拉取 + 校验 + 打印 diff，不写盘
node scripts/sync-free-ai-apis.mjs --check      # 不联网，只用 readJsonSafe 校验本地 4 文件
```

内部纯函数（便于 `--check` 与日志复用）：

```
fetchSource(url, timeoutMs = 20000) -> string        // 非 2xx/网络错 throw
validateProviders(arr) -> { ok, errors, warnings }    // 硬失败清单见 DESIGN §3.2
validateModels(arr)    -> { ok, errors, warnings }
deriveMeta(providers, models, ended, prevMeta) -> ApiMeta
computeDiff(prev, next) -> { providersAdded, providersRemoved, providersChanged,
                             modelsAdded, modelsRemoved, modelsChanged,
                             lastVerifiedFrom, lastVerifiedTo, contentChanged: boolean }
guardDrop(prevCounts, nextCounts) -> void            // 触发则 throw
writeAll(files) -> void                              // writeJsonAtomic × 3（+ meta）
```

**退出语义**：`--check` 只校验不联网；`--dry-run` 联网但不写；默认模式仅在 `contentChanged === true` 时写盘并打印 `wrote ...`，否则打印 `[free-ai-apis] no changes (checkedAt=...)` 且 `exit 0`、不写任何文件。任何 hard fail / 骤降 → `exit 1`、零写入。

---

## 4. 程序调用流程（Mermaid）

### 4.1 每日增量同步流程（GitHub Actions → 数据落盘 → 发版）

```mermaid
flowchart TD
    A["cron 0 18 * * *<br/>或 workflow_dispatch"] --> B["sync-data.yml<br/>job: sync-free-ai-apis<br/>(concurrency: daily-data-sync)"]
    B --> C["actions/checkout + setup-node 22"]
    C --> D["node scripts/sync-free-ai-apis.mjs"]
    D --> E["fetch 3 URLs<br/>AbortSignal.timeout 20s"]
    E -->|"任一失败/非2xx"| X["exit 1，零写入<br/>job FAIL → push-all skipped<br/>旧数据安全保留"]
    E --> F["validateProviders / validateModels<br/>硬失败清单 + 软警告"]
    F -->|"硬失败"| X
    F --> G["guardDrop<br/>新数量 < 旧 × 0.8 ?"]
    G -->|"骤降"| X
    G --> H["readJsonSafe 读旧快照<br/>computeDiff 按 id / (provider,id) 比对"]
    H --> I{"contentChanged ?"}
    I -->|"否"| J["打印 no changes (checkedAt=...)<br/>不写盘，exit 0"]
    I -->|"是"| K["deriveMeta<br/>fetchedAt=now ISO,<br/>lastVerified=max(verified)"]
    K --> L["writeJsonAtomic × 4<br/>tmp + rename，失败清 tmp"]
    L --> M["git add public/data/free-ai-apis/*.json<br/>git diff --staged --quiet"]
    M -->|"无 diff"| J
    M -->|"有 diff"| N["commit + upload artifact<br/>free-ai-apis-data"]
    N --> O["push-all: 下载 *-data artifact<br/>validate-data-json.mjs 护栏"]
    O --> P["统一 commit & push（3 次重试）<br/>→ Vercel 部署 → 页面快照行更新"]
    P --> Q["⚠ 不写台账 / 不改 content-lastmod.json<br/>sitemap lastmod 保持原真实日期"]
```

### 4.2 用户筛选交互流程（SSR 索引 + CSR 组件 + URL 状态）

```mermaid
sequenceDiagram
    participant U as 用户浏览器
    participant P as app/tools/[tool]/page.tsx (server)
    participant S as FreeAiApiFinderStaticIndex (server)
    participant L as ToolDetailLayout (client, SSR)
    participant TL as ToolLoader (client, CSR)
    participant F as FreeAiApiFinderTool (client)
    participant D as lib/free-ai-apis.ts (纯函数)

    U->>P: GET /tools/free-ai-api-finder?proto=anthropic&nocard=1
    P->>P: generateStaticParams 已含新 id；直查 toolMeta；buildToolJsonLd
    P->>L: 渲染 children（包含 S 元素）
    L->>L: SSR 输出 H1 / Quick Answer / desc / JSON-LD
    P->>S: SSR 渲染（构建期 import providers.json）
    S->>S: 输出快照行 + 89 个 provider 名（details 默认收起）
    S-->>U: HTML 含完整 provider 名（满足 DoD）
    P->>TL: SSR 首帧 Component=null ⇒ 输出空
    P-->>U: 完整 HTML（Hero + 名录 + 正文段）
    Note over U,TL:  hydration 后进入 CSR
    U->>TL: useEffect → componentLoaders["free-ai-api-finder"]()
    TL->>F: 动态 import 完成，挂载组件
    F->>F: parseFinderState(window.location.search) 恢复筛选
    F->>D: filterProviders / filterModels / groupModelsByFamily
    D-->>F: 结果 + Showing X of 89 providers
    F-->>U: 渲染 FilterBar + Tabs + 卡片/聚合行
    U->>F: 切换筛选（如点 No card）
    F->>D: 重新 useMemo 派生
    F->>F: toQueryString(state) → history.replaceState（不刷历史）
    F-->>U: 结果数更新；空态时显示 Clear all filters
    U->>F: 点 provider 卡片 → 抽屉；点 Copy
    F->>F: navigator.clipboard.writeText + toast.success("Copied")
    Note over F: popstate 时重新 parseFinderState（分享链接可还原）
```

### 4.3 T1 接线精确位置（`app/tools/[tool]/page.tsx`）

```tsx
// 顶部新增：
import FreeAiApiFinderStaticIndex from "@/components/tools/FreeAiApiFinderStaticIndex";

// 非图片工具分支（第 108–114 行）改为：
return (
  <ToolDetailLayout toolId={tool} categorySlug={categorySlug} meta={meta} jsonLd={jsonLd} externalUrl={meta.url} author="Craftisle Team">
    <ToolLoader toolId={tool} />
    {tool === "free-ai-api-finder" ? <FreeAiApiFinderStaticIndex /> : null}
    <ToolDetailSections toolId={tool} />
  </ToolDetailLayout>
);
```

> **注意**：`FreeAiApiFinderStaticIndex` 必须保持 server 组件（文件里**不要**写 `"use client"`），以构建期 import 读 JSON；它作为 `ToolDetailLayout` 的 children 传入是合法的 RSC 嵌套，不要为了"统一"而改成 client 组件，否则丢失 SSR 保证。

---

## 5. 有序任务列表（给工程师执行的清单）

> 划分原则：**UI 优先（用户硬要求）→ 数据脚本 → 自动化 → 闸门 → 验证**，每任务可独立成 1 个 commit，便于分批 review/回滚。
> 开工前置：① `git pull` 同步 `origin/main`（本地落后 7 提交）；② 处理 `audit-baselines/word-count.json` 的既有脏改动（建议 `git checkout -- audit-baselines/word-count.json`，非本方案产物）。

---

### T1 — UI 组件 + 种子数据 + 注册接线（P0，先做）

**涉及文件（10 个）**
新建：`public/data/free-ai-apis/{providers,models,ended,meta}.json`、`lib/free-ai-apis.ts`、`components/tools/FreeAiApiFinderTool.tsx`、`components/tools/FreeAiApiFinderStaticIndex.tsx`
修改：`lib/tool-components.tsx`、`lib/tools.ts`、`app/tools/[tool]/page.tsx`

**要做什么**

1. 从 `/tmp/{providers,models,ended}.json` 复制三份种子到 `public/data/free-ai-apis/`；手写 `meta.json`（§3.2 的值，`_generated` 字段必须有，提醒勿手改）。
2. 实现 `lib/free-ai-apis.ts`：§3.1 的全部类型 + 常量 + 纯函数；代码头加 CC BY 4.0 数据署名注释。
3. 实现 `FreeAiApiFinderTool.tsx`（`"use client"`）。**视觉/交互规范（硬性，必须逐条满足）**：
   - **组件复用**：`Button`（`variant="outline"` 做筛选 chip、`default` 做主操作）、`Badge`（tier/new/flags/anthropic）、`Tabs` + `TabsList/TabsTrigger/TabsContent`（Providers/Models + Snippet 三选一）、`Input`（Search）、`Card` 或 `GlassCard`（provider 卡片）、`Sheet`（详情抽屉，**自带 role=dialog / Esc 关闭 / 点遮罩关闭**）、`Tooltip`（fetchedAt 说明、flag 解释）、`Collapsible`（窄屏筛选折叠与 SSR 名录）、`Select`（model type / context）、`Checkbox` 或 `Switch`（No card / No phone / No account / Vision only / Protocol）、`Separator`、`Skeleton`（可选过渡）。
   - **配色/间距/圆角：沿用原站 token**，禁止自定义色板。只用 `bg-card`、`bg-muted/30`、`border`、`text-muted-foreground`、`text-primary`、`rounded-xl`、`hover:shadow-md`、`transition`、`prose prose-sm`；图标一律 `lucide-react`；toast 一律 `import { toast } from "sonner"`（全局 Toaster 已在 `app/layout.tsx:119` 挂载，不要自带）。
   - **首屏必须呈现（按此顺序）**：① 快照行 `Data snapshot: 2026-12-10 · 89 providers · 504 models`（`lastVerified/counts` 读 meta）；② 若 `staleDays(meta.lastVerified) > 90`，其下紧接黄色横幅 `Data snapshot is older than 90 days — verify at the provider`；③ 筛选条（Free type 4 段 / Signup 三开关 / Protocol 两开关 / Model type + Vision + Context / Search + Clear all）；④ 结果计数 `Showing X of 89 providers` + Tab；⑤ 卡片/聚合结果；⑥ 合规 footer。
   - **卡片内容**：name + tier/new/anthropic 徽章 + `free_offer` + `rate_limit` + `quota` + `signup` + flags 徽章（按 `FLAG_META` 映射，7 种**全部可见不隐藏**）+ `verified` + `Get key ↗`（`key_url`，`target=_blank rel="noopener noreferrer"`）+ `Copy base URL`（`base_url` 为空则隐藏）+ `Details`。
   - **Models tab**：按 `family` 聚合，行内 `#free providers` / max context / vision / types chips，展开显示宿主列表（local-* 标 "Local runtime"），排序 `#providers↓ → context↓ → name↑`。
   - **抽屉**：头部徽章 → 链接 → 字段（有值才显示）→ `notes` + `verification` → flags 解释 → 3 个复制片段（cURL / Python / Claude Code env）；片段只含 `<YOUR_API_KEY>` / `$API_KEY`，**绝不含真实 key**；`modelId` 取该 provider 首个 hosted chat model，缺失则 `<model-id>`；`anthropic_url` 空时用 `base_url` 并给一行提示。
   - **复制反馈**：`navigator.clipboard.writeText` 成功 `toast.success("Copied")`，失败 `toast.error("Copy failed")`；1.5s 内不重复提示。
   - **空态/加载态**：无匹配 → `No providers match these filters` + `Clear all filters`；`base_url` 空 → `No base URL published`；加载由 ToolLoader 的 `Loading...` 承担。
   - **响应式**：卡片 `grid-cols-1 md:grid-cols-2`；筛选条窄屏（`<md`）用 `<Collapsible>` 收进 "Filters" 按钮，宽屏常驻；抽屉在移动端全宽。
   - **可访问性**：筛选控件 `aria-pressed` / 语义 checkbox；Search 有 `<label>` 或 `aria-label`；抽屉 `Sheet` 自带 dialog 语义。
   - **合规 footer（SSR 不可见但 CSR 必须）**：`Data © RitOnchain — Awesome Free AI APIs · CC BY 4.0 · Source ↗`（回链 `sourceUrl`）+ `Free tiers change without notice; verify terms at the provider. This is a directory, not a service provider. Not affiliated with or endorsed by any provider.`
   - **URL query**：只写非默认值，固定 key 顺序 `tier,nocard,nophone,noaccount,proto,mtype,vision,ctx,q,tab,p`；初始化读 `window.location.search`（`typeof window` 兜底，无 hydration mismatch）；变更用 `history.replaceState`；监听 `popstate`。
4. 实现 `FreeAiApiFinderStaticIndex.tsx`（**server 组件，无 `"use client"`**）：构建期 import `providers.json` + `meta.json`，输出一个 `<section>`：快照行（与 CSR SnapshotBar 同文案）+ `<details>` "All 89 providers in this snapshot"，按 tier 分组列出**全部 89 个 provider 名**（文本节点直接出现在 HTML 中，默认收起只为视觉，不影响 grep 与 SEO）。
5. 在 `lib/tools.ts` 新增 `toolMeta["free-ai-api-finder"]`：`icon: "🧭"`、`badge: "Directory"`（可选）、`category: CATEGORIES.dev`、`stars: 4`、`relatedTools: ["dev-playground","json-studio","curl-to-code","http-status"]`（均已存在）；文案骨架：`seoTitle` = `Free AI API Finder — 89 Free LLM APIs by Card, Protocol & Model`；`seoDesc` ≤160 字符；`description` 2~3 段含 **CC BY 4.0 署名与回链**并用 `directory / index / find / compare` 措辞；`howToUse` 3 步（选约束 → 看结果/细节 → 复制片段）；`useCases` 3 条；`faq` 5~6 条（真的免费吗 / 数据多久更新 / Anthropic 怎么配 / flags 含义 / 你们是否提供 API→明确否 / 为何有些无 quota）；总词数 ≥150（预算 ~360 词）。
6. `lib/tool-components.tsx` 加 loader 1 行；`app/tools/[tool]/page.tsx` 按 §4.3 接线。

**验收点**
- `npx tsc --noEmit`（或 `npm run audit:types`）通过；`npm run build` 能产出新工具页。
- `npm run audit:pages` 无「幽灵工具 / orphan loader」P0；`relatedTools` 全部为已存在 slug；`seoDesc ≤160`。
- 本地 `curl -s http://localhost:3000/tools/free-ai-api-finder | grep -c "Agnes AI"` ≥1，且抽查 5 个 provider 名全命中（验证 SSR 索引块生效）。
- 交互核对：`?nocard=1` → 82；`?proto=anthropic` → 10；`?noaccount=1` → 1（BlockRun）；`?tier=permanent` → 32；切 Tab 计数正确。
- 快照行与过期横幅文案/阈值（`STALE_AFTER_DAYS=90`）正确；footer 含 `CC BY 4.0` + 回链 + 免责。
- 复制片段中 grep 不到真实 key；`base_url` 为空的 6 家不显示 Copy 按钮。

---

### T2 — 同步脚本（每日增量语义）（P0）

**涉及文件（2 个）**：新建 `scripts/sync-free-ai-apis.mjs`；修改 `package.json`（加 `sync:free-ai-apis` / `check:free-ai-apis`）

**要做什么**
1. 按 §3.3 契约实现脚本。**必须** `import { readJsonSafe, writeJsonAtomic } from "./lib/data-io.mjs"`；3 个源 URL 从 `meta.sources` 读（或同值常量）；`fetch(url, { signal: AbortSignal.timeout(20000) })`。
2. 校验：硬失败（非数组/空数组/`id` 缺失或重复/`tier` 越界/boolean 字段非 boolean/`verified` 格式/`flags` 非 string[]/models 缺 `provider,name,id/type` 越界/`context` 非 `number|null`）→ `exit 1` 零写入；软警告（未知 tier/type/flag 保留原值）照常写。
3. 骤降保护：`providers.length < prev.length × 0.8` 或 `models.length < prev.length × 0.8` → 打印原因、`exit 1`、零写入；阈值可用 `FREE_API_DROP_GUARD`（默认 `0.8`）覆盖。**无白名单**（理由 D9），但脚本头注释与 `meta._generated` 明示"自动生成，勿手改"。
4. diff：`providers` 按 `id`（新增/移除/字段内容变化用 `JSON.stringify` 比较）；`models` 按 `provider + "\u0000" + id`；`meta` 的 `lastVerified` 旧→新。仅当三者有任一内容变化才写盘；`fetchedAt = new Date().toISOString()` 只在写盘时更新（D3）。无变化只打印 `checkedAt`，不写文件。
5. 原子写全部 4 文件（含 meta），任一失败由 `writeJsonAtomic` 抛错 → 脚本 `exit 1`。
6. 日志格式：`[free-ai-apis] providers 89 (+1 -0) models 504 (+3 -2) lastVerified 2026-12-10 → 2026-12-11` / `[free-ai-apis] wrote ...` 或 `[free-ai-apis] no changes (checkedAt=...)`。
7. `package.json` scripts 增加三条命令（默认 / `--dry-run` / `--check`）。

**验收点**
- `node scripts/sync-free-ai-apis.mjs --check` 对种子文件 exit 0。
- 断网/伪造 404/超时执行默认模式 → `exit ≠ 0` 且四份 JSON 的 md5 不变（不覆盖旧数据）。
- 人为把 upstream 响应改成 providers 只有 60 条（骤降）→ `exit 1`、零写入、日志含骤降提示。
- `--dry-run` 联网成功但不写盘；内容无变化时重复执行 → 日志 `no changes`、`git status` 干净。
- `npm run validate:data` 通过（新 JSON 合法）。

---

### T3 — 每日 workflow 接入（P0）

**涉及文件（1 个）**：`.github/workflows/sync-data.yml`

**要做什么**
1. 新增 job `sync-free-ai-apis`（放在 `update-awesome` 之后即可），完全复用现有 job 模板：
   - `actions/checkout@v4`（`fetch-depth: 0`, `token: secrets.GITHUB_TOKEN`）→ `actions/setup-node@v4`（node 22）→ `node scripts/sync-free-ai-apis.mjs`（`timeout-minutes: 10`）。
   - commit step：`git config user.name "craftisle-bot"` / `email "bot@craftisle.com"`；`git add public/data/free-ai-apis/*.json || true`；`git diff --staged --quiet` → `echo "changed=false|true" >> $GITHUB_OUTPUT`；有变更才 `git commit -m "chore(data): sync free AI APIs ($(date +'%Y-%m-%d'))"`。
   - `outputs.has_changes: ${{ steps.commit.outputs.changed }}`。
   - upload artifact：**name 必须是 `free-ai-apis-data`**（`push-all` 用 `pattern: '*-data'` 收），path `public/data/free-ai-apis/*.json`，`retention-days: 1`。
2. `push-all` 的 `needs` 数组追加 `sync-free-ai-apis`；`if` 条件追加 `needs.sync-free-ai-apis.outputs.has_changes == 'true'`。**不要**改并发组、cron、或其他 job。
3. 在 workflow 顶部注释补一行说明本 job 的"无变化不 commit"语义与骤降保护。

**验收点**
- YAML 语法正确（可用 `actionlint` 或 GitHub UI 校验）；`workflow_dispatch` 手动触发后 job 绿。
- 手动跑两次：第一次有变更 → artifact 上传 + push-all push；第二次无变更 → `changed=false`、push-all 因全 false 被 skip、**零新 commit**。
- 模拟上游失败（临时改 URL 为 404）→ 脚本 job FAIL、push-all skipped、`git log` 无新数据 commit。
- 确认 `push-all` 的 `validate-data-json.mjs` 步骤覆盖新目录（该脚本递归扫 `public/data`，无需改）。

---

### T4 — 台账/门禁适配（P0）

**涉及文件（4 处）**：`scripts/audit-related-tools.mjs`、`lib/tools.ts`（入链）、`data/ledger-snapshot.json` + `data/content-lastmod.json`（由脚本生成）、仓库外 `../growth-ledger.json`

**要做什么**
1. `scripts/audit-related-tools.mjs`：`BASELINE` 189 → **190**，注释补 `2026-12-17: 189 → 190（free-ai-api-finder）`（仿现有 176→189 写法）。**不要**只设环境变量 `AUDIT_RELATED_BASELINE` 蒙混过关。
2. `lib/tools.ts`：给 `dev-playground`、`curl-to-code`（或同类 1~2 个）的 `relatedTools` 加入 `"free-ai-api-finder"`，使新工具入度 >0（避免孤儿页观察项；现有 `mergeRelatedTools` 会自动补位到 8）。
3. 台账登记：在仓库外 canonical `../growth-ledger.json` 追加 `{ "id": "2026-12-17-free-ai-api-finder", "date": "<实际上线日 YYYY-MM-DD>", "target": "/tools/free-ai-api-finder" }`；然后本地跑 `npm run sync:lastmod`（**必须**在有 canonical 台账的机器上跑，CI 只有镜像），生成 `data/ledger-snapshot.json` 与 `data/content-lastmod.json`。
4. 跑全套闸门：`npm run validate:data`、`audit:pages`、`audit:related`、`audit:sitemap`、`audit:schema`、`audit:overrides`、`audit:word-count`、`check:lastmod`、`audit:types`、`audit:handwritten`。

**验收点**
- `audit:related` PASS：有效 slug 190、无死链/幽灵宿主；入度列表里 `free-ai-api-finder` 不再为 0。
- `check:lastmod` PASS 且打印 `source=...` 明确；`data/content-lastmod.json` 含 `"https://craftisle.com/tools/free-ai-api-finder": "<上线日>"`（**不是构建日、不是 now**）。
- `audit:pages` / `audit:sitemap` / `audit:schema` / `validate:data` / `audit:types` 全绿。
- `audit:word-count` 若刷新 `audit-baselines/word-count.json` 的 `generatedAt`，按仓库惯例 `git checkout -- audit-baselines/word-count.json` 回滚（**不要**把时间戳当成果提交）；`node_modules` 缺 esbuild 的假红如实标注、不谎报为回归。

---

### T5 — 构建 + 线上读回验证（P0，收尾）

**涉及文件（无新增代码，仅执行与确认）**

**要做什么**
1. 按仓库落地顺序：内容改动 → 台账 → `sync:lastmod` → `check:lastmod` → `git commit` → `git push` → 等 Vercel 部署 **READY**。
2. `npm run build`（内部 `next build --webpack`）本地通过。
3. 线上读回（**HTTP 200 ≠ 生效，必须读 HTML**）：
   - `curl -sL https://craftisle.com/tools/free-ai-api-finder | grep -c "Agnes AI"` ≥1；再抽 5 个 provider 名 grep 全命中。
   - 同页 HTML 含 `Data snapshot`、`CC BY 4.0`、`github.com/RitOnchain/awesome-free-ai-apis`。
   - 带 query 读回：`?nocard=1` 等计数与本地一致（CSR 部分可在浏览器/无头验证）。
4. 确认 `/tools` 与 `CATEGORIES.dev` 分类索引出现新工具；确认 `/directory/search` 可搜到（设计文档 §12 开放项，验收时确认，不阻塞）。
5. 若线上未生效，按 ISR `revalidate=7200` 最多等 2 小时或重新部署，**不要**用 `vercel CLI` 手动部署（仓库纪律）。

**验收点**
- PRD §8 全部 DoD 勾选项满足；`check:lastmod` 在 CI 绿。
- 每日同步 job 已并入 `sync-data.yml`，`workflow_dispatch` 可手动验证（可在上线后首个凌晨自动跑前先手动跑一次 `--dry-run` 确认出网链路）。

---

## 6. 依赖包列表（预期零新增，已确认）

**结论：零新增依赖。** 逐项确认：

| 用途 | 已有依赖 | 确认 |
| --- | --- | --- |
| UI 框架 | `next@^16.1.0-canary.19`、`react@^18.3.1` | ✅ |
| 基础组件 | `@radix-ui/react-{tabs,dialog,select,checkbox,switch,tooltip,collapsible,separator,scroll-area,toggle-group}` | ✅ 全部在 `package.json` |
| 卡片 / 抽屉 | `components/ui/glass-card.tsx`、`vaul@^0.9.1`（Sheet 底层） | ✅ |
| 图标 | `lucide-react@^0.414.0` | ✅ |
| Toast | `sonner@^1.7.4` + `@/components/ui/sonner` + `app/layout.tsx:119` 全局挂载 | ✅ |
| 样式 | `tailwindcss@^3.4.6`、`clsx`、`tailwind-merge`、`class-variance-authority` | ✅ |
| 同步脚本 | Node 22 内置 `fetch` / `AbortSignal.timeout` / `node:fs` / `node:path`（package.json `engines.node = 22.x`） | ✅ 无需 `node-fetch`/`axios`/`zod` |
| 原子写 | 仓库内 `scripts/lib/data-io.mjs`（`writeJsonAtomic` / `readJsonSafe`） | ✅ |

> 工程师若发现需要新增任何包，**先停下来回报 team-lead**，不要擅自 `npm install`。

---

## 7. 共享知识（跨文件约定，工程师必读）

1. **字段命名**：上游字段一律 snake_case 原样保留（`base_url`/`key_url`/`free_offer`/`rate_limit`/`openai_compatible`/`anthropic_url`/`extra_setup`/`verified`）。**禁止**在 TypeScript 层 camelCase 重命名。唯一派生字段在 `meta.json`。
2. **slug / 路由**：`free-ai-api-finder`，URL `/tools/free-ai-api-finder`；**不新建** `app/tools/free-ai-api-finder/page.tsx`（静态段遮蔽动态段 + 双 meta 源，仓库已有教训）。
3. **import 别名**：一律 `@/*` → 项目根（`@/components/ui/button`、`@/components/tools/FreeAiApiFinderTool`、`@/lib/free-ai-apis`）。脚本用相对路径 `./lib/data-io.mjs`。
4. **URL query keys（固定顺序）**：`tier, nocard, nophone, noaccount, proto, mtype, vision, ctx, q, tab, p`；只写非默认值；`history.replaceState` + `popstate`。
5. **flag 徽章映射（`FLAG_META`，7 种，缺一不可）**：
   | flag | label | tone |
   | --- | --- | --- |
   | `limited-time` | Limited time | warn |
   | `logs-prompts` | Logs prompts | warn |
   | `amount-unpublished` | Amount unpublished | info |
   | `models-unconfirmed` | Models unconfirmed | info |
   | `base-url-unconfirmed` | Base URL unconfirmed | info |
   | `terms-unpublished` | Terms unpublished | info |
   | `not-chat` | Not chat | info |
   出现**未知 flag 时**：组件用 `flag.replace(/-/g," ")` 兜底显示为 info 徽章（与脚本"保留原值"的软警告对齐）。
6. **日期口径**：`verified` / `lastVerified` / `meta` 里的日期都是 `YYYY-MM-DD`（上游原样）；`fetchedAt` / `checkedAt` 是 ISO 8601 UTC（`new Date().toISOString()`）。过期阈值 `STALE_AFTER_DAYS = 90`，基于 `lastVerified` 而非 `fetchedAt`。
7. **合规措辞**：只用 `directory / index / find / compare / filter`；**禁用** `we provide free API`、`our API`、任何暗示主站提供服务的表述。三处署名：`meta.license.attribution`、CSR footer、`toolMeta.description`。
8. **lastmod 铁律**：禁止 `lastModified: now`；sitemap lastmod 只能来自 `data/content-lastmod.json`（台账真实日期）。**每日数据同步不写台账、不跑 `sync:lastmod`**。数据时效性只在页面内呈现。
9. **脚本铁律**：失败 `exit 1`、零写入；用 `readJsonSafe` 读旧数据、`writeJsonAtomic` 写新数据；无变化不写盘、不 commit；`--dry-run` / `--check` 必须可用。
10. **注册三件套缺一不可**：`lib/tools.ts` 的 `toolMeta` 条目 + `lib/tool-components.tsx` 的 loader + `app/tools/[tool]/page.tsx` 的 SSR 索引接线；少任一项 `audit:pages` 会报幽灵工具/orphan。
11. **闸门副作用**：`audit:word-count` 会刷新 `audit-baselines/word-count.json` 的 `generatedAt`，按惯例回滚；esbuild 缺失导致的假红如实标注。
12. **origin/main 新机制**：`lib/tool-privacy.ts` 的 `isLocalTool(id, external)` 对新工具默认 true（符合"Runs locally"），无需为它加特殊配置；若未来给该工具加 `external: true` 会被过滤器排除。

---

## 8. 待明确事项（均不阻塞 P0）

| # | 事项 | 现状 / 建议 | 阻塞性 |
| --- | --- | --- | --- |
| Q1 | slug / 名称最终采用 | 建议保持 `free-ai-api-finder`；备选 `free-llm-api-finder`（PRD §12） | 不阻塞：T1 按此 slug 做；若改需同步改 `toolMeta` key、loader key、query 文档、台账 target |
| Q2 | 数据同步负责人 | 已自动化为每日 cron；但**骤降保护触发后需要人工确认**（job 会 FAIL 并阻断 push）。建议主理人订阅 workflow 失败通知 | 不阻塞 P0；建议上线前明确告警接收人 |
| Q3 | `/directory/search` 可搜到 | 预计自动收录，T5 验收时确认 | 不阻塞 |
| Q4 | 骤降阈值 `0.8` | 设计取值；脚本做成 env `FREE_API_DROP_GUARD` 可覆盖，运行一周后按实际波动调整 | 不阻塞 |
| Q5 | `fetchedAt` 的 UI 展示精度 | 设计建议：主快照行显示 `lastVerified`，`fetchedAt` 放 `Tooltip`（"Last checked"）。工程师可按视觉微调，但**不得**把 `fetchedAt` 当作"数据核验日"展示 | 不阻塞 |
| Q6 | 上游 LICENSE 署名文案是否更新 | `meta.license.attribution` 逐字抄上游 LICENSE；T2 每次同步应保持"从上游 derivation"而非硬编码 | 不阻塞 |
| Q7 | 工作区脏改动与本地落后远程 | 工程师开工前 `git pull` + 处理 `audit-baselines/word-count.json`；架构师未触碰 | 开工前置，非设计阻塞 |

---

## 9. 任务依赖图

```mermaid
graph LR
    PRE["开工前置<br/>git pull + 处理脏改动"] --> T1
    T1["T1 UI 组件 + 种子数据<br/>+ 注册接线"] --> T2
    T2["T2 同步脚本<br/>每日增量语义"] --> T3
    T3["T3 workflow 接入"] --> T4
    T4["T4 台账/门禁适配"] --> T5
    T5["T5 构建 + 线上读回"]
    T1 -. "种子数据是 T2 的输入基线" .-> T2
    T3 -. "每日同步不写台账（D5）" .-> T4
```

> 依赖说明：T1 必须最先（用户硬要求 UI 优先，且种子数据是 T2 diff 的对比基线）；T2→T3 是"脚本先行、workflow 才能调"；T4 依赖 T1（新 slug 才能改 BASELINE 与入链）；T5 收尾。任务间无环，可逐 commit 回滚。

---

## 10. 一句话交付摘要

**T1 把界面和 SSR 名录先做出来并接线跑通 → T2 用原子写 + diff 驱动 + 骤降硬闸的脚本接管数据 → T3 挂到已有每日 workflow（无变化零 commit）→ T4 把 189→190 与台账一次性对齐（此后每日同步不再碰台账）→ T5 构建 + 线上读回 HTML 验证；全程零新增依赖、零运行时上游请求、三处 CC BY 4.0 署名不打折。**
