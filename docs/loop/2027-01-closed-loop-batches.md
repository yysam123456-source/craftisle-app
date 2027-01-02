# Craftisle 五段闭环改造 · 批次 PRD 与验收规格（2027-01-02）

> 范围：用户交互 → 供给 → 收录 → 数据 → 增长，五段连成闭环。
> 依据：`docs/loop/` 本文件 + 现状盘点（2027-01-02 实测：GSC/线上 curl/代码检索/监控工作台 views）。
> 执行约定：本文档一次做全（每批目标/设计/PRD/UI/验收标准/测试用例）；之后从 B1 起逐批实施，**上一批验收全部通过自动进入下一批，不逐批等确认**；验收不通过先修复重验，连续两轮不过才停下来报告。

---

## 0. 目标复述、交付标准与边界

**目标复述**：让"需求 → 供给 → 收录 → 曝光 → 使用 → 数据 → 再选题"每一环都有数据、有回流动作；用户在站内的每个动作都能被看见并回到供给/增长，不再依赖单点 SEO。

**交付标准**：
1. 每个批次改动合入 `main` 并完成 Cloudflare Pages 构建（或对应子站部署），线上实测通过该批全部验收用例；
2. 每个批次产出验收记录 `docs/loop/acceptance/B<n>-<日期>.md`（命令、输出摘要、时间、commit）；
3. 数据口径唯一：匿名交互事件只落第一方 `client_event` 表，GA4/广告脚本不作为依赖；
4. 工作台能一屏看到：目录管道、反馈需求、交互漏斗三项数据（B3 交付）。

**边界（本阶段不做）**：付费/商业化继续隐藏；不新开工具品类/子站；不拉用户本地电脑（除必须的浏览器操作，如 GitHub App 安装/AdSense 控制台）；Newsletter 仍不群发。

**测量基准（起点数据，供验收对比）**：
- GSC 28 天：356 点击 / 50,567 曝光 / CTR 0.70%；抽查 15 条中 5 条已索引、9 条"已发现未收录"、1 条 unknown；
- 第一方 mw `pv_window` 6,130 PV/28 天；`/api/e` 30 天 tool_view 9（含探针）/ tool_start 6 / tool_complete 2 / ratings 0；
- GA4 日数据止于 2026-12-29；Curated 16 条（13 有评分）；薄页（<250 词）盘点 36 个。

---

## 1. 批次总览

| 批次 | 名称 | 对应断点 / 旧 issue | 依赖 | 主要改动面 |
|---|---|---|---|---|
| B1 | 账号与收藏安全 | 交互-1 | — | `auth.ts`、登录/注册 UI、`/api/auth/*` |
| B2 | 数据底座·埋点统一 | 数据-1/2、交互-4 | — | `lib/ga-events.ts`、`lib/client-track.ts`、`/api/e`、`/api/stats/usage`、各调用点、隐私文案 |
| B3 | 观测面·工作台三视图 | 数据-3、交互-2、issue 09 | B2 | 管道状态快照 workflow、反馈汇总 API、工作台 kernel/render |
| B4 | 收录与回链修补 | 收录-2/3、增长-3、交互-3 | — | giscus/反馈卡、3 子站 footer、indexguard sitemap、www sitemap 口径 |
| B5 | 需求→供给周更队列 | 供给-1 | B2、B3 | 选题队列生成器 + 周更 workflow + 工作台视图 |
| B6 | 内容收口与 CTR 第一轮 | 供给-2、增长-1、issue 03/04/11 | — | 36 薄页、plausible-analytics 研究/改写、台账登记 |
| B7 | 收录治理·api-finder 分类页 + IndexNow 自动 | 收录-1 | B5（可选） | `api-finder/category/*`、sitemap、seo-cron workflow |
| B8 | 回访触点·RSS + Newsletter 前置 | 增长-3、交互-5 | — | `app/feed.xml`、layout/footer、文档 |
| B9 | 目录运营规格·防刷/徽章归因/退出 | 供给-3、issue 06 | B2 | `lib/directory-pipeline.ts`、`site_config` 默认值、`lib/badge-embed.ts` |
| B10 | 构建耗时与清理 | 数据/运维、issue 10 | — | workflow 合并、preconnect 清理、耗时记录 |

**执行顺序**：B1 → B2 → B3 → B4 → B5 → B6 → B7 → B8 → B9 → B10。无依赖批次可并行，但不跳序。

---

## 2. 统一执行与验收协议

1. **定义 Done**：代码/内容改完 → push `main` → 等 Cloudflare Pages check-run `success`（子站按其部署方式）→ 按该批测试用例逐条执行线上实测 → 全部通过才记 `ACCEPTED`。
2. **验收记录**：每批写 `docs/loop/acceptance/B<n>-<YYYY-MM-DD>.md`，含 commit、检查命令、实际输出、时间戳；同时推到仓库。
3. **自动推进**：本批 `ACCEPTED` 后立即开始下一批，不等用户催；若某条 AC 失败 → 修复重验（同批内可多轮）；同一 AC 连续两轮不过 → 标记 `BLOCKED` 并写明原因与所需输入，停在该批不拖累后续可并行批。
4. **测试数据纪律**：凡用探针账号/探针数据（如登录探针、反馈探针）的，验收结束必须删除（如 `DELETE /api/user`）或标注 `probe` 并记录。
5. **回滚**：每批一个独立 commit（可 squash）；回滚 = `git revert <sha>` + 推送 + 重新验收。
6. **线上核验 UA**：VM 直连 `craftisle.com` 需带 Safari UA，否则可能被 CF 挑战；务必加 `?cb=<时间戳>` 防缓存。
7. **收尾清理**：删除 `/tmp` 下本次测试文件；关闭本任务启动的进程。

---

## 3. 批次明细

### B1 账号与收藏安全

**目标**：关掉"任意邮箱免密登录"的口子，账号只走 Google OAuth；收藏同步/我的资料在可信会话上工作。

