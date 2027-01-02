# 目录运营规格（B9 · 2027-01-03）

适用范围：`/directory/submit`（请求收录）→ 审核管道 → 邮件回执 → 上架/徽章。所有阈值可通过 **site_config** 调整（`site-config-sync` 工作流同步），不在代码里写死。

## 1. 反刷阈值（站点配置）

| 键 | 默认 | 生效位置 | 说明 |
|---|---|---|---|
| `dir_max_per_email_day` | `2` | `app/api/directory/submit/route.ts` | 同一提交邮箱 **24 小时内**最多有效提交数（按 `directory_submission.email` 计数，滚动窗口）。超限返回 **HTTP 429** `{code:"rate_limited"}`，不落库、不进审核队列。 |
| `dir_min_description_chars`（硬下限 20，代码常量） | 20 | 同上 + `lib/directory-pipeline.ts` 预审 | 描述 <20 字符直接 400 `code:"bad_description"`；预审层同样拦截（`bad_description`）。 |
| 工具名字符 | ≥2 | 提交接口 | <2 返回 400 `code:"bad_name"`。 |

调参方法：`site_config` 表写 `dir_max_per_email_day` 即可（不要改代码）。每次调参后跑一遍 `curl POST /api/directory/submit` 确认 429 阈值生效。

## 2. 提交表单的文案约束

- 邮箱输入框下方提示：`Same email may submit up to 2 tools per day (valid entries only, 24h window).`
- 描述输入框 placeholder 注明 `at least 20 characters`。

## 3. 徽章与归因（UTM）

- 徽章链接统一为 `https://craftisle.com/directory/resource/<slug>?utm_source=directory_badge&utm_medium=badge`（`lib/badge-embed.ts` 的 `badgeLinkFor` 与 `BADGE_UTM`）。
- 自动回复里：已上架条目 → `https://craftisle.com/directory/curated?utm_source=directory_badge&utm_medium=badge#<entryId>`；未上架 → `https://craftisle.com/directory/badge?utm_source=directory_badge&utm_medium=badge`。
- 徽章页文案已注明 UTM 参数及「不影响收录/评分」。
- 归因读取：第一方 pageview 的 `us/um`（utm_source/utm_medium），工作台 `views/traffic.json` 直接可查。

## 4. 审核与不通过原因（现有）

- 重复 URL、非 http(s)、短链、黑名单、垃圾词（`SPAM_RE`）、缺描述/过短（本轮新增 `bad_description`）。
- 每封回执邮件附带 IndexGuard 评分报告；拒稿回执说明具体原因并允许 7 天后重新提交。

## 5. 人工处理队列

- 需要人工复核的条目集中在工作台「五段闭环 · 投稿管道」卡片（管道快照 `data/directory-pipeline-status.json`：pending / publish_pending / recheck_warn / remove_pending，以及最近 10 条状态）。
- 快照**不含邮箱、不含 URL**；需要看邮箱时走 `/api/directory/pipeline`（带 `x-cron-secret`，在云端调用）。
