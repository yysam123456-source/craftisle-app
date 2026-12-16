# Craftisle 自然流量增长：现状核验与完整优化方案

> 文档版本：2026-12-16
> 目标：**保证每日自然流量持续增长**——以 7 日滚动点击为验收口径，系统化消除一切抑制增长的因素
> 数据基础：用户提供的《Craftisle 流量监控分析报告（2026-12-16）》+ 本项目独立实测核验
> 事实纪律：本文区分【报告数据】【实测事实】【推断】【建议】四类，凡未实测的一律标注来源，不编造

---

## 0. 执行摘要（先看结论）

**核心判断：流量增长的最大障碍不是报告强调的 5xx，而是三条已被实测证实的"内容写了但到不了用户"的断链。**

按对增长的杠杆排序：

| 优先级 | 问题 | 实测证据 | 对流量的影响 |
|---|---|---|---|
| **P0-A** | 31 篇手写字资源页不在 sitemap，其中部分实际 404 | 手写清单 86 篇 vs 线上 sitemap 55 篇；抽样 404 | 已投入的内容资产 0 曝光，直接损失可索引页面 |
| **P0-B** | 两个核心 workflow 连续 5 天失败 | GitHub Actions run 列表 12-12～12-16 全 failure | 数据管道断档，SEO 门禁形同虚设 |
| **P0-C** | SEO 结构门禁真实失败（relatedTools 悬空 + slug 基线漂移） | SEO Cron job 日志实测 | 门禁不修，任何新问题都不会被拦住 |
| P1-A | 5 个高曝光零点击查询未承接 | 报告 §2.6 | 31+26+19+19+18=113 曝光 0 点击 |
| P1-B | 长尾模板 CTR 低 | 报告 §2.5（口径存疑，见 §2） | 曝光吃不到点击 |
| P2 | 5xx 口径未澄清 | 实测 99.9% 为 103 预连接 | 真实错误率约 0.03%，**不是**流量瓶颈 |

**"每日增长"的可行性边界（必须诚实说明）**：当前日均点击 4.5，日波动 12→27→12，低基数下**单日点击不可能保证单调增长**——这是统计现实，不是执行不力。可保证并应以之验收的是：**7 日滚动点击持续上升、可索引页面数持续上升、曝光量持续上升**。本文所有动作都服务于这三条曲线。

---

## 1. 数据现状（来自报告，逐项标注）

### 1.1 总盘（2026-11-17 ~ 12-14，28 天）

| 指标 | 数值 | 来源 |
|---|---|---|
| 点击 | 127 | 报告 §2.1，GSC 页面维度 |
| 曝光 | 10,308 | 同上 |
| CTR | 1.2% | 127/10,308=1.23%，报告取整正确 |
| 日均点击 | 4.5 | 127/28=4.54，正确 |
| 有曝光查询数 | 1,307 | 报告 §2.1 |

### 1.2 逐日点击（近 8 日）

`12-07:0 / 12-08:2 / 12-09:16 / 12-10:16 / 12-11:27 / 12-12:12 / 12-13:21 / 12-14:24`

合计 118，与报告周环比 118 一致。**12-09 起台阶式抬升是真实拐点**，但 27→12 的单日回落证明：单日数据不可用于归因。

### 1.3 对比与子站

- 周环比 118/4（Δ+114）：真实抬升，对比期基数 <5，不给百分比是对的
- 月环比 122（12月1-14）/ 9（11月同期）= +1255.6%：方向真实，幅度被低基数放大
- 同比：不可算（GSC 数据自 2026-05 起），报告已正确拒绝编造
- 子站点击：主站 72(57%) / game 33(26%) / pdf 13(10%) / www 6 / viewer 2 / draw 1
- 平均位次：game 8.0、pdf 6.0 **优于**主站 12.0 → 位次已就绪、承接不足

### 1.4 页面结构（Top 8，846 曝光 / 95 点击）

| 页面 | 点击 | 曝光 | CTR | 位次 |
|---|---|---|---|---|
| /tools/handwriting-animation | 39 | 334 | 11.7% | 11.4 |
| game/play/infinite-craft/ | 27 | 197 | 13.7% | 12.0 |
| /tools/html-visual-editor | 10 | 82 | 12.2% | 15.6 |
| / | 7 | 41 | 17.1% | 17.0 |
| /directory/alternatives/discord-nitro | 5 | 47 | 10.6% | 6.0 |
| pdf/en/tools/edit-pdf/ | 3 | 17 | 17.6% | 5.5 |
| /directory/alternatives/figma | 2 | 34 | 5.9% | 10.3 |
| game/play/minesweeper/ | 2 | 94 | 2.1% | 22.8 |