**设计**：
- **两处登录实现都要改**：`auth.ts`（Next 运行时）与 `functions/lib/auth-edge.ts`（Cloudflare Workers 生产实际走的 `/api/auth/*` @auth/core 实现，两者各有一套 providers）——providers 都只保留 `Google`，删除 `Credentials` 分支。
- `components/forms/user-auth-form.tsx`：只剩一个 Google 按钮；去掉邮箱表单、zod 校验、`password: "demo"`。
- `/login`、`/register` 共用同一组件；`/register` 文案改"Sign up"，行为与登录一致（Google 首次授权即建号）。
- `lib/session.ts` / `getSessionUserId` 不变（JWT 会话仍走 `.craftisle.com` cookie）。
- 兼容：Google 不可用时不影响本地收藏（localStorage 仍为匿名默认）。

**PRD**：
- R1 `/api/auth/providers` 只返回 `google`。
- R2 `POST /api/auth/callback/credentials` 不再签发会话（302 到错误页 / 401，无 `next-auth.session-token` cookie）。
- R3 `/login`、`/register` 仅渲染 "Continue with Google" 主按钮，不含 `type="email"` 输入框、不含 "Sign In with Email"。
- R4 `POST /api/auth/signin/google` 正常 302 到 `accounts.google.com`（client_id 有效）。
- R5 `/api/favorites`：未登录 GET → `200 {authenticated:false,items:[]}`；未登录 POST → 401；登录后 GET/POST 正常。
- R6 `/my`、`/favorites`、工具页无新增控制台报错。

**UI**：
- `/login`：居中卡片，标题 "Sign in"，副文案 "Use your Google account — favourites and settings sync across devices."，单一主按钮（Google 图标 + "Continue with Google"）；底部小字 "No account needed to use any tool."
- `/register`：同卡片，标题 "Create your account"，按钮同上，副文案 "Signing up uses your Google account."。
- `/favorites` 页头：未登录提示保留 "Sign in with Google to sync favourites across devices"。

**验收标准**：
- AC1 关闭免密后 `/api/auth/providers` 仅 `google`。
- AC2 用旧 creds 流程 + 探针邮箱拿不到 session cookie（`grep session-token` 计数 0）。
- AC3 线上 `/login` `/register`：SSR HTML 含新标题（`Sign in` / `Create your account`）、不含 `type="email"` 输入框与旧文案；按钮文案 `Continue with Google` 出现在该页加载的 JS chunk 中（该组件在 Suspense 内、客户端渲染）。
- AC4 线上 `/api/auth/signin/google` 302 的 Location 含 `accounts.google.com`。
- AC5 `/api/favorites` 三个状态码/返回断言。
- AC6 抽样 `/my`、`/favorites`、`/tools/json-formatter` 200。

**测试用例**：

| ID | 步骤 | 预期结果 | 方式 |
|---|---|---|---|
| B1-T1 | `curl /api/auth/providers` | JSON 仅含 `google` | 自动(curl) |
| B1-T2 | 取 csrf → POST `/api/auth/callback/credentials`（探针邮箱/密码 demo） | 无 session-token cookie；`/api/auth/session` 返回 null | 自动(curl) |
| B1-T3 | `curl /login`、`/register`（Safari UA + cb） | 含 "Continue with Google"；不含 `type="email"`、"Sign In with Email" | 自动(curl) |
| B1-T4 | POST `/api/auth/signin/google` | 302，Location 以 `https://accounts.google.com/` 开头 | 自动(curl) |
| B1-T5 | `GET /api/favorites` 未登录 / `POST` 未登录 | 200 `{authenticated:false}` / 401 | 自动(curl) |
| B1-T6 | 抽样 3 页状态码 | 均 200 | 自动(curl) |

**风险/回滚**：无 Google 账号用户不能登录（本地收藏、全部工具仍免登录可用）；回滚=revert 本批 commit。探针不得创建真实账号用于正式用途。

---

### B2 数据底座·埋点统一

**目标**：所有行为事件统一落自有第一方 `client_event`（`/api/e`），不再依赖未配置的 GA4；口径唯一、可算漏斗、可供 B5/B9 使用。

**设计**：
- **设计决策 D2-1（口径统一）**：第一方匿名使用统计（页面/交互/性能，无 PII、不用于广告、尊重 DNT）定义为站内必要分析，不受 Cookie 同意横幅门控；GA4 与广告脚本仍仅同意后加载。同步修改 `/cookie-policy` 披露条款。
- **设计决策 D2-2（转发层）**：`lib/ga-events.ts` 的 `trackEvent(name, params)` 保签名不变，内部改为：① 调 `trackClientEvent(name, {toolId: params.tool_id, props})`；② 若 `window.gtag` 存在再双发 GA4。这样所有既有调用点自动进入第一方，不逐个改。
- `lib/client-track.ts`：去掉 consent 队列门控（保留 DNT 检查）；`props` 规范化（≤8 个键、字符串 ≤80、数字保留、其余丢弃）。
- `app/api/e/route.ts`：白名单扩展为：
  `tool_view, tool_start, tool_complete, tool_rating, save_collect, save_remove, search, subscribe, kit_create, submit_start, ai_referral, web_vital, file_download, outbound_click, contact_click, resource_click, external_link, favorite_toggle, category_view, blog_view, tool_use, game_start, copy_result, source_switch`
  （覆盖 `grep trackEvent(` 实际出现的全部事件名）；未知事件 400；props 同样规范化后写库。
- **补齐缺失调用点**（白名单有名字、当前无代码发出的）：
  - `search`：`components/tools-client.tsx` 的工具搜索（输入停顿 600ms 且提交/结果更新时发，带 `q`、`results`）+ `components/command-palette.tsx` 提交时发；这是 B5 的零结果需求信号。
  - `subscribe`：订阅表单成功回调后发。
  - `kit_create`：`/api/kit` 创建成功时客户端发（toolIds 数）。
  - `submit_start`：`/directory/submit` 表单首次 focus 或提交按钮点击时发（每会话一次）。
  - `outbound_click`/`file_download`/`contact_click`：已有 `components/analytics.tsx` 的全局监听，改由 `trackEvent` 自动落第一方即可，无需新代码。
