# 内容层 SEO 全量落地 · 独立 QA 验证报告

> 验证人：严过关（Yan）· QA 工程师
> 验证日期：2026-12-18
> 对象：`/Users/Lenovo/Projects/craftisle-app` HEAD `294cb337`（基于 `74e77d6f` 的 5 个内容 SEO commit）
> 依据：`docs/ARCHITECTURE-content-seo.md` §5 T1–T5、§6 门禁、§8 验收清单
> 方法：**不采信工程师自报**，独立执行 git / npm / node / curl 命令，读取产物与源码；验证副作用已回滚。
> 纪律：全程只读 + 跑命令；未 commit / push / 回滚工程师改动；临时篡改文件已还原，工作区仅剩架构师未跟踪文档。

---

## 0. 结论摘要

| 项 | 结果 |
|---|---|
| A. commit 与文件范围 | **PASS（3/3）** |
| B. GSC 证据链（事实纪律） | **PASS（4/4）** |
| C. 内容质量与薄页防线 | **PASS（7/7）** |
| D. 不破坏已上线技术 SEO | **PASS（5/5）** |
| E. 多语言试点 | **PASS（4/4）** |
| F. 全门禁 + 构建 + 线上链路 | **PASS（3/3）** |
| **合计** | **26 项验证全部 PASS，0 FAIL** |
| 门禁 | 11/11 exit 0（含 `audit:related` 190、`audit:handwritten` 86/86） |
| 构建 | `NODE_OPTIONS= npm run build` exit 0，新路由静态产物齐全 |
| URL 抽查 | 6/6 符合预期（5×200、不合格 id 404） |
| **智能路由判定** | **Engineer（仅 2 项非阻断小修）**；无 P0/P1，不阻塞合并，详见 §7 |

---

## A. commit 与文件范围

| # | 实际命令 | 实际输出 / 判断 | 结论 |
|---|---|---|---|
| A1 | `git log --oneline -8` | `294cb337` ← `7a0b769b` ← `0beb972d` ← `474a2c74` ← `deaab3bc` ← `74e77d6f (origin/main)`；5 个新 commit 齐全且基于指定基线 | PASS |
| A2 | 每个 commit `git show --stat --oneline` | 文件范围与架构 §5 对齐：`deaab3bc` 7 文件（T1 config/loaders/eligibility/word-count/audit/基线/package）；`474a2c74` 4 文件（T2 脚本/台账/假设文档/package）；`0beb972d` 6 文件（T3 2 指南+manifest+blog 页+api-finder 页+tools）；`7a0b769b` 7 文件（T4 hub/detail/sitemap/editorial 3 稿+manifest）；`294cb337` 8 文件（T5 翻译路由/译文/utils/sitemap/indexnow/runbook/audit） | PASS |
| A3 | `git status --porcelain` | 仅 `?? docs/ARCHITECTURE-content-seo.md`（架构师产出，QA 未动）；验证全程结束仍为此状态 | PASS |

补充：`git diff 74e77d6f HEAD -- package.json` 仅新增 3 条 script（无依赖变更，符合「零新增依赖」硬约束）。

---

## B. GSC 证据链（T2，重点：不编造）

