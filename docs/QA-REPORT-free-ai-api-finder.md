# QA 独立验证报告 — Free AI API Finder

> QA：严过关（Yan）· QA 工程师
> 执行时间：2026-12-17 21:21 – 21:25 CST（Asia/Shanghai）
> 验证对象：工程师本轮未提交产出（`git status` 9 处 M + 5 处新增，HEAD = `d44c772e`，分支 `main`，已与 `origin/main` 同步）
> 验收依据：`/tmp/prd.md` §8 DoD、`/tmp/design-free-ai-api-finder.md` §2.5/§9、`docs/ARCHITECTURE-free-ai-api-finder.md` §5 T1–T5
> 纪律声明：本次验证**未 commit、未 push、未回滚任何工程师改动**；未创建/修改任何产品源码；仅在 `/tmp` 写入 3 个 QA 专用 fetch 拦截 preload，并按要求回滚了 `audit-baselines/word-count.json` 的门禁副作用。

---

## 0. 结论摘要

| 项 | 结果 |
| --- | --- |
| **路由判定** | **NoOne**（未发现源码 Bug；无需返工工程师，也无需修测试） |
| A 静态产物与 SSR DoD | **PASS**（89/89 provider 名进 SSR HTML，H1/快照行/署名/免责/回链齐全，非 notFound 空壳） |
| B 数据与筛选语义 | **PASS**（30+ 项基线全部吻合 DESIGN §2.5；40/40 纯函数断言通过） |
| C 每日同步脚本 | **PASS**（5/5 场景：check / dry-run / 断网 / 骤降 / 无变化，失败均 exit≠0 且零写入） |
| D 门禁复核 | **PASS**（10/10 全绿；副作用已回滚） |
| E UI 品质与体验 | **PASS**，主观评分 **8/10**（可用、贴合原站，若干小改进建议见 §E） |
| F 合规 | **PASS**（两处逐字署名 + 回链 + 7 种 flag 全覆盖 + 无违禁措辞） |

**遗留事项为流程/环境类，非代码缺陷**：线上读回与部署 READY 待主理人执行；仓库外 canonical 台账 `../growth-ledger.json` 本机不存在（详见 §D 注释）。

---

## A. 静态产物与 SSR DoD

### 执行环境
- 产物：`.next/server/app/tools/free-ai-api-finder.html`（134,854 bytes，工程师本地构建产物）
- 命令：直接读取 + Python HTML 解析（未只看文件存在性）

### 实际命令与输出摘要

```bash
# 1) 关键文案 grep
grep -o '<h1[^>]*>[^<]*</h1>' .next/server/app/tools/free-ai-api-finder.html
grep -o 'Data snapshot[^<]*' ... | head -3
grep -o 'CC BY 4.0' ... | wc -l
grep -o 'Awesome Free AI APIs by @RitOnchain[^<]*' ... | head -3
grep -o 'Free tiers change without notice[^<]*' ... | head -3
grep -o 'github.com/RitOnchain/awesome-free-ai-apis' ... | wc -l
```

实际输出：
- H1：`<h1 class="text-2xl font-bold">Free AI API Finder</h1>` ✅
- 快照行：`Data snapshot: 2026-12-10 · 89 providers · 504 models` ✅
- `CC BY 4.0` 命中 **4** 次 ✅
- 逐字署名 `Awesome Free AI APIs by @RitOnchain - https://github.com/RitOnchain/awesome-free-ai-apis` 命中（SSR 文本 + RSC payload）✅
- 逐字免责 `Free tiers change without notice; verify terms at the provider. This is a directory, not a service provider. Not affiliated with or endorsed by any provider.` 命中 ✅
- 回链 `github.com/RitOnchain/awesome-free-ai-apis` 命中 **4** 次 ✅

```bash
# 2) notFound/空壳排查
python3 -c "... re.finditer('This page could not be found', h) ..."
```
实际输出：`404: This page could not be found.` 仅出现在 Next.js RSC payload 的 `notFound` 默认边界序列化字符串（`\"notFound\":[[[\"$\",\"title\",null,...]]]`）中，**并非本页走了 notFound 分支**；页面正文 H1/名录/FAQ 均完整渲染。**非空壳** ✅