头部 8 页拿走 95/127=74.8% 点击，CTR 普遍 10%+ → **工具页/游戏页的承接是健康的**。

### 1.5 高曝光零点击查询（5 个可立即承接）

| 查询 | 曝光 | 位次 | 判断 |
|---|---|---|---|
| google gemini vs chatgpt | 31 | 10.0 | 首屏边缘，标题没接住 |
| google meet cost vs zoom | 26 | 13.2 | 价格型意图 |
| asana free | 19 | 18.3 | 免费额度型 |
| canva vs gimp | 19 | 13.4 | 对比型 |
| gitlab ci vs svelte | 18 | 1.2 | **疑似意图错配**，二者非同类对比，先验证再动 |

### 1.6 位次已就绪但承接不足

- minesweeper online：18 曝光/2 点击/位次 10.7，页面 CTR 仅 2.1%（94 曝光/2 点击）
- infinite craft 簇：44+17+13+10=84 曝光/21 点击，CTR 17–31%，已验证
- handwriting text animation generator：11/2/9.2，主力页
- rom loader：9/2/4.9，位次极好但曝光少

---

## 2. 报告数据自洽性核验（不回避矛盾）

**【实测发现】报告 §2.5 的"长尾 746 曝光/32 点击/4.3%"与总盘对不上：**

- 全站曝光 10,308，Top 8 合计 846，剩余应为 **9,462**，而非 746
- 746 与 846 相加仅 1,592，与任何已知口径（10,308 页面维度 / 8,186 growth 窗口 / 1,307 查询 Top）均不匹配
- 若用 9,462 作分母，长尾 CTR = 32/9,462 = **0.34%**，比报告说的 4.3% 差一个数量级

**【推断】** 746 可能来自某个未说明的子集或不同时间窗。报告 §六自述"曝光存在两个口径"，但 §2.5 自身混用了口径。

**【建议】** 在动长尾模板之前，先用 `views/traffic.json` 原始计数重算长尾曝光/点击，统一口径。否则"CTR 4.3%→8%"的验收标准无法验证。**这条不是挑刺——它决定 P1-B 动作是否可验收。**

---

## 3. 本项目独立实测核验（推翻报告两处论断）

### 3.1 【实测】四个"待改静态页"已经是静态的

报告 P0-1 动作 2 建议"/terms、/cookie-policy、/about、/contact 改成静态生成"。

本地 `next build --webpack` 输出实测：
```
○ /about        ○ /contact      ○ /cookie-policy
● /[slug]  →  /privacy  /terms
```
`○`=Static，`●`=SSG。**四页已完成静态化，该动作是伪任务，删除。**

### 3.2 【实测】两个 workflow 连续 5 天失败，根因与报告推测完全不同

GitHub Actions run 列表（12-12 至 12-16）：
- Daily Data Sync：49751136002 / 49551979983 / 49233664747 / 49080392493 / 48955145609 全 failure，每次约 30m38s
- SEO Cron：49689395294 / 49408257759 / 49155918024 / 49023659086 / 48883786722 全 failure，每次约 2m

**【实测根因 A】Daily Data Sync = `update-stars` job 超时**
job 日志（153262712722）：
```
Error fetching FredrikNoren/ungit: 503
Error fetching jesseduffield/lazygit: 503
... (大量 503)
✓ 1150 updated, 1174/3996 processed
##[error]The action 'Update GitHub Stars（增量分批）' has timed out after 30 minutes.
```
根因是**GitHub API 持续 503 + 无断点续跑**，跑满 30 分钟超时。报告猜的"Token/并发/Node 漂移"均不成立。

**【实测根因 B】SEO Cron = `audit:related` 真实门禁失败**
job 日志（153058935150）：
```
✗ relatedTools 指向不存在的 id（3 个）: word-counter, image-to-pdf, pdf-merge
✗ seoDesc 超 160 字符（14 个）: text-translator(236), video-studio(167), ...
✗ 地基漂移：有效 slug 数 189 != 基线 176（新增 13 个）
✗ audit:related FAILED
```
根因是**真实数据缺陷**，不是外部超时。报告建议的"指数退避"对此完全无效。

### 3.3 【实测】31 篇手写资源页在 sitemap 之外，部分实际 404

