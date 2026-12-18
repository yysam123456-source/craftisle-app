# 新内容页提交渠道 Runbook

> 范围：本轮新增的 2 篇指南、3 个 provider 深度页、provider hub、zh-CN 试点页。
> 事实纪律：提交只是**请求抓取**，不承诺收录、不承诺排名。页面质量由 `audit:content-seo` 决定，提交动作不改变质量。
> 方向冻结（DEBT-50，2026-11-05）：用户已明确否决目录站批量提交、自动化外联、付费链接与精确锚文本 guest post。本 runbook **只**列三条零付费一手渠道。

## 提交前门禁（缺一不可）

```bash
NODE_OPTIONS= npm run audit:content-seo
NODE_OPTIONS= npm run audit:sitemap
NODE_OPTIONS= npm run check:lastmod
NODE_OPTIONS= npm run build
```

`audit:content-seo` 必须绿；`data/seo/keyword-evidence.json` 必须通过 `npm run seo:keyword-evidence:check`。
新增页没有真实更新时间来源时 sitemap 不输出 `lastModified`——**禁止用构建时间冒充**，也不要为了提交而改台账。

## 渠道 1：Google Search Console — 网址检查（手动，逐条）

1. 用站点所有权账号登录 Search Console → 选择 `craftisle.com` 资源。
2. 左上「网址检查」输入完整 URL（例如 `https://craftisle.com/blog/tools/gemini-vs-chatgpt-free-api`）。
3. 等待检查完成；若显示「已抓取但未编入索引」，点击「请求编入索引」。
4. 在同一界面用「查看抓取的网页」确认标题、描述、canonical、hreflang 与 JSON-LD 与源码一致。
5. 在 `data/seo/submission-log.md`（如尚未建立，由执行人按同一格式新建）登记：日期 / URL / 检查结果 / 请求是否发出 / 操作人。

**限制**：GSC 的网址检查有配额；不要对全站批量点按。只提交本轮真正新增或实质改写的页面。
站点所有权归属尚未确认（架构 §8.4）：本 runbook 只写步骤，不代操作、不假设权限。

## 渠道 2：Bing Webmaster Tools — 提交 sitemap

1. 用站点所有权账号登录 Bing Webmaster Tools → 选择 `craftisle.com`。
2. Sitemaps → 提交 `https://craftisle.com/sitemap.xml`（只提交站点地图，不逐页手工批量灌 URL）。
3. 在「URL 检查」工具里抽查 1–2 个新页，确认抓取状态。
4. 登记：日期 / sitemap URL / 返回的提交状态 / 操作人。

Bing 推荐 IndexNow 做即时发现，但 sitemap 提交仍是基础兜底；两者不互相替代。

## 渠道 3：IndexNow（已有脚本，范围过滤）

本仓库已有 `scripts/indexnow-ping.mjs`，通知 Bing / Naver / Seznam / Yandex / Yep；**不包含 Google**。

```bash
# 先看会提交什么（不发送）
NODE_OPTIONS= node scripts/indexnow-ping.mjs --only-content-seo

# 人工核对输出后，才真正发送
NODE_OPTIONS= node scripts/indexnow-ping.mjs --only-content-seo --apply
```

- `--only-content-seo` 只选：provider hub + 带 `evidence` 的指南 + 已 published 的编辑层 provider 页 + 已有译文语言的试点页。
- 不带该 flag 时脚本仍按 `data/content-lastmod.json` 的真实改动日期筛选，默认行为未变。
- 每次真实提交会追加到 `data/indexnow_log.json`，供收录延迟归因。
- 不要为了「让脚本有东西可发」虚构更新时间；没有真实改动就不提交。

## 明确禁止（DEBT-50）

- 目录站批量提交、互链农场、自动外联邮件。
- 付费链接、精确锚文本 guest post、以排名为承诺的推广服务。
- 把 IndexNow 当成 Google 提交通道；把「已提交」写成「已收录」。
- 为了通过门禁调低 `lib/content-seo/config.ts` 的任何阈值，或把假设词写成有实测需求。

## 回读与复盘

提交后 7 天再用 GSC `top-queries` / `pages` 读回；新增页若仍无曝光，按架构 §2.3 的解锁条件判断，不要靠再加页面解决。
关键词台账的数字必须由 `npm run seo:keyword-evidence` 重拉生成，禁止手改。