```bash
# 3) 89 个 provider 名是否全部进 SSR（HTML 转义归一化）
python3 -c "
import json,html as H; h=open(HTML).read(); p=json.load(open('providers.json'))
missing=[x for x in p if not any(v in h for v in {n:=x['name'], H.escape(n,quote=False), H.escape(n)})]
print(len(missing))"
```
实际输出：
- `providers total: 89`；`missing after html-escape normalization: 0` ✅
- **89 / 89** 全部出现在 `FreeAiApiFinderStaticIndex` 的 `<ul>` 文本节点中（含 `Voyage AI (embeddings &amp; rerankers)` —— 初次裸串 grep 漏报系 `&` 被 HTML 转义，归一化后命中；这是**测试方法修正，非源码 Bug**，按路由规则判定 `QA` 自修，已在报告中修正口径）。

### 接线位置（读码）
`app/tools/[tool]/page.tsx`：
- L6 `import FreeAiApiFinderStaticIndex ...`
- L112 `<ToolLoader toolId={tool} />`
- L113 `{tool === "free-ai-api-finder" ? <FreeAiApiFinderStaticIndex /> : null}` ← **恰在 ToolLoader 之后**，条件渲染 ✅
- L114 `<ToolDetailSections toolId={tool} />`
- `dynamicParams=false` / `revalidate=7200` / `generateStaticParams()` 均沿用原样，未新建静态段 ✅
- `FreeAiApiFinderStaticIndex.tsx` 文件头无 `"use client"`，构建期 import JSON，为真正的 server 组件 ✅

**A 项判定：PASS**

---

## B. 数据与筛选语义

### B1 独立重算基线（Python，未复用工程师代码）

```bash
python3 - <<'PY'   # 读 public/data/free-ai-apis/{providers,models,ended}.json 独立聚合
PY
```

实际输出（与 DESIGN §2.5 逐项比对）：

| 维度 | 实测 | DESIGN 基线 | 结论 |
| --- | --- | --- | --- |
| providers / models / ended | 89 / 504 / 26 | 89 / 504 / 26 | ✅ |
| hosted / local-* model | 458 / 46 | 458 / 46 | ✅ |
| tier permanent / renewable / trial | 32 / 29 / 28 | 32 / 29 / 28 | ✅ |
| no-card (`card===false`) | **82** | 82 | ✅ |
| no-phone (`phone===false`) | **76** | 76 | ✅ |
| no-account | **1** | 1 | ✅ |
| openai_compatible | 84 | 84 | ✅ |
| anthropic / anthropic_url 非空 | **10** / 4 | 10 / 4 | ✅ |
| base_url 空 / extra_setup 非空 / new | 6 / 1 / 11 | 6 / 1 / 11 | ✅ |
| flags 出现次数 | models-unconfirmed 10 / limited-time 3 / amount-unpublished 8 / terms-unpublished 1 / logs-prompts 1 / base-url-unconfirmed 2 / not-chat 1（25 provider 有 flag） | 同 | ✅ |
| verified max | 2026-12-10 | 2026-12-10 | ✅ |
| model type（504） | chat 466 / embedding 15 / transcription 5 / moderation 5 / image 4 / speech 4 / ocr 2 / video 2 / rerank 1 | 同 | ✅ |
| model type（hosted 458） | chat 421 / embedding 14 / 其余同 | 同 | ✅ |
| vision true | 50 / hosted 49 | 50 / 49 | ✅ |
| context 非空 | 310 / hosted 297（null 161） | 310 / 297 / 161 | ✅ |
| context ≥32K/128K/256K/1M（hosted） | 278 / 251 / 170 / 101 | 同 | ✅ |
| family 数 | 288 / hosted 263 | 同 | ✅ |
| 有 model 的 hosted provider | 83 | 83 | ✅ |
| local-* 运行时 | 8 个 id / 46 条 | 同 | ✅ |

### B2 纯函数实测（Node 22 `--experimental-strip-types` 直接执行 `lib/free-ai-apis.ts`）

