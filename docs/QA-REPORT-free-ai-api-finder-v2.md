# QA 报告 v2 — Free AI API Finder 增量（4 个本地 commit）

> 验证人：严过关（Yan）· QA 工程师 · 独立验证（不采信工程师自报）
> 日期：2026-12-17
> 仓库：`/Users/Lenovo/Projects/craftisle-app`
> 被验对象：HEAD `e8b0ab15`（基于 `fdd9413c`，**未 push**，`origin/main` 仍是 `fdd9413c`）
> 验收依据：`docs/ARCHITECTURE-free-ai-api-finder-v2.md`（§4 验收点 / §5 门禁影响 / §6 验收清单）
> 验证纪律：只读 + 只跑命令；**未 commit、未 push、未回滚工程师改动**；验证副作用（`audit:word-count` 刷 baseline 时间戳）已 `git checkout --` 回滚

---

## 0. 判定摘要

| 项 | 结果 |
| --- | --- |
| **智能路由判定** | **Engineer（仅 1 项 P1 非阻断偏差，可选修复）** — 其余全部 PASS，无 FAIL |
| 检查项总数 | **44 项** |
| PASS | **42** |
| FAIL（功能/验收不达标） | **0** |
| 偏差（与架构文档断言不符，但门禁未红） | **1**（D-11，新增 1 条 P1） |
| 未验证（超出本机能力，留给主理人真实链路） | **1**（C-5 告警真实触发） |
| 遗留风险 / 观察项 | 5 条（见 §6） |

> 一句话结论：**4 个 commit 的功能实现、SEO/路由/导航、QA §E 六修、CI 告警静态结构、十道门禁、纯函数回归全部达标；唯一偏差是 `audit:pages` 新增了 1 条 P1（`FreeAiApiFinderStaticIndex` 被判为「未接上的孤儿组件」），与架构 §5「不新增 P1」的断言不符，1 行白名单可修，不阻断上线。**

---

## A. 路由 / 导航 / SEO（T1）— 8/8 PASS

### A-1 commit 与文件范围 — PASS

```
$ git log --oneline -6
e8b0ab15 (HEAD -> main) chore(seo): point the finder ledger action at /api-finder and guard the new page
854520fc feat(ci): open/append a ci-failure issue when a pipeline fails
fffcf4bb fix(api-finder): land QA section E items 1/2/4/5/6 (item 3 kept by design)
5f02c5e7 feat(api-finder): serve Free AI API Finder at standalone /api-finder route
fdd9413c (origin/main, origin/HEAD) chore(data): daily sync (2026-12-17 14:03)
```

`git show --stat` 逐 commit 文件范围与架构 §2 对照：

| commit | 文件 | 架构 §2 预期 | 一致 |
| --- | --- | --- | --- |
| `5f02c5e7` | `app/(marketing)/api-finder/page.tsx`(新) / `app/sitemap.ts` / `app/tools/[tool]/page.tsx` / `components/layout/mobile-nav.tsx` / `components/layout/navbar.tsx` / `config/marketing.ts` / `lib/tool-seo.ts` / `next.config.js` = **8 文件** | T1 = 8 文件 | ✅ |
| `fffcf4bb` | `components/tools/FreeAiApiFinderTool.tsx` / `lib/free-ai-apis.ts` / `styles/globals.css` / `tailwind.config.ts` = **4 文件** | T2 = 4 文件 | ✅ |
| `854520fc` | `.github/actions/notify-ci-failure/action.yml`(新) / `.github/workflows/seo-cron.yml` / `.github/workflows/sync-data.yml` = **3 文件** | T3 = 3 文件 | ✅ |
| `e8b0ab15` | `data/content-lastmod.json` / `data/ledger-snapshot.json` / `lib/tools.ts` / `scripts/audit-schema.mjs` / `scripts/sync-content-lastmod.mjs` = **5 文件** | T4 = 5 文件 | ✅ |

`git status --short` → 仅 `?? docs/ARCHITECTURE-free-ai-api-finder-v2.md`（架构师产出），工作区干净。

