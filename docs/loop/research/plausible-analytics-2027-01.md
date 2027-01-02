# GSC 研究：`/blog/review/plausible-analytics` 的 0 点击到底是谁的问题

- 日期：2027-01-03（B6）
- 数据源：GSC `sc-domain:craftisle.com`，经监控工作台 `kernel/adapters/relay.py`（`mw.craftisle.com` 中转）查询
- 窗口：2026-11-20 → 2026-12-28
- 页面总曝光 15,992 / 点击 0 / 平均位次 7.5（工作台 `views/traffic.json`）

## 一、实测事实

| 维度 | 观测 | 证据 |
|---|---|---|
| 查询 | 采样上限 2000 条里 **1928 条以 `review` 结尾**、**1984 条以 `plausible` 开头**：`plausible algorithm review`(16/P3.5)、`plausible minute review`(15/P8.3)、`plausible critic review`(13/P9.8)、`plausible inventory review`(13/P8.3) …；另有同义/近形形容词变体：`auspicious analytics review`、`fallacious analytics review`、`laughable analytics review`、`permissible analytics review` | GSC `searchAnalytics.query` dimensions=[query] + page equals 过滤 |
| 真实意图词 | `plausible analytics` 只有 **65 曝光 / 平均位次 26.8** | 同上 |
| 设备 | MOBILE 9,067 / DESKTOP 81 / TABLET 2（移动端 ≈ 99%） | GSC dimensions=[device] |
| 国家 | 分散在 ARE 243、ARG 553、AGO 14、ALB 20 … 无单一主力 | GSC dimensions=[country] |

## 二、结论（推断，基于上面的实测）

1. **这不是 CTR 优化问题**。99% 的曝光来自 `plausible <任意词> review` 的拼词组合，搜索者找的不是「Plausible Analytics 这个产品」，页面排到 3–9 位也不会被点——标题怎么写都救不了这种查询。
2. **是「查询空间污染」**：Google 把 `plausible` 当普通英文形容词，与 `review` 模板自动组合，长尾数量上万（2000 条采样未取完），单条曝光都 ≤16。这类曝光对业务没有价值，但会拉低全站 CTR 观感。
3. 真实产品意图（`plausible analytics`）目前只排 **P26.8**，才是需要做的那一块。

## 三、已经做过的动作（2026-12-18，前一轮）

- `app/(marketing)/blog/review/[slug]/page.tsx`：对该 review 单独覆写标题为 `Plausible Analytics Review: Pricing & Privacy`、描述里加 `privacy-first web analytics platform … Google Analytics alternative`。
- 正文首段后加澄清句：「This review covers Plausible Analytics — the privacy-first web analytics platform … It is not about attendance tracking, mail, payment processing…」。

## 四、本轮决定（B6）

- **不二次改标题**。12-18 的改动在 11-20→12-28 窗口里只覆盖了最后 10 天，此时再改一次会让归因彻底失效。复核日期 **2027-01-20**（GSC 数据有 2–3 天回填延迟，那时能看到约 3 周的暴露后数据）。
- 复核判据：① 拼词类查询占比是否仍 >80%；② `plausible analytics` 位次是否从 26.8 前移；③ 该页 CTR 是否离开 0。
- 若 ① 仍成立：B6 后续选项（按代价排序）——(a) 保持现状并在 KPI 里把该页单列剔除；(b) 对该页 `noindex` 止血；(c) 把 review 合并进 `/directory/alternatives/plausible-analytics`。

## 五、写进台账

`data/ctr-ledger.json` 已登记三条：本页（query-pollution / monitoring）、`microsoft-project`（rank-too-low，P45–51）、`kubernetes-managed`（intent-mismatch，`cheap kubernetes hosting` 492 曝光 / P6.5，已改写标题）。