```bash
node --experimental-strip-types --input-type=module <<'JS'
import * as F from './lib/free-ai-apis.ts';
... 40 assertions (Arrange-Act-Assert) ...
JS
```

实际输出：**`RESULT pass=40 fail=0`**，关键断言摘录：

| 断言 | 实测 | 预期 |
| --- | --- | --- |
| `filterProviders(noCard)` / `(noPhone)` / `(noAccount)` | 82 / 76 / 1（BlockRun） | 82 / 76 / 1 |
| `filterProviders(protocol:anthropic)` / `(openai)` | 10 / 84 | 10 / 84 |
| `filterProviders(tier:permanent/renewable/trial)` | 32 / 29 / 28 | 32 / 29 / 28 |
| `isHosted()` 对 46 条 local-* / 未知 provider | 全 false | false |
| `groupModelsByFamily().providerCount` 最大值 | 83（local 未计入） | ≤83 |
| `ctx>=32000/128000/256000/1000000` 结果集 | 所有命中项 `context!==null && >=N` | 无 null 误命中 |
| `filterModels(mtype:'chat')` / `('speech')` | 466 / 9（speech 4 + transcription 5 折叠） | 466 / 9 |
| `parseFinderState('?mtype=reasoning').modelType` | `"all"` | 无 Reasoning 筛选 |
| `parseFinderState('?vision=1')` | `visionOnly=true, modelType='all'` | Vision 为独立开关 |
| `toQueryString(default)` | `""` | 默认值省略 |
| 富状态 query 往返（含 `q='gemini & sonnet'`） | 完全相等；key 顺序 `tier,nocard,nophone,noaccount,proto,mtype,vision,ctx,q,tab,p` | 对称 |
| cURL / Python / Claude Code 片段 | 仅 `$API_KEY` / `<YOUR_API_KEY>`；base_url 来自数据；anthropic_url 缺失时回落 base_url；base_url 空 → 空片段 | 无真实 key |

补充抽查：DESIGN §9 指定的 `family=deepseek-v4.1-flash`，`providerCount/maxContext/vision/types` 均由 `groupModelsByFamily` 从真实数据正确派生（INFO 输出已记录）。

### 过期提示验证方式说明
`staleDays()` 单测通过（同日=0、+91 天=91、非法日期=0、未来日期=0），且 `SnapshotBar` 代码路径为 `const age = staleDays(meta.lastVerified); const stale = age > STALE_AFTER_DAYS(90)` → 黄条文案 `Data snapshot is older than 90 days — verify at the provider` 存在。**未在仓库内改 `meta.json` 做 build 模拟**（遵守"不改仓库文件"约束），采用纯函数 + 代码路径双重验证，同 DESIGN §9 允许的"或单测"口径。

**B 项判定：PASS**

---

## C. 每日同步脚本（自行跑）

脚本：`scripts/sync-free-ai-apis.mjs`（纯 Node 22，复用 `scripts/lib/data-io.mjs` 的 `readJsonSafe` / `writeJsonAtomic`）。

四份 JSON 基准 md5：
```
c03273b311a9c9215418a876ae315aaa  providers.json
0baeac26b3ad4fc790766e10a361151b  models.json
241cf6b632989adcc7ff3d8690f7d28f  ended.json
94be796188a879f11b1a9dc39ec1db15  meta.json
```