- `app/api/stats/usage/route.ts` 升级（向后兼容）：保留原有 `totals/funnel/ratings/topTools/daily`，新增：
  - `events`: `[{name, n, users}]`（按事件名）；
  - `zeroResultSearches`: `[{q, n}]`（`name='search'` 且 `props->>'results'='0'`，top 20）；
  - `aiReferrals`: `[{source, n}]`（`name='ai_referral'` top 20）；
  - `outbound`: `[{domain, n}]`（`name='outbound_click'` top 20）。
- 清理：`components/analytics/web-vitals-reporter.tsx` 保留但事件走第一方；`lib/ga-events.ts` 顶部注释更新（GA4 可选）。

**PRD**：
- R1 `trackEvent` 全部事件落 `client_event`；GA4 存在时双发。
- R2 `/api/e` 白名单与代码实际事件名一一对应；非法名字 400；props 截断。
- R3 不依赖 Cookie 同意；DNT 仍不发。
- R4 `/api/stats/usage` 新增 4 个字段，旧字段不破坏（工作台 `client_events.json` 脚本仍能跑）。
- R5 `/cookie-policy` 条款更新：说明第一方匿名统计的范围、不含项（IP/UA/邮箱/文件内容）、保留 180 天、DNT。
- R6 匿名 id 仍为浏览器本地随机串，不变。

**UI**：
- 无新页面。Cookie 政策文案新增「匿名使用统计」条目；Cookie 横幅文案核对（如必要微调为"我们使用第一方匿名统计改进工具，不采集个人信息"）。

**验收标准**：
- AC1 线上 POST `/api/e` 发 1 条 `search` 探针（`q=__probe__`, `x:{q:"__probe__",results:0}`）→ 200；`/api/stats/usage?days=1` 的 `totals.search ≥1`、`zeroResultSearches` 出现 `__probe__`。
- AC2 POST 一个不在白名单的事件名 → 400。
- AC3 `GET /api/stats/usage?days=30` 返回 200 且含 `events / zeroResultSearches / aiReferrals / outbound` 四个键（旧字段仍在）。
- AC4 线上工具页 HTML 的 JS 中可检索到 `search` 事件调用（或构建后 chunk 内 `trackClientEvent("search"`），且构建无 TS 错误。
- AC5 `/cookie-policy` 线上 HTML 含"匿名使用统计 / anonymous usage analytics"段落。
- AC6 无 `gtag`/GA4 请求依赖：首页 HTML 不含 `googletagmanager`（保持现状），控制台无新增错误（抽样 1 页 static 资源 200）。

**测试用例**：

| ID | 步骤 | 预期结果 | 方式 |
|---|---|---|---|
| B2-T1 | POST `/api/e` `{n:"search",p:"/tools",a:"anonprobe...",x:{q:"__probe__",results:0}}` | 200 `{ok:true}`，随后 stats 可查 | 自动(curl) |
| B2-T2 | POST `/api/e` `{n:"__evil__"}` | 400 | 自动(curl) |
| B2-T3 | GET `/api/stats/usage?days=30` | 200；keys 含 events/zeroResultSearches/aiReferrals/outbound | 自动(curl) |
| B2-T4 | 旧字段兼容：`days=30` 的 totals/funnel/topTools/daily 存在 | 存在且类型不变 | 自动(curl) |
| B2-T5 | 首页/`/cookie-policy` 抓取断言 | policy 含新条款；首页不含 googletagmanager | 自动(curl) |
| B2-T6 | 前台工具搜索触发验证 | 线上 `/tools` 搜索一个乱串（如 `zzzzqqq`）后 stats 的 totals.search 增加（用浏览器/直接检查代码+探针 API） | 半自动 |

**风险/回滚**：写入量极低（当前日均个位数），Neon 无压力；DNT 用户不采集。回滚=revert。探针事件以 `__probe__` 标注，不做删除（保留可查）。

---

### B3 观测面·工作台三视图 + 管道快照

**目标**：把"投稿管道、反馈与需求、交互漏斗"三块放进监控工作台，让五段数据能被一眼看到（issue 09 一并清掉）。

**设计**：
- **管道快照**：`.github/workflows/directory-pipeline.yml` 在 ① 步骤后新增（即使某轮无改动也执行）：
  调 `POST /api/directory/pipeline?secret=$CRON_SECRET` `{action:"status"}` → 写 `data/directory-pipeline-status.json`（schema：`{updatedAt, counts:{pending, publish_pending, published, rejected, recheck_warn, remove_pending}, outbox:{queued, sent_today}, recent:[{id,name,status,updatedAt}]≤10}`，不含邮箱）→ 仅当内容变化才 commit（`chore(data): pipeline status snapshot`，与自动发布提交合并，避免多触发构建）。
- **反馈汇总**：新增 `GET /api/feedback/summary?secret=CRON_SECRET`（注册进 `functions/api/[[route]].ts`）：返回 `{updatedAt, counts:{tool_error, tool_request}, topErrorTools:[{tool_id,n}]≤10, recentErrors:[{id,tool_id,message≤140,created_at}]≤15, recentRequests:[{id,query,source,created_at}]≤15}`，**不含邮箱、不含 UA/路径**。新增 `.github/workflows/feedback-snapshot.yml`（每日 07:30 UTC + workflow_dispatch）调该接口写 `data/feedback-summary.json` 并 commit。
- **工作台**（`/home/user/Doubao/chats/38460073421940994/监控工作台`）：
  - `kernel/directory_pipeline.py` → `views/directory_pipeline.json`（源：raw.githubusercontent.com/.../craftisle-app/main/data/directory-pipeline-status.json，带 fetchedAt，拿不到写 `{"state":"unavailable"}` 不抛错）；
  - `kernel/feedback_view.py` → `views/feedback.json`（源：feedback-summary.json）；
  - 扩展 `tools/client_events_report.py`（`views/client_events.json`）：保留原字段 + 加 `events/zeroResultSearches/aiReferrals/outbound`（直接透传 stats 新字段）。
  - `data/datasets.yaml` 注册 2 个新数据集；`kernel/render_workbench.py` 增三张卡片（管道数字+最近 10 条 / 反馈需求两张小表 / 交互漏斗与 top 搜索零结果）。