### A-2 `app/(marketing)/api-finder/page.tsx` 结构 — PASS

- server component：**无** `"use client"` 指令（文件内 3 处 `"use client"` 字面量均在注释里，用于「不要加」的提醒）
- 自行 `export const metadata`，显式 `canonical: standaloneToolUrl(TOOL_ID)`（第 49 行）
- JSON-LD **只输出一次**（第 66-69 行，文件内唯一一处 `<script type="application/ld+json">`）
- **未 import** `ToolDetailLayout` / `ToolLoader`（grep 命中的 5 处全是注释）

### A-3 `next.config.js` 308 收口 — PASS

```js
// next.config.js:152
{ source: "/tools/free-ai-api-finder", destination: "/api-finder", permanent: true },
```
位于 `redirects()` 数组末尾（`batch-background-remover` 之后），`permanent: true` ✅，附 8 行注释说明 308 语义与「勿改 301」。

### A-4 `config/marketing.ts` mainNav — PASS

`mainNav` 由 6 项 → **7 项**，`{ title: "API Finder", href: "/api-finder" }` 插在 `Tools` 之后 ✅。

### A-5 构建产物 `.next/server/app/api-finder.html`（138,585 B）— PASS

| 断言 | 实际 |
| --- | --- |
| `Agnes AI` 命中 | ✅ 1 处（SSR 名录块） |
| 89 个 provider 名全进 HTML | ✅ **89/89**（逐条比对 `providers.json` 的 `name`，含 HTML 实体转义） |
| `Data snapshot` | ✅ 存在（`SnapshotBar`，含 `dateTime:"2026-12-10"` / `89 providers` / `504 models`） |
| `CC BY 4.0` | ✅ 1 处 |
| 逐字署名 | ✅ `github.com/RitOnchain/awesome-free-ai-apis` 1 处 |
| 逐字免责 | ✅ `Not affiliated with or endorsed by any provider` 1 处 |
| **不含** `your files never leave your device` | ✅ **0** |
| `<link rel="canonical" href="https://craftisle.com/api-finder">` | ✅ 精确命中 |
| JSON-LD 脚本数 | ✅ **1 个** `<script type="application/ld+json">`（另一处 `application/ld+json` 字符串是 Next 的 RSC flight 载荷，不是第二个标签） |
| SoftwareApplication | ✅ `"@type":["SoftwareApplication","WebApplication"]` |
| FAQPage / HowTo / BreadcrumbList | ✅ 各 1；面包屑 = `Home → API Finder`（2 级，`item` 指向 `https://craftisle.com/api-finder`） |
| JSON-LD `url` 指向新 URL | ✅ `"url":"https://craftisle.com/api-finder"`；整页 **0** 处 `tools/free-ai-api-finder` |
| 首帧骨架 | ✅ `Loading the finder…`（`sr-only`）存在 |
| 首帧**不含** provider 卡片 | ✅ `role="switch"` 0 处、`Get key` 0 处、`Free type`（筛选行）0 处 ⇒ FilterBar / Tabs 未进首帧，只有骨架 |

### A-6 sitemap 产物 — PASS

```
<url><loc>https://craftisle.com/api-finder</loc>
<lastmod>2026-12-17T00:00:00.000Z</lastmod>
<changefreq>weekly</changefreq><priority>0.8</priority></url>
```
- `tools/free-ai-api-finder` 在 sitemap 中出现 **0** 次 ✅
- sitemap 总 URL 数 1408（`<loc>` 计数）

### A-7 `aria-current="page"` — PASS（附 1 条文档不准确，见 §6-R2）

`components/layout/navbar.tsx:68` 与 `components/layout/mobile-nav.tsx:69` 均已加
`aria-current={href === `/${selectedLayout}` ? "page" : undefined}`；mobile 侧另有 `href === ... && "text-primary"`（`:72`）。
**视觉高亮逻辑（`startsWith`）三处未动**（`navbar.tsx:71`、`:81`），符合架构 §3.2 要求。

