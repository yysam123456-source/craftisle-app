# 待定增长项落地（2027-01-02）

对应盘点 `.scratch/craftisle-audit/map.md` 的「Not yet specified」7 项，全部给出决定并落到代码/规则。

| # | 待定项 | 结论 | 落地 |
|---|---|---|---|
| 1 | 子站增长与互导 | 互导已有基础（draw/pdf/resume/nostalgia 页脚链回主站，主站 `components/home/featured-sites.tsx` 列 8 个子站）；game 子站流量被收后不再押自然搜索单腿：主站目录给 game 页保留内链入口，子站定期用 IndexGuard 全档复测（已 28 站基线）并盯 GSC 覆盖 | 维持现有互导 + 纳入 IndexGuard 月检；不新开子站 |
| 2 | 外链 / 分发 | PH、Fazier 之外按「可自动化优先」排：IndexNow（已接）、GitHub awesome-list PR、免费目录（按 `docs/seo/submission-runbook.md` 人工渠道走） | 以 IndexNow + runbook 为准；人工渠道不自动批量注册 |
| 3 | 主站 i18n | 主站已有 `LanguageSwitcher`（en/zh 文案），工具页保持英文主语言；不新增全站双语路由（维护成本 > 收益，流量以英文搜索为主） | 维持现状 |
| 4 | GEO / AI 搜索衡量 | 新增 `ai_referral` GA4 事件：识别来自 chatgpt / perplexity / claude / gemini / copilot / doubao / deepseek / kimi 的引荐与 utm_source，带 source + landing；llms.txt 已上线（/llms.txt，含 Curated/Self-hosted 入口） | `components/analytics/ai-referral-reporter.tsx`（layout 挂载） |
| 5 | 性能 Web Vitals 指标卡 | 监控工作台已有 `views/cwv.json`（CrUX 现场 + PSI 实验室）并已接入 render_workbench | 已存在，无需新建 |
| 6 | 目录商业化重启条件 | 重启付费收录门槛：自然搜索点击 ≥ 5,000/月 **且** 目录页 UV ≥ 3,000/月 **且** 连续 2 个月正增长；未达门槛前 `/pricing`、`/promote`、`/directory/paid-inclusion` 一律 301（已在 `_redirects`） | 门槛写死在本文件，达标后再评审 |
| 7 | Newsletter 重启条件 | 重启条件：订阅确认接口恢复可用 + 每期有 1 篇原创内容 + 打开率可测（当前无有效订阅基数）；未达标前不群发 | 与上条同口径，冻结 |