| # | 实际命令 / 操作 | 实际输出 | 结论 |
|---|---|---|---|
| B1 | 读取 `data/seo/keyword-evidence.json`（452 行，逐条检查） | `zeroImpressionChecks` 9 条：`claude code`/`no card`/`no credit card`/`free api`/`api key`/`gemini api`/`free gemini`/`claude api`/`anthropic` 全部 `impressions=0`、`status=hypothesis`、`exactMatchInTopRows=false`；`topics[0]`=`measured-nearby`，basisQuery=`google gemini vs chatgpt`，31 imp / 0 clk / pos 10；`topics[1]`=`hypothesis` 0 imp；queries 中该词 `measured`/31imp/pos10/0clk | PASS |
| B2 | `npm run seo:keyword-evidence:check` | exit 0：`✅ 校验通过：integrity d61a726fd83b…；零曝光词 9 条均为 hypothesis/0 imp；邻近信号 31imp/pos10 未变` | PASS |
| B3 | 篡改测试：备份台账 → 将 `zeroImpressionChecks[0].impressions` 改为 99 → 跑 check → 还原 | exit 1，报 2 项不一致：`integrity 不匹配（期望 d61a726fd83b…，实算 9494a910ce0a…）` + `零曝光词「claude code」被改成 99 imp / hypothesis`；还原后 check 再次 exit 0，`git status` 干净 | PASS |
| B4 | Grep 全仓页面文案：`实测有需求\|很多人在搜\|根据搜索数据\|搜索数据显示\|有搜索需求\|search data shows\|high search demand`（排除 node_modules/.next/.git） | 仅命中**否定声明与规则文件**（如台账 note「本台账不证明任何假设词有搜索需求」、架构与设计文档中的禁令）；2 篇新指南 JSON 的 `evidence.note` 明确写 `This guide's exact topic is a hypothesis, not a measured demand claim.` / `No GSC exposure supports this exact phrasing`；无正面宣称 | PASS |

事实纪律结论：唯一邻近实测信号只用于「Gemini vs ChatGPT 选型」试点，且标 `measured-nearby`；第二个主题明标 `hypothesis`，无编造需求。

---

## C. 内容页质量与薄页防线（T3/T4）

| # | 实际命令 / 操作 | 实际输出 | 结论 |
|---|---|---|---|
| C1 | 独立 node 脚本按 `split(/\s+/)` + `/[A-Za-z0-9]/` 口径自算（intro + sections[].body + conclusion） | `gemini-vs-chatgpt-free-api` **1339** 词（≥800）；`openai-vs-anthropic-compatible-apis` **1184** 词（≥800）。与 `lib/content-seo/word-count.ts` 逻辑一致，未采信报告 | PASS |
| C2 | 独立自算编辑层 `sections[].body` 独有词数 | `google-ai-studio` **885**、`groq` **852**、`openrouter` **836**（均 ≥600）；`_manifest.json` 的 words 字段与实测逐一相等；3 篇均 `status=published`、`reviewedAt=2026-12-18` | PASS |
| C3 | `npm run audit:content-seo` | exit 0：`纳管指南 2 篇 … 1339/800、1184/800；provider 编辑层 3 家 … 885/600、852/600、836/600；翻译试点 1 页 12/12；新增薄页/退化 0 个` | PASS |
| C4 | **负向测试**：临时造 700 词 guide（带 evidence + relatedIds）→ 跑 audit → 删除 | exit 1，P0：`新增薄页：guide:qa-thin-guide-temp 仅 700 词，阈值 800 —— 不过闸门不发布`，`❌ 内容质量闸门未通过`；删除后复跑 exit 0，工作区干净 | PASS |
| C5 | `npx tsx -e "import {eligibleIds,dataEligibleIds} …"` 直接调用函数 | `dataEligibleIds()` = **41**；`eligibleIds()` = **3** `["google-ai-studio","groq","openrouter"]`；与 `editorial/_manifest.json` 3 条一致 | PASS |
| C6 | `generateStaticParams` 源码 + 构建日志 + HTTP 直访 | 源码 `return eligibleIds().map(...)` 且运行时 `notFound()` 双守；构建日志 `● /api-finder/provider/[id]` 只列 3 个 id，无 `agnes-ai.html` 产物；`curl` 直访 `/api-finder/provider/agnes-ai` = **404** | PASS |
| C7 | 文案数字与真实 JSON 对账（独立 node 读 `providers.json`/`models.json`） | 89 providers / 504 models → 指南写 89/504 ✓；`openai_compatible=true` **84**、`anthropic=true` **10** 且 10/10 交集 ✓；`card=false` **82** ✓；Gemini 行 **12**，宿主 3 家（google-ai-studio / vercel-ai-gateway / google-vertex-ai-express-mode，tier=permanent/renewable/trial，2 家 openai_compatible）✓；context≥1M 的 model 行 **102**（>100）✓。provider 详情页源码 grep 无硬编码 `free_offer/rate_limit/quota/signup/card/protocol` 值，全部 `provider.<field>` 运行时取值 | PASS |