实测（`next start -p 3111` + curl）：

| 路由 | HTTP | `aria-current="page"` 命中 | 视觉高亮 | 谓词 vs 视觉一致 |
| --- | --- | --- | --- | --- |
| `/api-finder` | 200 | `/api-finder`（navbar + mobile 各 1） | `text-primary bg-primary/8` | ✅ 一致 |
| `/directory` | 200 | `/directory` ×2 | 同上 | ✅ 一致 |
| `/blog` | 200 | `/blog` ×2 | 同上 | ✅ 一致 |
| `/tools/roman-numeral` | 200 | 无 | 无（Tools 项是 `text-foreground/70` 非活跃态） | ✅ 两者一致（都无） |
| `/tools` | 200 | 无 | 无 | ✅ 两者一致（都无） |
| `/` | 200 | 无 | 无 | ✅ 仓库既有行为 |

> 导航项顺序实测（从渲染 HTML 提取 href 序列，navbar 与 mobile-nav 均为）：
> `/` → `/tools` → `/api-finder` → `/directory` → `/blog` → `/about` → `/contact` = **7 项，API Finder 第 3 位** ✅

### A-8 本地起服务验证 308 — PASS

```
$ curl -sI http://localhost:3111/tools/free-ai-api-finder
HTTP/1.1 308 Permanent Redirect
location: /api-finder
Refresh: 0;url=/api-finder

$ curl -sI http://localhost:3111/api-finder
HTTP/1.1 200 OK
x-nextjs-prerender: 1
```
- 架构 §7 R1 的判据（「若仍是 200 则回退 Option B」）**未触发** ⇒ 无需回退
- 服务已 `pkill -f "next start -p 3111"` 终止，复查 `curl → 000`（已下线）✅
- 附注 1：`next start` 打印 `⚠ "next start" does not work with "output: standalone"` 警告，但实测路由行为正确（308/200 均符合预期），仅提示。
- 附注 2（排除误判）：验证过程中我故意探了一条不存在的 slug（`/tools/bash`，非 toolMeta 里的 id），服务端日志随之出现
  `Error: Internal: NoFallbackError at .next/server/app/tools/[tool]/page.js`，HTTP 返回 404 + `_not-found.html`。
  这是 `app/tools/[tool]/page.tsx:30` `export const dynamicParams = false` 的**既有设计行为**（baseline `fdd9413c` 同一行未变，已比对确认），
  即「未在 generateStaticParams 里列出的 slug 直接 404」，**不是本次改动引入的回归**。后台进程最终以 failed 收尾是上述 `pkill` 所致。

---

## B. QA §E 六修（T2）— 7/7 PASS

| # | 断言 | 实际 | 结果 |
| --- | --- | --- | --- |
| B-1 | `grep -c "amber\|sky-" components/tools/FreeAiApiFinderTool.tsx` = 0 | **0** | ✅ |
| B-2 | 4 个布尔筛选换 Radix `Switch`；`role="switch"` 存在 | `import { Switch } from "@/components/ui/switch"`（`:14`）；`SwitchFilter`（`:159-173`，含 `useId()` + `<label htmlFor>`）；调用点 4 处：`:276` No card / `:277` No phone / `:278` No account / `:307` Vision only。`ui/switch.tsx` 基于 `@radix-ui/react-switch` 的 `SwitchPrimitives.Root` ⇒ 渲染 `role="switch"` | ✅ |
| B-3 | `role="group"` 两处 | `:262` `aria-label="Free type"`、`:281` `aria-label="Protocol"` | ✅ |
| B-4 | warning/info CSS 变量 + tailwind 子键 | `styles/globals.css` `:root`（`:32-37`）与 `.dark`（`:79-84`）各 6 个变量齐全；`tailwind.config.ts` `extend.colors` 有 `warning`/`info` 且含 `DEFAULT`+`surface`+`border`（`:44-53`） | ✅ |
| B-5 | 组件改用语义 token | `:131-132` `border-warning-border bg-warning-surface text-warning` / `border-info-* text-info`；过期横幅 `:218` 同款。`bg-card` 仍 3 处（未被 token 化过头） | ✅ |
| B-6 | `formatContext` 导出 + 边界 | `lib/free-ai-apis.ts:161` `export function formatContext`；12 条断言全 PASS（见 §E-1） | ✅ |
| B-7 | Providers Tab placeholder 随 tab 变 + 提示行 | `:334` `aria-label` 随 `state.tab` 切；`:337-339` placeholder `"Provider name, id or website…"` vs `"Model, family or id…"`；`:346-350` 仅 providers tab 渲染提示行 `Providers search covers provider name, id and website. Model names are searchable on the Models tab.` | ✅ |
| B-8 | 首帧 Skeleton | `FinderSkeleton`（`:696-…`，含 `<span class="sr-only">Loading the finder…</span>`）；主返回体 `:774` `{hydrated ? (<><FilterBar/><Tabs/></>) : <FinderSkeleton/>}`，`SnapshotBar` 与 `ComplianceFooter` 始终渲染；`hydrated` 复用既有 state（`:721`），未新增 state | ✅ |
| B-9 | ③ Card 原语未动 | `git diff fdd9413c HEAD -- components/ui/card.tsx` = **空**（0 改动） | ✅ |