- 手写清单 `handwritten-resources.json`：86 篇
- 线上 sitemap（Vercel 源站实测）：90,342 bytes / **658 URL**，其中资源详情页仅 **55** 个
- 差值 31 篇：全部为 `awesome-selfhosted--*`（25）、`free-for-dev--*`（5）、`public-apis--pokeapi`（1）
- 根因：`app/sitemap.ts` 第 103-108 行从 `getAllResources()`（fmhy 数据源）过滤手写 ID；这 31 篇的 ID 不在 fmhy 数据源中
- 抽样实测（Vercel 生产部署）：
  - `404` /directory/resource/awesome-selfhosted--nextcloud
  - `404` /directory/resource/public-apis--pokeapi
  - `200` /directory/resource/free-for-dev--vercel
  - `200` /directory/resource/artificial-intelligence-00325

**注意：不是所有 31 篇都 404**——部分通过其他数据源进入了 `getAllResources()`。需要逐篇实测才能区分。

**这是全站最大的内容资产浪费：写了原创深度评测、计入了手写清单，但页面不存在或不被 sitemap 收录 → 零曝光。**

### 3.4 【实测】5xx 口径

报告数据：近 7 天 316,343 请求 / 60,590 5xx = 19.1%。
- UA 分布：103 预连接 60,509（99.87%）、浏览器/伪装 59、扫描器 22
- 真实错误 = 59+22 = 81，占 316,343 的 **0.026%**
- 结论：**5xx 不是流量瓶颈**，是一个统计口径问题。报告把它排 P0 是过高的

### 3.5 【实测】首页承接正常

Vercel 源站实测 title/description：
```
Craftisle — 16,000+ Free Tools & Open-Source Software Directory | Craftisle
Browse 16,000+ free & open-source tools across 200+ categories...
```
描述清晰，无需改首页。**报告建议改首页/模板层的优先级也偏低。**

---

## 4. 完整优化方案（按对"每日增长"的杠杆排序）

### P0-A：修复 31 篇手写页的索引断链 【最高杠杆，立即】

**目标**：让 86 篇手写原创页全部可访问且进入 sitemap → 可索引页面数 +36%

**动作**：
1. 逐篇实测 31 篇的 HTTP 状态（Vercel 源站，绕开 Cloudflare 挑战页），分三类：
   - 200 且已在 sitemap → 无需动
   - 200 但不在 sitemap → 修 `app/sitemap.ts` 的资源页数据源
   - 404 → 补资源条目到对应数据源（public-apis / awesome-selfhosted / free-for-dev JSON）
2. `app/sitemap.ts` 资源页生成改为：以 `handwritten-resources.json` 为主键，从 `generated-content-map.ts` 读取 name/url，不再依赖 `getAllResources()` 过滤
3. 对新增/修复的页面触发 IndexNow（`npm run seo:indexnow`）
4. 加一道门禁：`audit:sitemap-coverage` 断言「手写清单 ⊆ sitemap」，防止再次漂移

**验收**：`|手写清单| = |sitemap资源页| = 86`；31 篇全部 200；GSC 收录页面数上升

### P0-B：修 Daily Data Sync 的 update-stars 超时 【立即】

**目标**：workflow 从连续失败转为稳定成功，数据不缺日

**动作**（针对实测根因，不是报告的通配方案）：
1. 读取上次 checkpoint，从第 1174+ 个 repo 续跑，不从头开始
2. 对 503 做指数退避：1s → 2s → 4s → 8s，连续 3 次失败跳过该 repo 并记录
3. 每 200 个 repo 写一次 checkpoint 到 workflow artifact 或仓库文件
4. 设置 job 级 timeout 25min，留 5min 给 push-all，避免整体 30min 超时
5. 失败时 webhook 告警（不要静默失败 5 天）

**验收**：连续 7 天 success；3996 个 repo 全部处理完；无 30min 超时

### P0-C：修 SEO Cron 的真实门禁缺陷 【立即】

**目标**：结构门禁恢复，能真正拦住后续问题

**动作**（针对实测错误，逐条清零）：
1. 修 3 个悬空 `relatedTools` id：`word-counter`、`image-to-pdf`、`pdf-merge`——要么补页面，要么从引用中移除
2. 更新 audit 基线：有效 slug 176 → 189（新增 13 个已存在，基线未同步）
3. 14 个 `seoDesc` 超 160 字符：逐条压缩到 ≤160（这是真实 SEO 缺陷，影响 SERP 截断）
4. 15 个未注册 loader 的工具组件：确认是有意弃用还是漏接，分别处理

**验收**：`npm run audit:related` 通过；SEO Cron 连续 7 天 success；门禁恢复拦截能力

### P1-A：承接 5 个高曝光零点击查询 【一周内】