---

## D. 不破坏已上线技术 SEO（diff 实证）

| # | 实际命令 / 操作 | 实际输出 | 结论 |
|---|---|---|---|
| D1 | node 抽取 `0beb972d^` 与 `0beb972d` 的 `metadata` / `jsonLd` 源码块并算 sha256 | metadata：`280c7ce348cd6791` vs `280c7ce348cd6791`，逐字节相同；jsonLd：`38147608878ff07a` vs `38147608878ff07a`，逐字节相同 | PASS |
| D2 | 构建产物 `.next/server/app/api-finder.html` 结构检查 | `<title>`/`<meta description>`/canonical `https://craftisle.com/api-finder` 均在；`<link rel=alternate>`：`en=…/api-finder`、`zh-CN=…/api-finder/l/zh-CN`（双向）；JSON-LD **单 script**（`@type=["SoftwareApplication","WebApplication"]`，内嵌 `BreadcrumbList` / `FAQPage` / HowTo，无重复 FAQPage script）；H1×1、H2×6、H3×6 | PASS |
| D3 | esbuild 打包 `74e77d6f:lib/utils.ts`（旧）与现行版（新），对 3 组入参逐字节比较 `JSON.stringify(constructMetadata(args))` | `empty` / `full` / `withPath` 三组均 `IDENTICAL true`（sha `05eaba5d6b900d42` / `7deaac315e22cac6` / `5966e949b2e24a71`）；未传 `languages`/`locale` 行为不变 | PASS |
| D4 | `git show 0beb972d -- lib/tools.ts` + `npm run audit:related` | tools.ts 仅给现有 `"html-visual-editor"` 的 relatedTools 追加 `"free-ai-api-finder"`，无新增 toolMeta 条目；`audit:related` 输出 `有效 slug 合计 190 条`、`✓ 断言 0：有效 slug 数与基线一致（190）`，exit 0 | PASS |
| D5 | `app/sitemap.ts` 两个 commit 的 diff + 构建 `sitemap.xml.body` 解析 | `/api-finder` 原条目**唯一**且保留 `<lastmod>2026-12-17T00:00:00.000Z</lastmod>`/weekly/0.8；新增 hub 1 + detail 3 + 译文 1 + 2 指南均可在产物中找到；新页刻意不输出 lastmod（符合设计「不用 now」） | PASS |

---

## E. 多语言试点（T5）

| # | 实际命令 / 操作 | 实际输出 | 结论 |
|---|---|---|---|
| E1 | 构建日志 + 产物 | `● /api-finder/l/[lang] → /api-finder/l/zh-CN`；`.next/server/app/api-finder/l/zh-CN.html` 存在（81,159 B）；self-canonical `https://craftisle.com/api-finder/l/zh-CN`，hreflang `en ↔ zh-CN` 双向；HTML 中 `inLanguage: zh-CN` 的 `WebPage+FAQPage+BreadcrumbList` 单 script | PASS |
| E2 | 独立读 `public/data/i18n/api-finder/zh-CN.json` + `computeSourceHash()` | 恰好 **12/12** 顶层字段（lang/source/title/description/quickAnswer/h2/h3/faq/disclaimer/reviewedBy/reviewedAt/sourceHash）；h2=6、h3=6、faq=6（与英文源一致）；reviewedBy/reviewedAt 非空；`sourceHash=ccb9262613be…` 与实时计算值**完全相等**；quickAnswer 保留「仅索引不提供服务」限定语，disclaimer 保留 CC BY + 官网核实提示 | PASS |
| E3 | `npm run validate:data` 与 `npm run sync:free-ai-apis:dry` | validate：`扫描 202 个文件，共 10.54 MB ✅ 全部合法` exit 0；sync dry-run：`providers 89 (+0 -0 ~0) models 504 (+0 -0 ~0)`、`dry-run: no files written (contentChanged=false)` exit 0；`git status` 无同步噪声 | PASS |
| E4 | `node scripts/indexnow-ping.mjs --only-content-seo`（不带 --apply） | `dryRun · 内容 SEO 纳管页 7 条 URL`（zh 试点 + hub + 3 detail + 2 指南），`dryRun 未发送`；默认通道源码未改（仅早期 return 分支），runbook 只写 GSC / Bing / IndexNow 三条零付费渠道，含 DEBT-50 禁止清单 | PASS |