---

## C. CI 失败告警（T3，静态正确性）— 4/4 PASS，1 项未验证

| # | 断言 | 实际 | 结果 |
| --- | --- | --- | --- |
| C-1 | 复合 action 存在 + `gh label create --force` 在 `gh issue list --label` 之前 | `.github/actions/notify-ci-failure/action.yml` 存在（99 行，`using: composite`，`shell: bash`）。命令行序：`:50` `gh label create … --force` → `:89` `gh issue list --label ci-failure` → `:94` `gh issue comment` / `:97` `gh issue create`。**顺序正确** ✅ | ✅ |
| C-2 | `sync-data.yml` 末尾 `notify-failure` | `yaml.safe_load` 实测：jobs **9** 个；`needs` = 全部 8 个（sync-fmhy, update-stars, build-home-blocks, update-alternatives, update-awesome, sync-free-ai-apis, update-producthunt, push-all）；`if: 'failure()'`；`permissions: {issues: write, contents: read}`；`timeout-minutes: 10`；step1 `actions/checkout@v4` + `sparse-checkout: .github/actions`；step2 `./.github/actions/notify-ci-failure`（`workflow-file: sync-data.yml` + `needs-json: ${{ toJSON(needs) }}` + 骤降排查 hint） | ✅ |
| C-3 | `seo-cron.yml` 同款 | jobs **2** 个；`needs: ['ping']`；`if: 'failure()'`；`permissions: {issues: write, contents: read}`；同款两步 | ✅ |
| C-4 | YAML 合法性 | `python3 -c "import yaml; yaml.safe_load(...)"` 对 3 个文件全部通过。**`actionlint` 本机未安装**（`which actionlint` → not found），未做 actionlint 级语义校验 | ✅（含说明） |
| C-5 | 真实链路（故意失败一次 → 开 issue → 再失败 → 追加评论） | **本机无法验证**（需 push + `workflow_dispatch`）。已按要求留给主理人 | ⏳ N/A |

> `generate-content.yml` 未被改动（符合 N6 结论）；`notify-failure` job 注释里写明了「为什么不接它」。
> 副产物：job 级 `permissions` 覆盖 workflow 顶部的 `contents: write`，是预期的最小权限设计。

---

## D. 门禁 + 构建 — 12/12 PASS（1 项偏差见 D-11）

全部十道门禁实跑（`npm run <script>`，逐条记录 exit code）：