| # | 实际命令 | 实际输出摘要 | exit | 四文件 md5 | 判定 |
| --- | --- | --- | --- | --- | --- |
| C1 | `node scripts/sync-free-ai-apis.mjs --check` | `[free-ai-apis] --check OK: providers 89 models 504 ended 26`（6 条 models[304..309].id empty 为软警告，符合"上游原样保留"） | **0** | 未变 | PASS |
| C2 | `node scripts/sync-free-ai-apis.mjs --dry-run`（真联网） | `providers 89 (+0 -0 ~0) models 504 (+0 -0 ~0) lastVerified 2026-12-10 → 2026-12-10`；`dry-run: no files written (contentChanged=false)` | **0** | 未变 | PASS |
| C3 | `NODE_OPTIONS="--require /tmp/qa-offline.cjs" node scripts/sync-free-ai-apis.mjs`（fetch 全局置为抛错，等价于断网/DNS 失败） | `[free-ai-apis] ERROR: QA_SIMULATED_NETWORK_OUTAGE` | **1** | 未变 | PASS |
| C4 | `NODE_OPTIONS="--require /tmp/qa-drop.cjs" node scripts/sync-free-ai-apis.mjs`（拦截上游 providers 返回 89→60 条合法数据） | `[free-ai-apis] ERROR: sudden drop in providers: 89 → 60 (< 71.2; guard=0.8)` | **1** | 未变 | PASS |
| C5 | `NODE_OPTIONS="--require /tmp/qa-nochange.cjs" node scripts/sync-free-ai-apis.mjs`（上游返回与本地逐字节相同，走默认写盘分支） | `[free-ai-apis] no changes (checkedAt=2026-12-17T13:22:43.341Z)`；`meta.fetchedAt` 仍为 `2026-12-17T00:00:00.000Z` | **0** | 未变 | PASS |

> 注入方式说明：脚本未内置"数据源 URL env 覆盖"，故采用 **NODE_OPTIONS preload 改写 `globalThis.fetch`** 的方式（preload 文件仅写 `/tmp`，仓库零改动），端到端触发真实脚本的失败分支，比"只读代码确认"更强。C4 亦可用 `FREE_API_DROP_GUARD` 改阈值，但本次直接走默认 0.8 硬闸。

### Workflow 接入（`.github/workflows/sync-data.yml` diff 复核）

- 复用既有 `cron: '0 18 * * *'` + `workflow_dispatch` + `concurrency.group: daily-data-sync`（**未改**）✅
- 新增 job `sync-free-ai-apis`：`checkout(fetch-depth:0)` + `setup-node(22)` + `node scripts/sync-free-ai-apis.mjs`（timeout 10min）+ `git diff --staged --quiet` 决定 `changed` + artifact **`free-ai-apis-data`**（被 `push-all` 的 `pattern: '*-data'` 收走）✅
- `push-all.needs` 与 `if` 均追加该 job；`validate-data-json.mjs` 递归扫 `public/data`，无需改 ✅
- **未新建 workflow**：`.github/workflows/` 仍为 3 个文件（`generate-content.yml` / `seo-cron.yml` / `sync-data.yml`）✅
- 无变化 → `changed=false` → `push-all` 因全 false skip → **零 commit**（C5 已在脚本层证明 `no changes` 分支存在且零写入）✅
- 复核中曾见 diff 展示层出现疑似 `m` 前缀的 `git config user.email` 行；直接按行读原文件 L298 为干净 `          git config user.email "bot@craftisle.com"`，**系工具渲染假象，非源码缺陷**（按路由规则属 QA 侧自查修正，未报 Bug）✅

**C 项判定：PASS**

---

## D. 门禁复核（自己跑全套）

统一命令前缀 `NODE_OPTIONS= npm run <gate>`（规避 WorkBuddy shim 副作用）；逐条 exit code 与摘要：

| # | 命令 | exit | 输出摘要 | 判定 |
| --- | --- | --- | --- | --- |
| 1 | `npm run validate:data` | 0 | 无 JSON 校验错误 | **PASS** |
| 2 | `npm run audit:pages` | 0 | 无「幽灵工具 / orphan loader」P0 | **PASS** |
| 3 | `npm run audit:related` | 0 | 有效 slug **190**（基线 190，断言 0 通过）；RELATED_TOOLS 无死链/无幽灵宿主；0 入度孤儿 7 个均为既有 studio/聚合页，**`free-ai-api-finder` 不在其中** | **PASS** |
| 4 | `npm run audit:sitemap` | 0 | `工具页 meta 均一致`；190 个双引号键，无风险形态 | **PASS** |
| 5 | `npm run audit:schema` | 0 | 无缺必需 schema（1 条既有替代页 FAQ 数据缺口为 P1 观察项，与本工具无关） | **PASS** |
| 6 | `npm run audit:overrides` | 0 | 覆盖读取路径无缺陷 | **PASS** |
| 7 | `npm run audit:word-count` | 0 | `✅ 页面质量闸门通过`；新工具词数远超 150 阈值，未列薄页 | **PASS** |
| 8 | `npm run check:lastmod` | 0 | `[check:lastmod] ✅ 65 条 URL→日期与台账一致（真实时间源，无 now）` | **PASS** |
| 9 | `npm run audit:handwritten` | 0 | `✓ audit-handwritten-coverage PASSED` | **PASS** |
| 10 | `npm run audit:types` | 0 | `✅ audit:types PASSED（6 个关键文件，0 类型错误）` | **PASS** |