- 本地凭据：尝试从 GitHub Actions 日志/配置取 `CRON_SECRET` 不可行（secret 只写），因此不再依赖本地持有它，状态改由快照文件提供（满足 issue 09 验收"不登录 GitHub 能查状态"——读快照文件即可）。

**PRD**：
- R1 每次 pipeline 运行后快照文件更新（含无审批变化轮次）。
- R2 `GET /api/feedback/summary` 需 secret，否则 401；返回不含任何邮箱明文。
- R3 工作台 3 个视图 JSON 由 `python kernel/run_once.py`（或各自 kernel）可独立生成。
- R4 `render_workbench` 主台包含三块卡片。
- R5 工作台 `tests/run_all.sh` 与 `check_consistency.py` 通过。

**UI**（工作台 HTML，沿用现有卡片/表格样式）：
- 卡片「目录投稿管道」：六个数（待审 / 待发布 / 已上线 / 已拒 / 复验预警 / outbox 积压）+ 最近 10 条表（name/status/updatedAt）；
- 卡片「反馈与需求」：左=报错 Top 工具（tool_id × n）+ 最近报错（message/created_at）；右=一句话需求 list（query/source/created_at）；
- 卡片「主站交互漏斗」：PV(mw 28d)、tool_view、tool_start、tool_complete、收藏次数及转化率 + 搜索零结果 Top + AI 引荐 Top。

**验收标准**：
- AC1 手动 dispatch `directory-pipeline.yml` 一次 → 仓库出现/更新 `data/directory-pipeline-status.json`，字段齐全，`recent` 无 email。
- AC2 `GET /api/feedback/summary` 无 secret 401；带 secret 200 且 4 个 section 存在（用 workspace 里能拿到的 secret；若本地不可得，用 workflow 跑通的日志作证据）。
- AC3 工作台生成 `views/directory_pipeline.json`、`views/feedback.json`、`views/client_events.json`（含新字段），均带 `at`/`source`。
- AC4 `render_workbench` 生成 HTML 中可 grep 到三张卡片标题。
- AC5 工作台测试全绿。

**测试用例**：

| ID | 步骤 | 预期结果 | 方式 |
|---|---|---|---|
| B3-T1 | `gh workflow run directory-pipeline.yml`（或 API）→ 等完成 → 查 raw 文件 | 文件存在、JSON 含 counts/recent，无 email | 自动(GitHub API) |
| B3-T2 | curl `GET /api/feedback/summary`（无 secret / 有 secret） | 401 / 200 + sections | 自动（secret 来自 workflow 日志或 API 探针） |
| B3-T3 | 工作台跑 kernel 生成 3 视图 | 文件生成、字段内联校验 | 自动(Bash) |
| B3-T4 | `render_workbench` HTML grep 三标题 | 命中 | 自动(Bash) |
| B3-T5 | `tests/run_all.sh`（或项目约定测试入口） | 全绿 | 自动(Bash) |

**风险/回滚**：工作台改动需遵守其测试与 datasets 登记；快照仅聚合数据，不泄 PII。回滚=逐仓 revert。

---

### B4 收录与回链修补

**目标**：把"入口断链"修掉：评论区不再显示未配置占位、3 个子站回链主站、indexguard sitemap 可访问、www sitemap 口径确认。

**设计**：
- **评论（giscus）**：paths: `components/giscus-comments.tsx` 读取 `NEXT_PUBLIC_GISCUS_REPO/REPO_ID/CATEGORY/CATEGORY_ID`。先在 Safari/GitHub 侧确认 Giscus App 是否已可安装（需要 GitHub App 授权，API 不能代替）；若可配：在 `craftisle-app` 开启 Discussions（GitHub API）并设置 4 个 `NEXT_PUBLIC_*` 环境变量（CF Pages env）重新构建；验收=博文页出现 `giscus.app` iframe/脚本。若 App 无法自动装：**降级方案**——把 `giscus-comments.tsx` 未配置分支的占位句替换为「反馈引导卡」：文案 "Found a problem or a better way? Tell us." + 链接 `/contact?topic=article-feedback&page=<pathname>` + `/directory/submit`；同时隐藏评论挂载，不再输出 "not yet configured"。
- **子站回链**：`indexguard`（`/home/user/work/indexguard/web/index.html` 与 `docs/index.html` 页脚）、`craftisle-resume`（对应首页/页脚组件）、`fxlab`（`/home/user/work/frontend-design-portal` 首页/页脚；先确认该仓对应 fxlab.craftisle.com 的部署方式）。统一加：`<a href="https://craftisle.com">More free tools on Craftisle</a>`，并部署。
- **indexguard sitemap**：现 robots 已声明 sitemap 但 `https://indexguard.craftisle.com/sitemap.xml` 返回 403（Worker 未实现或被 CF 挑战）。修：在 Worker 路由补 `/sitemap.xml` 静态/动态返回（或放静态资源由静态托管直接返回），验收 200 且 `Content-Type: application/xml` 且含首页 URL。
- **www sitemap**：`https://www.craftisle.com/` 已 301→`https://craftisle.com/`（实测），indexaudit 的 P1"www sitemap 含别的主机"属于 301 后的正常现象——在工作台 indexaudit 口径里标注为"已解释"（不改站点），并在本文档留证。