| 门禁 | exit | 关键输出 | 结果 |
| --- | --- | --- | --- |
| `validate:data` | 0 | 扫描 195 文件 / 10.50 MB，全部合法 | ✅ |
| `audit:pages` | 0 | toolMeta 190 / loader 187 / 静态页 12 / 组件 215；**P0=0，P1=1**（见 D-11） | ✅（含偏差） |
| `audit:related` | 0 | `✓ 断言 0：有效 slug 数与基线一致（190）`；断言 1/2 通过；**190 == BASELINE 190 未被改动** | ✅ |
| `audit:sitemap` | 0 | 无 404 风险；INFO 1 项（toolMeta 键风格守卫 190 个） | ✅ |
| `audit:schema` | 0 | **检查 6 类页面**（v1 是 5 类），出现 `✅ 完整  独立页 /api-finder`，现有 12 类 `@type` 全命中；无「缺必需 schema」 | ✅ |
| `audit:overrides` | 0 | 覆盖读取路径无缺陷（DB 实况需 DATABASE_URL，本机无 —— 既有行为） | ✅ |
| `audit:word-count` | 0 | 页面 380，新增薄页 0，既有薄页债务 124；`✅ 页面质量闸门通过`；**刷新了 `audit-baselines/word-count.json` 的 `generatedAt`（仅时间戳）→ 已 `git checkout --` 回滚** | ✅ |
| `check:lastmod` | 0 | `✅ 65 条 URL→日期与台账一致`；source = 仓库内镜像 | ✅ |
| `audit:handwritten` | 0 | 手写清单 86 篇，全部在数据源 + sitemap 产物中 | ✅ |
| `audit:types` | 0 | 6 个关键文件，0 类型错误 | ✅ |
| `npx tsc --noEmit`（额外） | 0 | 0 行输出（无错误） | ✅ |
| `NODE_OPTIONS= npm run build`（产物复核） | — | `.next/server/app/api-finder.html` 138,585 B 存在；`.next/server/app/sitemap.xml.body` 206,103 B 存在（22:59 生成，未重跑 3 分钟构建） | ✅ |

**D-11 ⚠ 偏差：`audit:pages` 新增 1 条 P1（与架构 §5「不新增 P1」的断言不符）**

```
P1 建议修：1
  ✗ 以下工具组件既未注册 loader、也未被任何静态页引用（"现成代码没接上"）：
    CreateGifTool, DuplicateTool, FileBar, FreeAiApiFinderStaticIndex, NextStepsPanel,
    PdfRedactCanvas, ReverseTool, SavedToolsList, ShuffleTool, SortTool, TimestampTool,
    UniqueTool, UniversalDrop, UnwrapTool, WrapTool, image-compare
```

- 名单里的 **`FreeAiApiFinderStaticIndex` 是本次新增的**。根因：`scripts/audit-page-matrix.mjs` 的 §D 孤儿判定（`:126-131`）**只扫 `app/tools/<slug>/page.tsx`**，不看 `app/(marketing)/api-finder/page.tsx`；而 T1 把 `app/tools/[tool]/page.tsx` 里那行 `import FreeAiApiFinderStaticIndex` 删掉了（`git show 5f02c5e7` 确认删除），于是它从「被静态页引用」变成「孤儿」。
- 交叉验证（直接复刻 §D 判定）：

```
$ node -e '…比对 baseline 与 HEAD 的 app/tools/[tool]/page.tsx…'
FreeAiApiFinderStaticIndex | baseline referenced: true | head referenced: false
```
  ⇒ 基线 `fdd9413c` 时它**不是** P1，HEAD 时**是** ⇒ 确属本次新增。
- 影响：**不阻断**（gate exit 0，仅 P1）。其余 15 个孤儿是既有债务。
- 修法（架构 §7 R1 已预写过）：`scripts/audit-page-matrix.mjs:122` 的 `NON_TOOL` 正则加 `FreeAiApiFinderStaticIndex`；或让 §D 也扫 `app/(marketing)/**/page.tsx`。**1 行。**

**D-12 `check:lastmod` 与映射内容 — PASS**