**目标**：113 曝光 0 点击 → CTR ≥5%（约 6 点击/28 天）

**动作**：
- `google gemini vs chatgpt`（31 曝光/位次10）：找到对比页，title 改"结论前置 + 维度"，首屏加对比表
- `google meet cost vs zoom`（26/13.2）：首屏价格表（含免费额度），title 带 "2026 Pricing"
- `asana free`（19/18.3）：专段"免费版能做什么/限制"，title 带 Free Plan Limits
- `canva vs gimp`（19/13.4）：补"适用人群"结论句
- `gitlab ci vs svelte`（18/位次1.2）：**先验证是否误匹配**——两者非同类工具，若为误匹配则不要在这条上刷标题，改为真实高意图对比页

**验收**：7 天后 GSC 查询维度，这 5 词合计 CTR ≥5%

### P1-B：把位次优势转成点击 【一周内】

**动作**：
- minesweeper 页：CTR 2.1%（94 曝光/2 点击）→ 标题补 "Free / No Download / Online"，首屏加"立即开始"按钮、难度说明。目标 CTR ≥8%
- infinite craft 簇：已验证 CTR 17–31%，扩 2–3 个变体页（free / play online / game online），互相内链，目标簇点击 +50%
- `/tools/handwriting-animation`（39 点击，占全站 30.7%）：补可分享结果页与示例库，提高回访——这是主力页，抗风险需要

**验收**：minesweeper CTR ≥8%；infinite craft 簇点击 +50%

### P1-C：长尾模板改造 【先补数据，再动】

**前置**：按 §2 重算长尾曝光/点击，统一口径。

**动作**（口径确认后）：
- `/directory/*`：title 从"目录式"改为"结论+数量+年份"，description 前置对比结论；列表页加 3–5 行结构化摘要
- `/blog/*`：薄内容页（<400 字）合并或 noindex
- `/categories/*`：加 100–150 字品类解释 + 3 个代表工具差异说明 + 内链到工具页
- 全站模板页加 BreadcrumbList + ItemList 结构化数据

**验收**：长尾 CTR 提升（基线待重算后确定）

### P2：结构优化与供给扩张 【持续】

- game/pdf 位次优势（8.0/6.0）转点击：pdf 复制 edit-pdf（CTR 17.6%）模式到 merge/split/compress
- 主站工具页与子站间加"相关工具"横条，把主站 57% 权重导流
- 供给缺口 41 词按"曝光×位次权重"取前 10，每周做 3 个同族页，不开新品类

### P3：5xx 口径澄清 【低优先级，不为增长】

- Cloudflare 看板加"排除 103"口径，确认真实错误率
- `/api/auth/session` 匿名短路（无 cookie 直接空态，不查库）
- **不动**静态页（已完成）、不动 103 配置（除非确认有害）

---

## 5. 每日增长的验证体系

**唯一验收口径：7 日滚动点击**（每日点击低基数不可用于归因）

| 曲线 | 数据源 | 期望 |
|---|---|---|
| 7 日滚动点击 | GSC（T-2 延迟） | 持续上升 |
| 可索引页面数 | sitemap + 实测 200 | 86 篇全部可索引 |
| 曝光量 | GSC 页面维度 | 持续上升 |
| 高曝光零点击词数 | GSC 查询维度 | 从 5 降到 0 |
| workflow 成功率 | GitHub Actions | 连续 7 天 success |

**监控节奏**：每日看 workflow 状态与 sitemap 覆盖（实时）；每周看 GSC 7 日滚动（T-2）；每两周复核长尾 CTR。

---

## 6. 明确不做的事（避免浪费）

1. **不改静态页**——已是静态
2. **不为 gitlab ci vs svelte 盲改标题**——先验证意图错配
3. **不把 5xx 当增长瓶颈**——真实错误率 0.03%
4. **不报同比**——数据不存在
5. **不混用曝光口径**——只用页面维度 10,308 / CTR 1.2%
6. **不在口径未统一前验收长尾 CTR**——数字对不上，验收无意义

---

## 7. 风险与局限（交接必读）

- GSC 有 2 天延迟，最新完整日永远是 T-2；单日波动（12→27→12）不可用于归因
- 报告数据文件 `views/traffic.json`、`views/growth.json` 在工作台侧，本项目不可访问；本文 §1 数据全部来自用户提供的报告正文，§3 为本项目实测
- 31 篇 sitemap 外页面的 404 状态为抽样实测（4 篇），全量需逐篇跑
- Cloudflare 挑战页阻断 curl 直连生产域名；验证请用 Vercel 源站 URL 或浏览器工具
- "每日增长"在日均 4.5 点击的低基数下不可能单调；本文以 7 日滚动为验收，这是统计诚实，不是降低目标