**PRD**：
- R1 博客/评测/资源详情页文末有可用互动入口（giscus 可用 或 反馈引导卡）。
- R2 indexguard / resume / fxlab 首页 footer 含 `href="https://craftisle.com"` 且文案 "More free tools on Craftisle"。
- R3 `https://indexguard.craftisle.com/sitemap.xml` 200，含 `Sitemap` 对应 URL 列表且 robots 仍指向它。
- R4 页面无 "Comments are not yet configured" 文案。
- R5 上线后全站无新增 404/控制台错误（抽 3 页）。

**UI**：
- 互动区：giscus 主题与站点一致（preferred color scheme）；降级卡为 1 行文案 + 2 个文字链接，放在正文后统一 `max-w-3xl` 容器内。
- 子站 footer：一行浅色文字链接，与既有 footer 链接同字号同色。

**验收标准**：
- AC1 抽 1 篇 blog + 1 篇 review + 1 个 resource 页：无 "not yet configured"，存在 `giscus.app`（或反馈引导卡链接 `/contact?topic=article-feedback`）。
- AC2 三个子站首页 curl：`href="https://craftisle.com` 计数 ≥1。
- AC3 indexguard sitemap：200 + `application/xml` + 含 `https://indexguard.craftisle.com/`；robots 200 含 `Sitemap:`。
- AC4 主站 3 页 200 且无新 4xx 资源（抽样检查 HTML 中外部 script 状态）。

**测试用例**：

| ID | 操作步骤 | 预期结果 | 方式 |
|---|---|---|---|
| B4-T1 | curl 博客/评测/资源页 grep | 无占位句；有 giscus 或引导卡 | 自动(curl) |
| B4-T2 | curl 3 子站首页 grep 回链 | 均 ≥1 | 自动(curl) |
| B4-T3 | curl indexguard sitemap/robots | 200 + xml + Sitemap 行 | 自动(curl) |
| B4-T4 | 主站 3 页 200 抽查 | 200 | 自动(curl) |

**风险/回滚**：giscus 若接通需有 GitHub 讨论版（可能产生外部依赖）；不可用则降级方案不影响验收。子站改动逐仓 revert。

---

### B5 需求→供给周更队列

**目标**：把"用户说要什么"接进"我们做什么"：每周产出可追溯选题队列（需求 → 供给）。

**设计**：
- **输入源**（四条）：
  S1 `tool_request` 表（来自 B3 快照 `views/feedback.json` 的 `recentRequests`，含 query/source）；
  S2 `zeroResultSearches`（来自 `/api/stats/usage`：`search` 且 results=0，聚合 top）；
  S3 GSC 零点击/低 CTR 高曝光页（直接读工作台 `views/traffic.json` 的 `zero_click_pages` 与 `pages`）；
  S4 `data/submission-decisions.json` 中 `rejected` 的诉求（如类别缺口）。
- **生成器**：工作台新增 `kernel/topic_queue.py` → `views/topic_queue.json`（schema：`{updatedAt, items:[{id, title, action: "new-tool"|"fix-page"|"retitle"|"new-guide", source: S1..S4, evidence:{...}, priority: P0/P1/P2, status:"open"}], counts}`）。规则（写死可测）：
  - 同一 query 归一化（小写去标点）合并计数；S2 出现 ≥1 次零结果 → `new-tool`/`new-guide` 候选 P2，≥3 次 P1；
  - S1 每条 → `new-tool` P2，带邮箱去重合并；
  - S3 曝光 ≥300 且 0 点击 → `retitle` P1；CTR <1% 且曝光 ≥500 → `retitle` P2；每页仅 1 条、按曝光降序取前 20；
  - 去重：同 title 归并，保留最高优先级。
- **人工/助手审核**：`data/topic-queue-overrides.json`（仓库内，状态改 `done`/`dropped` 后生成器过滤）。
- **周更**：工作台新增 `kernel/run` 入口（按工作台既有调度/runlog 约定）每日/每周生成；周报里输出「本周队列」卡（B3 工作台的交互/反馈卡已有入口）。另在 `craftisle-app` 的 `docs/loop/` 每周由助手（我）消费队列，选 1–3 条落成下一周 B6/B7 式改动，并回写 overrides。
- **输出用途**：B6/B7 的选题直接来自队列。

**PRD**：
- R1 `views/topic_queue.json` 四源都出现在 `items[].source`（可用性则至少 3 源有数据）。
- R2 生成器幂等，重复跑结果稳定（按 updatedAt 之外字段一致）。
- R3 overrides 能标记 done/dropped 并从 open 列表剔除。
- R4 workbench 渲染「选题队列」卡片（Top 10，含来源与证据）。
- R5 datasets.yaml 注册 `topic_queue`。

**UI**：工作台卡片「选题队列」：表格列 = 优先级 / 动作 / 标题 / 来源 / 证据 / 状态；按优先级排序，Top 10。

**验收标准**：
- AC1 生成 `views/topic_queue.json` 成功，items ≥3，来源 ≥3 类。
- AC2 字段 schema 合格（id/title/action/source/evidence/priority/status 全有）。
- AC3 重复运行两次除时间戳外一致。
- AC4 overrides 生效（标 1 条 done 后 open 列表减少）。
- AC5 渲染 HTML 出现「选题队列」。
- AC6 工作台测试通过。

**测试用例**：

| ID | 步骤 | 预期结果 | 方式 |
|---|---|---|---|
| B5-T1 | 跑 `kernel/topic_queue.py` | 生成 json，四源字段检查 | 自动(Bash) |
| B5-T2 | 再跑一次 diff | 除 updatedAt 外无差异 | 自动(Bash) |
| B5-T3 | 写 overrides 标 done → 再跑 | 对应项从 open 消失 | 自动(Bash) |
| B5-T4 | `render_workbench` HTML grep「选题队列」 | 命中 | 自动(Bash) |
| B5-T5 | 工作台测试（run_all.sh / check_consistency.py） | 全绿 | 自动(Bash) |