- `data/content-lastmod.json:72` = `"https://craftisle.com/api-finder": "2026-12-17"` ✅
- `data/content-lastmod.json` 里 `tools/free-ai-api-finder` 出现 **0** 次 ✅
- `data/ledger-snapshot.json:643-645` action `2026-12-17-free-ai-api-finder` 的 `target` = `/api-finder` ✅
- `scripts/sync-content-lastmod.mjs:48` `PATH_RE` 已含 `api-finder`（N2 必修项已做）：
  `/^\/(api-finder|tools|l|directory\/alternatives|c|blog|guides|about|compare)(\/[a-z0-9._~%-]+)*\/?$/i`

**D-13 `lib/tools.ts` 文案 — PASS**

- 易漂移硬编码已删：`Data snapshot: 2026-12-10 · 89 providers · 504 models.` 在 `lib/tools.ts` 与构建产物中均 **0** 命中 ✅
- CC BY 署名逐字保留：`The dataset is maintained by RitOnchain and licensed CC BY 4.0: Awesome Free AI APIs by @RitOnchain - https://github.com/RitOnchain/awesome-free-ai-apis.` —— 在 `lib/tools.ts` 与产物中各 1 处 ✅
- 免责逐字保留：`Free tiers change without notice; this page is an index and navigation aid, not a service provider. We do not issue keys, proxy requests or guarantee any quota.` ✅

**D-14 工作区副作用回滚 — PASS**

`audit:word-count` 把 `audit-baselines/word-count.json` 的 `generatedAt` 从 `2026-12-16T15:05:34.474Z` 刷成 `2026-12-17T15:04:58.495Z`（**仅此 1 行，无内容变化**），已 `git checkout --` 回滚；复查 `git status --short` 只剩架构师那份未跟踪文档 ✅

---

## E. 数据 / 筛选回归（纯函数）— 2/2 PASS

`node --experimental-strip-types`（Node v22.23.4）直接 import `lib/free-ai-apis.ts`（该模块零 import，可裸跑）：

### E-1 `formatContext`（12 条断言，含架构要求的 3 条）— PASS

```
PASS formatContext(1050000)  = "1.05M"   ← 架构要求
PASS formatContext(1000000)  = "1M"      ← 架构要求
PASS formatContext(null)     = "—"       ← 架构要求
PASS formatContext(undefined)= "—"
PASS formatContext(0)        = "—"
PASS formatContext(-1)       = "—"
PASS formatContext(NaN)      = "—"
PASS formatContext(1000)     = "1K"
PASS formatContext(128000)   = "128K"
PASS formatContext(512)      = "512"
PASS formatContext(1500000)  = "1.5M"
PASS formatContext(2000000)  = "2M"
TOTAL FAILURES: 0
```

真实数据（504 条 model 的 context 去重后全部渲染）无 `1,050K` 类带逗号输出；抽查：`1000000 → 1M`、`1050000 → 1.05M`、`1048576 → 1.05M`、`131072 → 131.07K`、`32768 → 32.77K`。

### E-2 `filterProviders` 回归（走 `parseFinderState` 真实入口）— PASS

```
providers=89 models=504
PASS ?nocard=1        => 82 providers (expected 82)
PASS ?proto=anthropic => 10 providers (expected 10)
PASS ?noaccount=1     => 1  providers (expected 1)
PASS ?tier=permanent  => 32 providers (expected 32)
PASS (no params)      => 89 providers (expected 89)
INFO filterModels(?tab=models) => 504
TOTAL FAILURES: 0
```
与 v1 的 82 / 10 / 1 / 32 **逐项一致**。

### E-3 过滤语义未被 T2 改动 — PASS

`git diff fdd9413c HEAD -- lib/free-ai-apis.ts` = **纯新增 19 行**（`trimZeros` + `formatContext` + 注释），**0 删除**。`matchesProviderConstraints` / `filterProviders` / `filterModels` / `groupModelsByFamily` / `parseFinderState` 全部未动 ✅

---

## 智能路由判定

### 判定：**Engineer（Alex）— 1 项 P1 非阻断，可选修复**