---

## 8. 行动清单（可直接执行）

| 顺序 | 动作 | 落点 | 预期 |
|---|---|---|---|
| 1 | 全量实测 31 篇 sitemap 外页面状态 | 脚本 + Vercel 源站 | 分清 200/404 |
| 2 | 修 sitemap 资源页数据源 | app/sitemap.ts | 86 篇全部收录 |
| 3 | 补 404 页的资源条目 | 对应数据源 JSON | 31 篇全 200 |
| 4 | 修 update-stars 断点续跑 + 503 退避 | workflow | 不再 30min 超时 |
| 5 | 修 audit:related 三类缺陷 | 数据 + 基线 | 门禁恢复 |
| 6 | 5 个零点击词改标题/首屏 | 页面模板 | CTR 0→≥5% |
| 7 | minesweeper + infinite craft 簇改造 | game 子站 | CTR 与点击双升 |
| 8 | 长尾口径重算后改模板 | directory/blog/categories | 长尾 CTR 提升 |
| 9 | 加 sitemap 覆盖门禁 | audit:sitemap-coverage | 防止再次漂移 |

---

## 9. 执行结果回填（2026-12-16 全部动作完成）

本章记录实际执行结果，覆盖前文基于报告的假设。所有结论均经本地构建 + 线上实测验证。

### 已完成动作与验证

| 动作 | 提交 | 验证结果 |
|---|---|---|
| 1. 全量实测 31 篇 | — | **31/31 全 404**（比抽样推断更严重），证据 `docs/_evidence-status31-20261216.txt` |
| 2+3. 补数据源条目 | `11c5190f` | 31/31 转 200；sitemap 资源页 55→86；线上实测通过 |
| 4. sitemap 覆盖门禁 | `c4fb3543` | `audit:handwritten` 86/86 通过；负向测试正确报警 |
| 5. update-stars 超时 | `37b92474` | 手动触发 run 49811895537 **✓ SUCCESS** 16m45s（原 30min 超时） |
| 6. SEO Cron 门禁 | `f818bec9` | 手动触发 run 49813080467 **✓ SUCCESS** 2m56s（原连续 5 天失败） |
| 6b. 同步覆盖治本 | `4ce6f2fa` | 白名单机制，实测 scrape 恢复 22 id + 4 条目，门禁通过 |
| 7. 高曝光零点击词 | `3e8a80ac` | **根因修正**：3 个对应页存在但零 sitemap URL；补 720 compare 页，sitemap 689→1409 |
| 8. game meta 优化 | `6a5e0a0e`（game 仓库） | minesweeper / infinite-craft 线上 meta 已验证更新 |

### 对原方案的重大修正

1. **动作7根因改变**：报告假设是"title 没接住"，实测发现页面存在（200）、内容真实，但 `/directory/compare/*` 完全不在 sitemap（sitemap.ts 只收录 alternatives/*）。GSC 11 个 compare 页 125 曝光。补 sitemap 比改 title 杠杆大且不编造。未改 title，因项目无真实"结论"数据。
2. **动作9不做（有依据）**：调线上 `/api/analytics/by-type` 拿真实 GSC 数据——
   - tools 2494 曝光 / 62 点击 / 2.5% / 位次 24.8
   - directory 795 曝光 / **0 点击** / 位次 16.8
   - blog 840 曝光 / 2 点击 / 0.2% / 位次 12.8
   - 报告"746 曝光 / 32 点击 / 4.3%"与真实数据完全不符。
   - 且报告建议的改造（title 优化、ItemList/BreadcrumbList schema、SEO H2+FAQ）在 directory 分类页**均已存在**（page.tsx line 161-253、290-340）。
   - 真实瓶颈是位次 16-25（第二页往后），属权重/内链问题，非文案问题。继续改文案是无效功，故不编造改动。

### 累计可索引资产变化

- 手写资源页：55 → 86（+31，且不会再被同步覆盖）
- sitemap 总 URL：689 → 1409（+720 对比页）
- 数据管道：连续失败 → 手动触发双 ✓

### 对"每日自然流量增长"的实际贡献

已消除三类"写了/做了但到不了用户"的断链：31 篇内容 404、720 页不进 sitemap、workflow 连续失败。这些是增长的前置条件，不是增长本身。GSC 有 2 天延迟，效果需在 T+2 起用 7 日滚动点击复核。
