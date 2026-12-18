# 关键词台账：实测 vs 假设

> 由 `npm run seo:keyword-evidence` 生成；禁止手工改写数字（改了 `--check` 会 P0）。
> 本表只登记**词 → 目标页 → 解锁条件**，不宣称任何假设词有搜索需求。

## 证据口径

- 来源：Vercel 源站 `/api/analytics/top-queries?days=28&limit=1000`（源站 `https://craftisle-n48c6plzr-yysam123456-7242s-projects.vercel.app`；www 域有 Cloudflare 403）。
- 发现方式：vercel-api-latest-production；抓取时间：2026-12-18T06:58:03.510Z。
- 窗口：28 天，快照 2026-11-23T00:00:00.000Z / 2026-11-30T00:00:00.000Z / 2026-12-07T00:00:00.000Z / 2026-12-14T00:00:00.000Z；总查询 603 条，AI/API 相关 18 行。
- 台账完整性：`d61a726fd83b0f198238ded59bcfe58af44df3aefa291997a5627c780b2be9f7`（sha256 of canonical JSON，不含 integrity 自身）。

## 【实测】AI/API 相关查询词

| 查询词 | 曝光 | 点击 | 位次 | 周数 | 类型 | 状态 |
|---|---:|---:|---:|---:|---|---|
| `google gemini vs chatgpt` | 31 | 0 | 10 | 1 | blog | measured |
| `ai/ml api alternatives` | 2 | 0 | 15.5 | 1 | other | measured |
| `claude vs chatgpt` | 2 | 0 | 13 | 1 | blog | measured |
| `ai sites` | 1 | 0 | 36 | 1 | other | measured |
| `all ai prompt hub` | 1 | 0 | 45 | 1 | other | measured |
| `api pokemon` | 1 | 0 | 5 | 1 | other | measured |
| `best free chatgpt` | 1 | 0 | 39 | 1 | tools | measured |
| `best generative ai forums` | 1 | 0 | 57 | 1 | directory | measured |
| `capterra github copilot windsurf tabnine reviews december 2026` | 1 | 0 | 9 | 1 | other | measured |
| `chat gpt mistral` | 1 | 0 | 27 | 1 | other | measured |
| `chatgpt free alternative` | 1 | 0 | 64 | 1 | tools | measured |
| `chatgpt ou mistral` | 1 | 0 | 15 | 1 | other | measured |
| `chatgpt vs mistral` | 1 | 0 | 29 | 1 | blog | measured |
| `chatgpt vs mistral le chat for coding` | 1 | 0 | 4 | 1 | blog | measured |
| `claude or chatgpt which is best` | 1 | 0 | 6 | 1 | directory | measured |
| `copilot free alternative` | 1 | 0 | 30 | 1 | tools | measured |
| `github copilot free alternative` | 1 | 0 | 33 | 1 | tools | measured |
| `hacker news api free` | 1 | 0 | 8 | 1 | tools | measured |

## 【实测零曝光】禁止写成「有需求」的词

| 查询词 | 曝光 | 是否出现在 top 行 | 状态 |
|---|---:|---|---|
| `claude code` | 0 | 否 | hypothesis |
| `no card` | 0 | 否 | hypothesis |
| `no credit card` | 0 | 否 | hypothesis |
| `free api` | 0 | 否 | hypothesis |
| `api key` | 0 | 否 | hypothesis |
| `gemini api` | 0 | 否 | hypothesis |
| `free gemini` | 0 | 否 | hypothesis |
| `claude api` | 0 | 否 | hypothesis |
| `anthropic` | 0 | 否 | hypothesis |

## 词 → 页面主题 → 解锁条件

| 主题 | 状态 | 依据 | 目标页 | 解锁条件 |
|---|---|---|---|---|
| Gemini vs ChatGPT for free API model selection | measured-nearby | 邻近实测词 `google gemini vs chatgpt`（31 imp / pos 10 / 0 clk） | /blog/tools/gemini-vs-chatgpt-free-api | ≥2 连续快照 ∧ 累计 ≥20 imp ∧ 位次 <20（含主题词本身的精确曝光） |
| OpenAI-compatible vs Anthropic-compatible provider selection | hypothesis | 无 GSC 数据支撑 | /blog/tools/openai-vs-anthropic-compatible-apis | ≥2 连续快照 ∧ 累计 ≥20 imp ∧ 位次 <20（当前 0 imp，保持试点） |

## 升级闸门

某主题在 ≥2 个连续周快照、累计 ≥20 imp 且位次 <20 时，才能从 hypothesis / measured-nearby 升级为「实测」并扩页。
未达标前：保持试点页规模；页面文案禁止宣称任何假设词有已验证搜索需求。