---

## F. 全门禁 + 构建 + 线上链路

### F1 门禁逐条结果（全部实际执行，exit 见末列）

| 门禁命令 | 关键输出 | Exit |
|---|---|---:|
| `npm run validate:data` | 扫描 202 个 JSON，10.54 MB，全部合法 | 0 |
| `npm run audit:pages` | toolMeta 190 / loader 187 / 静态页 12 / 组件 215 | 0 |
| `npm run audit:related` | 有效 slug **190**，断言 0 通过 | 0 |
| `npm run audit:sitemap` | 无 404 风险：sitemap、hreflang、robots、工具页 meta 一致 | 0 |
| `npm run audit:schema` | 独立页 /api-finder 完整，无「缺必需 schema」问题 | 0 |
| `npm run audit:overrides` | 覆盖读取路径无缺陷 | 0 |
| `npm run audit:word-count` | 页面 380，新增薄页/退化 **0**，既有债务 124；PASSED | 0 |
| `npm run audit:content-seo` | 纳管 6 页全达标，新增薄页 0；PASSED | 0 |
| `npm run check:lastmod` | 65 条 URL→日期与台账一致，无 now | 0 |
| `npm run audit:types` | 6 个关键文件，0 类型错误；PASSED | 0 |
| `npm run audit:handwritten` | 手写清单 **86 篇**，覆盖 PASSED | 0 |

> 副作用处理：`audit:word-count` 运行会刷新 `audit-baselines/word-count.json` 的 `generatedAt`，已按惯例 `git checkout -- audit-baselines/word-count.json` 回滚；最终工作区干净。

### F2 构建

- 命令：`NODE_OPTIONS= npm run build`，**exit 0**。
- `✓ Generating static pages (2278/2278)`；`Finished TypeScript in 5.4s`。
- 新路由静态产物：`/api-finder/l/zh-CN`、`/api-finder/provider`、`/api-finder/provider/{google-ai-studio,groq,openrouter}`，2 篇指南由 manifest 自动进入 sitemap。
- 构建警告仅为既有依赖问题（onnxruntime-web critical dependency、libreoffice-converter 缺 jszip、caniuse-lite 过期），与本轮改动无关。
- 构建后 `git status --porcelain` 仍只有架构文档未跟踪。

### F3 本地生产服务 URL 抽查（`next start -p 3100`，验完已 kill）

| URL | 期望 | 实际 HTTP |
|---|---|---:|
| `/blog/tools/gemini-vs-chatgpt-free-api` | 200 | **200** |
| `/blog/tools/openai-vs-anthropic-compatible-apis` | 200 | **200** |
| `/api-finder/provider` | 200 | **200** |
| `/api-finder/provider/google-ai-studio` | 200 | **200** |
| `/api-finder/provider/agnes-ai` | 404（未过双门槛） | **404** |
| `/api-finder/l/zh-CN` | 200 | **200** |
| `/api-finder`（回归） | 200 | **200** |

---

## 7. 智能路由判定

**判定：Engineer（2 项非阻断小修）**。所有验收断言（A–F 共 26 项）均通过，无测试断言错误 ⇒ 不是 QA 自身 bug；下述 2 项为 QA 发现的源码可视化缺陷，不触发任何现有 P0 门禁，不阻塞合并，但建议工程师在下一轮小修：