**合计 10/10 PASS，无 esbuild 假红。**

### 副作用处理（按任务要求）
- `audit:word-count` 刷新了 `audit-baselines/word-count.json`（仅时间戳）；已执行 `git checkout -- audit-baselines/word-count.json` 回滚，复核 `git status --short audit-baselines/word-count.json` 为空 ✅
- `check:lastmod` 的临时文件 `data/.content-lastmod.expected-*.json` 由脚本自清，复核无残留 ✅
- 最终 `git status --short` 与验证前一致（9 M + 5 未跟踪），**QA 未留任何脏文件** ✅

### 台账与入链复核
- `data/ledger-snapshot.json` 新增 `{id:"2026-12-17-free-ai-api-finder", date:"2026-12-17", target:"/tools/free-ai-api-finder"}`；`actionCount 127→128` ✅
- `data/content-lastmod.json` 的 `urls` 映射含 `"https://craftisle.com/tools/free-ai-api-finder": "2026-12-17"`（真实上线日，**非构建日/now**）✅
- BASELINE 在 `scripts/audit-related-tools.mjs` 由 `189 → 190` 真实修改并补注释，**未用 env 蒙混** ✅
- 入链：`lib/tools.ts` 中 `html-visual-editor` 与 `curl-to-code`（同类工具）的 `relatedTools` 加入 `free-ai-api-finder`；用 esbuild 打包 `lib/related-tools.ts` 实调 `mergeRelatedTools()` 确认两处均返回该 slug ✅
- **环境注释（非 Bug）**：仓库外 canonical 台账 `../growth-ledger.json` 在本机不存在，`check:lastmod` 明确打印 `⚠ 本环境无外部台账，只校验「镜像↔映射」一致`。架构 T4 规定该 canonical 由主理人在有台账的机器上登记；请主理人补登 `{id, date:"2026-12-17", target:"/tools/free-ai-api-finder"}`，否则日后在含 canonical 的机器上重跑 `sync:lastmod` 会丢失镜像条目。

**D 项判定：PASS**

---

## E. UI 品质与体验（用户明确强调，认真评）

### 逐项核对（`components/tools/FreeAiApiFinderTool.tsx`）

| 要求 | 实际 | 判定 |
| --- | --- | --- |
| 复用 `components/ui/` | `Button`/`buttonVariants`、`Badge`、`Input`、`Separator`、`Tabs`(+List/Trigger/Content)、`Select`、`Sheet`(+Header/Title/Description/Content)、`Collapsible`、`Tooltip`、`toast from sonner` —— **零自造按钮/弹窗**；未自带 Toaster（全局 `app/layout.tsx:119` 已挂） | ✅ |
| Tailwind token 惯例 | `rounded-xl border bg-card`、`bg-muted/30`、`text-muted-foreground`、`text-primary`、`hover:shadow-md`、`transition`、`space-y-*` 与原站一致；图标全 `lucide-react`；无奇怪硬编码色板/字号 | ✅ |
| 首屏信息 | `SnapshotBar`（快照行 + >90 天黄条）→ `FilterBar`（Free type 4 段 / Signup 3 开关 / Protocol 2 开关 / Model type + Vision + Context / Search + Clear all）→ Tabs + `Showing X of 89 providers` 计数 → 卡片/聚合行 → 合规 footer | ✅ |
| 空态 / 加载态 / 复制反馈 / Esc | 两个 Tab 各有空态 + `Clear all filters`；加载由 `ToolLoader` 的 `Loading...`（L297）承担；`copy()` 用 `navigator.clipboard.writeText` + `toast.success("Copied")`/`toast.error("Copy failed")` + 1.5s 去重；`SheetContent` 基于 `@radix-ui/react-dialog`（`components/ui/sheet.tsx`），自带 `role=dialog` / Esc / 点遮罩关闭 / 关闭按钮 | ✅ |
| 响应式 | 筛选条 `<md` 由 `Collapsible` + `md:hidden` "Options" 按钮折叠，`CollapsibleContent forceMount` + `md:!block` 宽屏常驻；卡片 `grid gap-4 md:grid-cols-2`；抽屉 `w-full sm:max-w-xl` | ✅ |
| 可访问性 | 筛选 chip `aria-pressed`；Select/Search 有 `aria-label`；结果计数 `aria-live="polite"`；键值用 `<dl>/<dt>/<dd>`；日期用 `<time dateTime>` | ✅ |
| 与 `DevPlaygroundTool`/`JsonStudioTool` 对比 | 同为 `"use client"` + `useState/useMemo` + `@/components/ui/*` + `lucide-react` + `toast from sonner` + 同名 Tailwind token；本工具比 `JsonStudioTool` 的树视图（`text-blue-600`/`text-green-600`）更克制的配色，整体视觉语言一致 | ✅ |