**风险/回滚**：S2 依赖 B2；S1 依赖 B3 快照。缺源时生成器降级（记录 `missing`）不崩。回滚=revert。

---

### B6 内容收口与 CTR 第一轮

**目标**：把薄内容补齐；对最大的零点击曝光页做一次有依据的改写并登记复测。

**设计**：
- **薄页收口**：跑 `node scripts/audit-word-count.mjs`（确认口径）拿到 <250 词清单（盘点 36 个）；按前几轮同一规范补正文 + ≥3 条有依据 FAQ（对照组件源码/公式），逐页改后重跑校验直到 0 个薄页；`split-tools-data.mjs --check` 通过。
- **plausible-analytics 研究（issue 04）**：用工作台 GSC 缓存/`GSC_SERVICE_ACCOUNT_JSON` 取该页 query/device/country/searchAppearance 维度（若缓存无，用 SA 调 Search Console API 取近 28 天该页 query 明细）；产出 `docs/loop/research/plausible-analytics-zero-click.md`：结论（摘要吃曝光 vs 词不匹配 vs 标题截断）+ 处置。
- **改写**：根据结论改 title/meta/H1/首屏一句答案；在 `docs/loop/ctr-ledger.md`（或仓库既有 growth-ledger 机制）登记：页面、改前指标（曝光/点击/CTR/均位）、改动、复测日期（T+14）。
- **小批量**：同批只改 1 个最大页 + 按研究结论确定的同因页 ≤3 个，避免一次变量太多。

**PRD**：
- R1 `<250 词` 工具页数量 = 0（`audit-word-count.mjs` 输出校验）。
- R2 每页 ≥3 FAQ 且答案可溯（组件行为/公式）。
- R3 研究文档存在，结论有数据支撑（列出 query/device 数据）。
- R4 改写页线上 title/meta/H1 实际变化（curl grep）。
- R5 CTR 台账有改动前后记录与复测日期。

**UI**：工具页正文保持现有目录/段落/FAQ 组件；改写页 title/H1 首屏遵循现有排版，不改版式。

**验收标准**：
- AC1 审计脚本输出 0 个薄页（记录命令+输出）。
- AC2 抽查 3 个改过的工具页：线上 HTML 词数 ≥250 且含 ≥3 FAQ。
- AC3 plausible 页线上 `<title>`/`<h1>` 与改前不同；研究文档与台账提交。
- AC4 `split-tools-data --check` 通过；`tsc` 不回归（若动 tsx）。

**测试用例**：

| ID | 步骤 | 预期结果 | 方式 |
|---|---|---|---|
| B6-T1 | 跑 `audit-word-count` | 薄页 0 | 自动(Bash) |
| B6-T2 | 抽 3 页线上抓取词数/FAQ | ≥250 词；FAQ≥3 | 自动(curl+python) |
| B6-T3 | plausible 页 title/h1 对比基线 | 有变化且符合新标题 | 自动(curl) |
| B6-T4 | 台账文件存在且字段齐 | 有；复测日期=+14d | 自动(Bash) |

**风险/回滚**：纯内容改动，可逐页 revert；线上构建 ~10 分钟。

---

### B7 收录治理·api-finder 分类页 + IndexNow 自动

**目标**：解决"造出来的页面 Google 不收"（抽样 9/15 未收录，集中于 `/api-finder/category/*`）；新页自动提交 IndexNow。

**设计**：
- **现状量化**：统计每个 `/api-finder/category/<slug>` 的 provider 数、描述字数、内链数；按规则处置：
  规则 G1：provider 数 ≥5 且分类描述 ≥120 词 → 保留索引（`index,follow`）并加入 `/api-finder` 主列表内链；
  规则 G2：provider 数 <5 或描述 <120 词 → 标 `noindex,follow`，且**从 sitemap 移除**（改为在 `/api-finder` 分类索引中展示聚合卡片）；相邻小类合并（可选：若同语言族合并且不丢 URL，保留 URL 仍 200）。
  - 实施落点：`app/(marketing)/api-finder/category/[slug]/page.tsx` 的 `generateMetadata`（robots）与 `app/sitemap.ts` 的过滤条件。
- **内链**：`/api-finder` 页面列出所有 category 链接（按 provider 数降序），已收录分类 ≥2 个站内入口。
- **IndexNow 自动**：`.github/workflows/seo-cron.yml` 或新增步骤：每天 diff 线上 sitemap URL 集 vs `data/indexnow_log.json` 已提交集合，对新 URL（排除 noindex 页）调用 IndexNow API（已有密钥逻辑），把结果追加进 `data/indexnow_log.json`；同时支持 `workflow_dispatch`。
- **sitemap 巡检**：在 `seo-cron` 输出 sitemap 条数变化（记录日志即可）。

**PRD**：
- R1 分类页按 G1/G2 区分 robots；G2 页从 sitemap 移除。
- R2 每类至少从 `/api-finder` 有 1 条内链。
- R3 IndexNow 每日自动：新 sitemap URL 提交、日志追加、可重复执行不重复提交（幂等）。
- R4 变动后 sitemap 无 noindex 页；IndexNow 只提交有效索引页。
- R5 记录治理清单到 `docs/loop/api-finder-index-plan.md`（每页决定与依据）。

**UI**：`/api-finder` 增加「按分类浏览」区块（有 provider 数）；G2 页保留可访问但加一行 "Browse all API categories →"，不改变原内容。

**验收标准**：
- AC1 线上 sitemap：不再包含全部 G2 category URL（对比清单）。
- AC2 抽一个 G2 页 HTML 含 `noindex`；抽一个 G1 页含 `index`。
- AC3 `/api-finder` HTML 含全部分类链接（≥ 分类数）。
- AC4 触发 IndexNow workflow 一次：输出 `new=0`（或新增）且 `data/indexnow_log.json` 无重复；本地 dry-run 模拟一个新 URL 能入库。
- AC5 治理清单文档存在且与线上 sitemap 计数一致。

**测试用例**：