| 类别 | 数量 | 说明 |
| --- | --- | --- |
| 源码 Bug（必须修） | **0** | 无 |
| 源码偏差（建议修，1 行） | **1** | D-11：`scripts/audit-page-matrix.mjs` 未把 `FreeAiApiFinderStaticIndex` 纳入白名单 / 未扫新路由目录 ⇒ `audit:pages` 新增 1 条 P1 |
| 测试/断言错误（QA 自负） | **0** | 本次以仓库自带门禁 + 独立脚本为「测试」，断言均与架构 §4/§6 一致，无需修正 |

**给 Engineer 的最小修复建议（若主理人要求零新增 P1）**

- 文件：`scripts/audit-page-matrix.mjs`
- 行：`:122` 的 `NON_TOOL` 正则
- 改动：`const NON_TOOL = /^(Tool|TextToolLayout|image-tool-page|image-upload|create-gif-page|find-duplicates-page|MermaidClient|MonacoEditorDynamic|TitleSetter|FreeAiApiFinderStaticIndex)/;`
- 或（更治本）：让 §D 的「被静态页引用」扫描同时覆盖 `app/(marketing)/**/page.tsx`
- 验证：`npm run audit:pages` → `P1 建议修：0`

> 若主理人接受该 P1 作为已知噪音（不阻断、不影响线上），则路由判定变为 **NoOne**，可立即 push。

---

## 遗留问题清单

### 待主理人处理（超出本机能力）

| # | 项 | 说明 |
| --- | --- | --- |
| **L1** | **CI 告警真实链路验证（架构 §6 D #16–#19）** | 需 push 后 `workflow_dispatch` 故意失败一次。本机只能做静态正确性校验（C-1~C-4 全 PASS）。要验的 4 点：① 首次失败 → 新 issue（label `ci-failure`，标题含 workflow 名 + run id，正文含 failed/skipped job 表 + run 链接 + UTC 时间）；② 再失败 → **评论追加**同一 issue；③ 全成功 run → `notify-failure` skipped；④ 验证用的临时 `FREE_API_DROP_GUARD` 已还原 |
| **L2** | **`../growth-ledger.json`（仓库外 canonical 台账）补登** | 本机无该文件，只改了仓库内镜像 `data/ledger-snapshot.json`。若不在含 canonical 的机器上补登，下次在那里跑 `sync:lastmod` 会把 `/api-finder` 的 lastmod 覆盖掉。命令见架构 §3.6 |
| **L3** | **线上读回（架构 §6 A）** | `https://craftisle.com/tools/free-ai-api-finder` → 308 + `location: /api-finder`；`https://craftisle.com/api-finder` → 200；canonical / JSON-LD / 89 provider 名读回 |
| **L4** | **768px 导航视觉（架构 §6 B #9）** | 7 项导航在 md 档位可能略挤（架构 §3.2 已标为已知临界）。兜底：`navbar.tsx:65` 的 `px-3` → `px-2`。本机只验了 DOM 结构，未做像素级视觉验证 |

### 观察项（不阻断，记录备查）