### 主观评分：**8 / 10**

**加分**：信息层级清楚（时效前置）、组件复用彻底、7 种 flag 徽章带 tone + tooltip + 抽屉解释、复制片段安全、URL 状态可分享、Radix 无障碍到位、移动端折叠与栅格处理得当。

**小改进建议（不影响验收，供主理人决定是否反馈工程师）**：
1. 筛选开关用 `Button aria-pressed` 而非语义 `<input type=checkbox>`/`<Switch>`（架构 §4.8 允许 `aria-pressed`，但读屏会读成"按钮已按下"而非复选框）——若追求极致 a11y 可换 `Switch`。
2. flag 徽章用了 Tailwind 默认琥珀/天蓝色阶（`border-amber-300 bg-amber-50 ...` + dark 变体）而非站点语义 token；与同类工具混用硬编码色的现状一致，但后续可抽成 `warning/info` token 便于统一换肤。
3. 卡片用 `<article className="...bg-card...">` 而非 `components/ui/card.tsx` 原语（架构 T1 写"Card 或 GlassCard"）；视觉等价，仅原语复用上略保守。
4. Providers Tab 的搜索仅匹配 `name/id/website`，不匹配其宿主模型名（DESIGN §4.3 即如此定义）；用户搜 `gemini` 时 Providers 结果可能少于 Models，可在搜索框 placeholder 或 FAQ 提示"搜模型请切到 Models Tab"。
5. context 展示用 `(n/1000).toLocaleString()+"K"` → 1,050,000 显示为 `1,050K` 而非 `1M`；可读性尚可，可加 ≥1M 的缩写分支。
6. 交互区经 `ToolLoader` CSR 挂载，首帧为 `Loading...`；可用 `Skeleton` 占位降低跳动（架构已把 Skeleton 列为可选）。

**E 项判定：PASS（8/10）**

---

## F. 合规