| ID | 步骤 | 预期结果 | 方式 |
|---|---|---|---|
| B7-T1 | curl sitemap → 比对 G2 清单 | 0 个 G2 命中 | 自动(curl+python) |
| B7-T2 | curl G2/G1 页 grep robots meta | noindex / index | 自动(curl) |
| B7-T3 | curl `/api-finder` grep category 链接数 | ≥ 分类数 | 自动(curl) |
| B7-T4 | workflow_dispatch seo-cron → 查 log | 无重复、追加合法 | 自动(GitHub API) |
| B7-T5 | 核对治理清单文档 vs 线上 sitemap 计数 | 一致，G1/G2 页数与文档相符 | 自动(Bash) |

**风险/回滚**：noindex 可能短期掉索引（这些页本未进索引），影响小；规则阈值写在文档可调。回滚=revert。

---

### B8 回访触点·RSS + Newsletter 前置

**目标**：补一个不依赖算法的回访入口（RSS）；Newsletter 是否重启给出可判定前置清单（仍不群发）。

**设计**：
- **RSS/Atom**：新增 `app/feed.xml/route.ts`（仿 `app/llms.txt/route.ts` 静态可导出），输出 RSS 2.0：`title/link/description/language/lastBuildDate` + 最近 50 篇（`allPosts` 按 date 倒序，按既有 slug 规则生成 `<item>` title/link/guid/pubDate/description(截断)）；`app/layout.tsx` metadata 加 `alternates: { types: { "application/rss+xml": "/feed.xml" } }`；`config/site.ts` footer Resources 列加 RSS 链接（或 footer 直接加）。
- **Newsletter 前置**：文档 `docs/loop/newsletter-restart-checklist.md`：订阅确认链路（double opt-in）现状核查（`/api/subscribe` 是否发确认信、确认端点是否存在）、打开/点击可测性、单期原创能力、当前订阅数（若无查询入口，用 `/newsletter` 页或数据库 API 查；不可得则标为待测）。结论写"满足/不满足"，**不群发**。

**PRD**：
- R1 `GET /feed.xml` 200、合法 XML、≥50（或全部若不足）条 item，含最新文章标题。
- R2 首页/所有页 `<head>` 含 RSS alternate 链接；footer 含 `/feed.xml` 链接。
- R3 feed 里 URL 使用 `https://craftisle.com/...` 绝对地址，不指向草稿/未发布内容。
- R4 重启清单文档包含 4 项判定与数据来源、结论；不发送任何群发邮件。

**UI**：footer Resources 列新增 "RSS feed"（外链图标/文字样式同列）。

**验收标准**：
- AC1 curl `/feed.xml` 200 + Content-Type xml + `xml.etree` 解析通过 + item ≥1。
- AC2 首页 HTML 含 `application/rss+xml` 与 `href="/feed.xml"`。
- AC3 feed 无 `http://` 内链、无 noindex 页。
- AC4 清单文档落库，结论字段完整；无群发邮件产生（outbox 无新增 newsletter 发送）。

**测试用例**：

| ID | 步骤 | 预期结果 | 方式 |
|---|---|---|---|
| B8-T1 | curl `/feed.xml` 解析 | 200；xml 合法；item≥50 | 自动(curl+python) |
| B8-T2 | curl 首页 grep rss | 含 alternate + footer 链接 | 自动(curl) |
| B8-T3 | 校验 feed links 前缀 | 全 `https://craftisle.com/` | 自动(python) |
| B8-T4 | 检查 checklist 文档与 outbox | 文档存在；无新增群发 | 自动(Bash)+查文件 |

**风险/回滚**：feed 是纯读接口，风险低；内容更新频率低（文章周更），feed 条目按现有已发布内容即可。

---

### B9 目录运营规格·防刷/徽章归因/退出

**目标**：把目录从"能跑"提升到"有运营规则"（issue 06）：防刷阈值、徽章点击可归因、退出规则明确。

**设计**：
- **防刷（代码）**：`lib/directory-pipeline.ts` 预审新增：
  - 同一提交邮箱 24h 内 ≤2 次（超限拒绝并回信，原因 `rate_limited`；阈值走 `site_config` `dir_max_per_email_day` 默认 2）；
  - 同一提交域名已拒绝/已上线再投 → 既有 duplicate 逻辑覆盖；
  - `name/description` 最短长度（name ≥2、description ≥20）；SPAM_RE 保留；
  - 提交频率可按 `site_config` 调，不写死。
- **徽章归因**：`lib/badge-embed.ts` 的 `badgeLinkFor()` 改为返回 `https://craftisle.com/directory/resource/<slug>?utm_source=directory_badge&utm_medium=badge`；`/directory/badge` 页说明与回信模板（`lib/submission-replies.ts`）同步；统计侧依赖第一方 `pageview` UTM（mw t.js 已采集 us/um）——如果 mw `/stats` 暂无 UTM 维度，则记录缺口到 `docs/loop/` 并纳入后续。
- **退出规则（文档+已有代码）**：现有 30 天复验、掉分≥12 预警、P0/死链下架保留；补充"连续 2 次复验失败/死链 → 下架并回信"（已实现则文档化）。
- 规格文档：`docs/directory-ops-spec.md`（准入 / 防刷 / 复验 / 退出 / 抽检节奏 / 人工抽检 3 条/周）。

**PRD**：
- R1 同一邮箱 24h 第 3 次提交被拒（不落 pending，有回信/记录）。
- R2 描述 <20 字符被拒。
- R3 徽章 link 含 utm_source=directory_badge&utm_medium=badge；徽章页与回信一致。
- R4 运营规格文档落地，含阈值与抽检节奏。
- R5 现有正常投稿流程不受影响。

**UI**：`/directory/badge` 文案更新（含 UTM 说明/示例）；提交表单增加一行「Same email may submit up to 2 tools per day」提示（可选）。