| # | 项 | 说明 |
| --- | --- | --- |
| **R1** | 构建产物早于最后一个 commit | 产物 mtime `22:59:11`，`e8b0ab15` commit 时间 `23:00:56`（早 1 分 45 秒）。但产物内容与 HEAD 一致（description 已无硬编码快照句、CC BY 句在、整页 0 处 `tools/free-ai-api-finder`）⇒ 工程师是拿「即将成为 e8b0ab15 的工作树」构建的，风险为零。**未重跑 `npm run build`**（按要求避免再花 3 分钟；如需绝对严格，push 前补跑一次即可） |
| **R2** | 架构 §3.2 高亮矩阵有一行不准确（**非本次引入**） | 文档写「`/tools/bash` → selectedLayout = `tools` → 高亮 Tools」。实测 `/tools/roman-numeral`：**无任何导航项高亮、无 aria-current**。原因：`NavBar` 挂在 `app/tools/layout.tsx` 里，`useSelectedLayoutSegment()` 返回的是该 layout 下面的动态段值（`roman-numeral`），不是 `tools`。`/tools` 索引页返回 `null`，同样不命中。**这是 v1 既有行为**，本次改动前后一致（`startsWith` 与 `===` 两个谓词在所有这些路由上结论相同，所以「谓词 vs 视觉一致」这条仍然成立）。仅文档描述有误，不影响交付 |
| **R3** | `gh issue list --search "${WORKFLOW_FILE} in:title"` 的去重可靠性（未验证） | 标题形如 `[ci-failure] Sync data (sync-data.yml) failed — run 123`，去重靠 `sync-data.yml in:title`。GitHub issue 搜索对 `.` 的分词行为未在本机验证：若匹配不到，每次失败都会**新建** issue 而不是追加评论，架构 §6 #17 会静默失败。**只有 L1 的真实链路验证能证实/证伪**。若确认为失效，退路是改用无点 token（如标题带 `workflow:sync-data`）或 `--search "label:ci-failure"` 后在脚本里 grep 标题 |
| **R4** | `formatContext` 的非整数 K 输出 | `131072 → "131.07K"`、`32768 → "32.77K"`（两位小数）。符合 spec（只要求 3 条断言），且比 v1 的 `131.072K` 更短，不算回归；纯观感，可选是否在 `>= 100000` 时取整 |
| **R5** | `actionlint` 缺失 | 本机未安装，YAML 只用 `python3 yaml.safe_load` 校验了语法合法性（3 个文件均通过）。GitHub 侧语义（context 名、`if:` 表达式、composite action 的 `shell` 必填等）未做机器校验，靠人工核对 |

---

## 附录：本次验证执行的命令清单（可复现）

```bash
# A
git log --oneline -6
git show --stat --oneline <each of 4 commits>
grep -n "use client|ToolDetailLayout|ToolLoader" "app/(marketing)/api-finder/page.tsx"
grep -n -B4 -A2 "api-finder" next.config.js
grep -n -A12 "mainNav" config/marketing.ts
grep -o '<link rel="canonical"[^>]*>' .next/server/app/api-finder.html
grep -o '<script type="application/ld+json"' .next/server/app/api-finder.html | wc -l
python3 -c "…解析 sitemap.xml.body 的 <url> 块…"
node -e "…逐条比对 providers.json 的 89 个 name 是否在 HTML…"
NODE_OPTIONS= npx next start -p 3111     # 后台
curl -sI http://localhost:3111/tools/free-ai-api-finder
curl -sI http://localhost:3111/api-finder
curl -s  http://localhost:3111/api-finder | grep -o 'aria-current="page"[^>]*'
pkill -f "next start -p 3111"

# B
grep -c "amber\|sky-" components/tools/FreeAiApiFinderTool.tsx
grep -n "Switch|SwitchFilter|role=\"group\"" components/tools/FreeAiApiFinderTool.tsx
cat components/ui/switch.tsx
grep -n "warning|info" styles/globals.css ; grep -n -A5 "warning:" tailwind.config.ts
git diff fdd9413c HEAD -- components/ui/card.tsx

# C
python3 -c "import yaml; yaml.safe_load(open('.github/actions/notify-ci-failure/action.yml'))"
python3 - <<'EOF'  # 逐 job 打印 needs / if / permissions / steps
EOF
grep -n "gh label create|gh issue list|gh issue create|gh issue comment" .github/actions/notify-ci-failure/action.yml

# D
for s in validate:data audit:pages audit:related audit:sitemap audit:schema \
         audit:overrides audit:word-count check:lastmod audit:handwritten audit:types; do npm run $s; done
NODE_OPTIONS= npx tsc --noEmit
git status --short ; git checkout -- audit-baselines/word-count.json
grep -n "api-finder" data/content-lastmod.json data/ledger-snapshot.json
grep -n "PATH_RE" scripts/sync-content-lastmod.mjs

# E
node --experimental-strip-types /tmp/qa-format-context.mjs
git diff fdd9413c HEAD -- lib/free-ai-apis.ts
```