| 检查 | 命令 / 证据 | 判定 |
| --- | --- | --- |
| 两处署名逐字一致 | `grep -rn 'Awesome Free AI APIs by @RitOnchain - https://github.com/RitOnchain/awesome-free-ai-apis'`：命中 `components/tools/FreeAiApiFinderTool.tsx`（CSR ComplianceFooter）、`lib/tools.ts`（toolMeta.description，SSR）、`public/data/free-ai-apis/meta.json`；`FreeAiApiFinderStaticIndex` 通过 `meta.license.attribution` 动态渲染，SSR HTML 实测署名 **4 次**。文案逐字一致 ✅ | ✅ |
| 回链存在 | CSR footer `href={meta.sourceUrl}` + `Source ↗`；toolMeta.description 明文 URL；SSR HTML `github.com/RitOnchain/awesome-free-ai-apis` 4 次 ✅ | ✅ |
| 免责声明 | CSR footer + StaticIndex + toolMeta.description 三处含 `This is a directory, not a service provider` / `Not affiliated with or endorsed by any provider`；SSR grep 命中逐字串 ✅ | ✅ |
| flag 徽章 7 种全覆盖 | `FLAG_META` 含 `limited-time`/`logs-prompts`/`amount-unpublished`/`models-unconfirmed`/`base-url-unconfirmed`/`terms-unpublished`/`not-chat` 全部 7 种；`badgeForFlag()` 对未知 flag 以 `replace(/-/g," ")` info 兜底；卡片与抽屉均遍历 `provider.flags` 全量渲染，不隐藏 ✅ | ✅ |
| 措辞禁 "we provide/our API" | `grep -inE 'we provide (free )?api|our api|we offer...'` 扫新组件/库/toolMeta → **零命中**；FAQ 仅以问句 `Do you provide a free API or issue keys?` 引出否定答 `"No. This is a directory and navigation aid only."`，符合"索引与导航"定位 ✅ | ✅ |
| 数据许可区分 | 页面/元数据写 `Data © RitOnchain · CC BY 4.0`，代码头注明 `CC BY 4.0 (data) / MIT (code)` ✅ | ✅ |

**F 项判定：PASS**

---

## 智能路由判定

**判定：`NoOne`**

理由：
- A–F 全部 PASS；40/40 纯函数断言、30+ 项数据基线、5/5 同步场景、10/10 门禁均无失败。
- 过程中两处"疑似失败"经复核均为**测试方法/工具渲染假象**，按规则由 QA 自行修正、不报给工程师：
  1. `Voyage AI (embeddings & rerankers)` 裸串未命中 SSR → `&` 被 HTML 转义为 `&amp;`；归一化后 89/89 命中。
  2. workflow diff 展示层疑似 `m git config user.email` → 原文件 L298 实为干净行；YAML 可正常 parse、8 个 job 齐全。
- 未发现任何源码 Bug；亦无需修改测试代码（QA 断言本身正确）。

### 遗留问题清单（均非代码缺陷，需主理人跟进）

| # | 事项 | 性质 | 建议 |
| --- | --- | --- | --- |
| 1 | 线上读回（HTTP 200 + HTML 含 89 provider 名）与 Vercel 部署 READY 未验证 | 流程：本轮禁止 commit/push，未部署 | 主理人按落地顺序 commit → push → 等 READY → `curl -sL https://craftisle.com/tools/free-ai-api-finder \| grep -c "Agnes AI"` 及 5 名抽查；HTTP 200 ≠ 生效 |
| 2 | 仓库外 canonical 台账 `../growth-ledger.json` 本机不存在 | 环境：架构 T4 规定由主理人在有台账机器登记 | 补登 `{id:"2026-12-17-free-ai-api-finder", date:"2026-12-17", target:"/tools/free-ai-api-finder"}`，避免日后 `sync:lastmod` 覆盖镜像时丢失 |
| 3 | 每日骤降保护触发后需人工确认 | 设计（架构 Q2） | 订阅 `sync-data.yml` 失败通知，明确告警接收人 |
| 4 | UI 6 条小改进建议（§E） | 优化，不阻塞 | 主理人决定是否反馈工程师；本轮 QA 未改任何代码 |
| 5 | 未重跑 `npm run build` | 验证策略 | 本机已有工程师构建产物且 SSR 内容/合规/89 名录均已实证，`audit:types` 亦 PASS；为避免 build 副作用未重跑。主理人部署前可按 `NODE_OPTIONS= npm run build` 再确认一次 |

---

## 附：QA 自测资产

- 纯函数断言：Node 22 `--experimental-strip-types` + here-doc（未落盘到仓库）
- fetch 注入 preload（仅 `/tmp`）：`/tmp/qa-offline.cjs`、`/tmp/qa-drop.cjs`、`/tmp/qa-nochange.cjs`
- 门禁日志（仅 `/tmp`）：`/tmp/qa-gate-<gate>.log`
- 报告本体：`docs/QA-REPORT-free-ai-api-finder.md`（本文件，为 QA 交付物；是否提交由主理人决定）