**验收标准**：
- AC1 用探针邮箱连提交 3 次（URL 各异）：前 2 条正常受理/排队，第 3 条被拒并返回限流原因（探针记录最终清掉/标 rejected）。
- AC2 描述过短提交被拒。
- AC3 徽章页 HTML 与 `badge-embed.ts` 输出含 utm 参数。
- AC4 规格文档存在且与代码阈值一致（grep 对比）。
- AC5 `/directory/submit` 正常提交 1 条（合法样例）仍能被受理（不回归）。

**测试用例**：

| ID | 步骤 | 预期结果 | 方式 |
|---|---|---|---|
| B9-T1 | 3 次 POST `/api/directory/submit`（探针） | 第 3 次 429/拒绝+原因 | 自动(curl) |
| B9-T2 | 描述 <20 字提交 | 400/拒绝 | 自动(curl) |
| B9-T3 | 徽章页/模块输出 grep utm | 命中 | 自动(curl/Bash) |
| B9-T4 | 规格文档 vs 代码阈值 grep | 一致 | 自动(Bash) |
| B9-T5 | 合法样例正常提交 1 条（不同邮箱/域名） | 受理成功（200，返回 id），探针随后标 rejected | 自动(curl) |

**风险/回滚**：防刷可能误伤正常用户（阈值宽松：2/天）；所有拒绝有回信/记录可申诉。回滚=revert。

---

### B10 构建耗时与清理

**目标**：把每次 push 10–12 分钟的部署链路摸清、去掉不必要构建与死引用（issue 10）。

**设计/动作**：
- 记录 3 次连续构建耗时（GitHub check-runs / CF API）形成基线表写入 `docs/loop/build-baseline.md`。
- 清理 `app/layout.tsx` 死 preconnect：`api.craftisle.com`（不可达）改为移除或修正（grep 全站其他死引用一并清理）。
- 合并构建触发：检查 `sync-data`、`directory-pipeline` 的 commit 频率与合并可能性；若同一小时内多次 push，尝试让维护窗口合并提交（只做配置层，不改变语义）。
- 评估 CF Pages 构建 watch paths（仅文档侧尝试，若 CF API 支持则设置只对关键路径构建；不支持则记录结论）。
- 检查 `next.config`/构建脚本是否有明显浪费（如重复生成），只做低风险优化，不重构。

**PRD**：
- R1 构建基线表存在（3 次时间）。
- R2 死 preconnect 清零（grep `api.craftisle.com` 在 layout 中为 0）。
- R3 构建触发频率记录与优化项（能改的已改，不能改的写明原因）。
- R4 无回归：首页 200、构建成功。

**UI**：无面向用户 UI。

**验收标准**：
- AC1 基线文档有 3 条真实构建记录（时间戳、时长、来源）。
- AC2 线上首页 HTML 无 `api.craftisle.com` preconnect/dns-prefetch。
- AC3 改动后一次构建 success 且首页 200。
- AC4 若改 workflow，最近一次 scheduled run success。

**测试用例**：

| ID | 步骤 | 预期结果 | 方式 |
|---|---|---|---|
| B10-T1 | 查 GitHub check-runs 3 条完成时间 | 记录入档 | 自动(GitHub API) |
| B10-T2 | curl 首页 grep `api.craftisle.com` | 0 | 自动(curl) |
| B10-T3 | 本次推送后构建状态 | success | 自动(GitHub API) |
| B10-T4 | 首页 200 | 200 | 自动(curl) |

**风险/回滚**：低风险；只动配置/清理，不碰页面逻辑。

---

## 4. 依赖与推进顺序（自动推进规则）

```
B1 → B2 → B3 → B4 → B5 → B6 → B7 → B8 → B9 → B10
             └──→ B5 依赖 B3 的快照与 B2 的 search 事件
B4/B6/B7/B8/B10 相互独立，可与前置并行准备，但提交顺序按编号
```

- 每批结束在 `docs/loop/acceptance/` 写记录并 commit；
- 记录顶部固定三行：`Batch: Bn` / `Status: ACCEPTED | BLOCKED` / `Verified-At: ISO时间`；
- `ACCEPTED` 即开始下一批；`BLOCKED` 写明阻塞 AC、原因、需要的外部输入（如 Giscus App 授权/AdSense 状态）。

---

## 5. 事件口径表（B2 生效，B3/B5/B9 依赖）

| 事件名 | 触发 | 关键 props | 用途 |
|---|---|---|---|
| tool_view | 打开 /tools/<tool> | toolId | 到达量 |
| tool_start | 工具区首次交互 | toolId | 启动率 |
| tool_complete | 点击 Copy/Download/Export/Save | toolId, via | 完成率 |
| tool_rating | 👍/👎 | toolId, rating | 满意度 |
| save_collect / save_remove | 收藏切换 | toolId | 收藏率 |
| search | 工具搜索/命令面板提交 | q, results | 零结果需求（B5） |
| subscribe | 订阅成功 | source | 回访池 |
| kit_create / submit_start | 工具包创建 / 提交表单开始 | n / — | 供给漏斗 |
| ai_referral | 来自 AI 引荐 | source, landing | GEO（B2 后真实可测） |
| web_vital | CLS/INP/longtask | metric, value, page_type | 性能 |
| outbound_click / file_download / contact_click | 全局点击监听 | link_domain / file_name | 转化 |
| resource_click / external_link / favorite_toggle / category_view / blog_view / tool_use / game_start / copy_result / source_switch | 既有各调用点 | 原参数 | 补齐 |

---

## 6. 验收记录模板（每批一份）

```md
# B<n> 验收记录 — <YYYY-MM-DD>
Batch: B<n>
Status: ACCEPTED
Verified-At: <ISO8601>

- commit: <sha>（craftisle-app）
- 关联子站 commit: <repo@sha>（如有）

## 结果
| AC | 结论 | 证据（命令 / 输出摘要） |
|----|------|------------------------|
| AC1 | PASS | ... |

## 线上抽检
- <URL> HTTP 200 ...

## 遗留 / 备注
- ...
```