1. **新 provider 页 title 品牌后缀重复**（确认为缺陷）
   - 现象：构建产物 `<title>Provider Deep Dives — Free AI API Finder | Craftisle | Craftisle</title>`；详情页 `<title>Google AI Studio — Free AI API Provider Deep Dive | Craftisle | Craftisle</title>`。
   - 根因：`app/(marketing)/api-finder/provider/page.tsx:19` 与 `app/(marketing)/api-finder/provider/[id]/page.tsx:43` 传入的 title 已含 ` | Craftisle`，而根布局 `app/layout.tsx:32` 有 `template: "%s | Craftisle"`，导致重复；既有 `/api-finder` 使用不含后缀的 `seoTitle`，未受影响。
   - 期望：新页 `<title>` 只出现一次 `| Craftisle`。
   - 建议修复：删除上述两处字符串中的 ` | Craftisle`；修复后只需重跑 `npm run build` 并检查 4 个新页 title（无需重跑全部门禁）。
   - 严重度：P2（可见 SEO 标题质量，不影响路由/索引/基线）。

2. **`audit-content-seo` 输出硬编码「0 个新页面」**（误导性日志，非逻辑错误）
   - 现象：负向测试存在 1 个 700 词薄页时，门禁正确 P0 exit 1，但同一段输出仍打印 `0 个新页面（相对基线的新增薄页/退化；纳管页共 7 个）`。
   - 位置：`scripts/audit-content-seo.mjs:231-235`（T5 仅改了括号说明，`0 个新页面` 字符串自 T1 起硬编码）。
   - 建议：改为读取上一行已算出的 `新增薄页/退化` 计数。
   - 严重度：P3（日志误导，门禁判定本身正确）。

**若团队决定本轮不再改动**：上述 2 项转为「已知问题（Known Issues）」接受，当前 HEAD 可直接合并。

---

## 8. 遗留问题清单 / 注意事项（非本轮缺陷）

1. **本地构建 canonical 为 `http://localhost:3000`**：provider hub/detail 等使用 `path` 推导 canonical 的页面在本地构建会出现 localhost，因为 `.env` 的 `NEXT_PUBLIC_APP_URL=http://localhost:3000`；抽样 `/blog`、`/c` 等既有页同样如此，属**既有环境行为**，非本轮引入；生产环境变量为 `https://craftisle.com` 时正常。
2. **IndexNow `--only-content-seo` 只查 `editorial/_manifest.json` 的 published 状态**，未复用 `eligibleIds()` 双门槛。当前 3 条 editorial 均通过数据门槛，产物正确；未来若有人为数据层不合格的 id 发布编辑稿，脚本可能 ping 到 404 URL。建议后续改为复用 `eligibleIds()`。
3. **`keyword-evidence.json` 的 integrity 含 `fetchedAt` 时间戳**：重跑 `npm run seo:keyword-evidence` 会改变 hash，这是设计使然（每次抓取快照不同），CI 应使用离线 `seo:keyword-evidence:check`；token 仅从环境变量/本地参考文件读取，全仓 grep 未发现真实 token 值。
4. **GSC country 维度不可得 / 站点所有权归属未确认**：沿用架构 §8.4 的未决事项；zh-CN 仅 1 页试点，扩页前需解锁数据，本轮未扩页，符合设计。

---

## 9. 取证附录

- 关键命令日志：`/tmp/qa-gates.log`（11 门禁）、`/tmp/qa-build.log`（完整构建）、`/tmp/qa-thin-audit.log`（负向测试）、`/tmp/qa-next-start2.log`（URL 抽查服务）。
- 所有临时改动（台账字段、700 词 guide、word-count 基线时间戳、本地服务进程）均已还原/清理；未对工程师 commit 做任何修改。
- 最终 `git status --porcelain`：`?? docs/ARCHITECTURE-content-seo.md`（本报告写入前）；报告文件为本验证的唯一新增交付物。
