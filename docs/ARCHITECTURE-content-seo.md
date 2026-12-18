# `/api-finder` 内容层 SEO 全量落地设计

> 文档版本：2026-12-18 · 作者：高见远（架构师）
> 触发指令：用户「内容层的 seo 全部做掉」——该指令**覆盖** PRD 原边界（N4 不为 89 家 provider 各建 SEO 页、N5 本轮不做多语言、§1 SEO 只作潜在副产物）。
> 覆盖方式：全部 5 个缺口都落到「机制 + 数据闸门」，而不是无脑铺页。**N4 的薄页顾虑以硬门槛保留，不因「全做」而放弃质量底线。**
>
> ## 事实纪律（本文四类标注）
>
> | 标注 | 含义 |
> |---|---|
> | 【实测】 | 本轮直接从仓库文件 / Vercel API / 生产源站读到的值，可复现 |
> | 【推断】 | 基于实测数据的工程判断，非搜索需求事实 |
> | 【假设】 | 无 GSC 数据支撑的查询词或页面主题，**不得写成「实测有需求」** |
> | 【决策】 | 本设计做出的取舍，附理由 |
>
> 本文所有查询词，除非明确带【实测】前缀，一律是【假设，待 GSC 验证】。

---

## 0. 范围：本轮做什么 / 不做什么

**不在范围**（上一轮技术 SEO 已全绿，禁止破坏）：`title/desc(133 字符)/keywords`、`canonical`、`OG/Twitter`、单 script 的 `SoftwareApplication+WebApplication+BreadcrumbList+FAQPage+HowTo`、`1×H1+6×H2+6×H3`、正文 505 词、sitemap 现有 `/api-finder` 条目（`lastmod` 2026-12-17）、顶部导航 + relatedTools 入链、CC BY 署名。

**在范围**：下列 5 个内容层缺口。

---

## 1. 五个缺口逐项结论

| # | 缺口 | 做什么 | 不做什么 | 理由（证据） |
|---|---|---|---|---|
| 1 | 关键词验证 | 【实测】接通用现有 `lib/seo/gsc-client.ts` + Vercel 生产凭证，建**可复现的证据链**（`scripts/seo/keyword-evidence.mjs` → `data/seo/keyword-evidence.json`），把「词 → 页面主题」的映射写进台账，每个词带 impressions/position/快照日期/来源 | **不**编造 `best free Gemini API no card` / `Claude Code 免费配置` 的「实测需求」；**不**基于零数据直接建关键词落地页 | 【实测】603 词/4 快照里 AI-API 相关仅 20 行，除 `google gemini vs chatgpt`(31 imp/pos10/0 clk) 外全部 1–3 imp；`claude code`/`no card`/`free api`/`api key`/`gemini api`/`anthropic` 全部 **0 曝光**（见 §2） |
| 2 | 高价值内容页 | 复用 `public/data/tool-blogs/_manifest.json` + `app/(marketing)/blog/tools/[slug]/page.tsx`，新增 2–3 篇 **≥800 词**人工审校的长文；新增 `audit-content-seo` 门禁覆盖此类页（现有门禁**不覆盖** tool-blogs） | **不**把现有 279–865 词的短文直接改个标题当「高价值页」；**不**靠调低阈值过闸 | 【实测】13 篇现有 tool-blog 词数 279–865（中位 ≈340），`audit:word-count` 只审 tool/landing/pair/alternatives，**未审 blog/tools** |
| 3 | 多语言 | 先建 hreflang **机制**（`constructMetadata` 加 `languages` 参数 + BCP47 码表 + sitemap alternates），再上 **1 个 zh-CN 人工审校试点页**（翻译已上线英文正文，非编造需求）；扩到 14 语需 GSC 国家数据解锁 | **不**一次性铺 14 份机器翻译页；**不**用 `?lang=` query param（无独立可抓取 URL，hreflang 无法成立） | 【实测】`public/locales/` 用短码（ar/cn/de/…/tr 14 个），`app/sitemap.ts` 用 BCP47 码（zh-CN/zh-TW/ja/…/tr 13 个），**两套码不一致**；无 `app/[lang]` 路由；`constructMetadata` 无 `languages` 参数；analytics 端点未暴露 country 维度 ⇒ 语言选择无法数据驱动 |
| 4 | Provider 内容页 | 建**双门槛机制**：数据层规则（notes≥40 词 ∧ 独有字段≥4 ∧ 无阻断 flag ∧ ≥1 model ⇒ 实测 41/89 合格）+ 编辑层门槛（人工稿 ≥600 独有词）；两层都过才出页；路由 `/api-finder/provider/[id]` + hub；编辑层放 `public/data/free-ai-apis/editorial/`（同步脚本不碰） | **不**给 89 家全建页；**不**把会被每日同步覆盖的字段写死在编辑稿里；**不**让 provider 页进 `toolMeta`（否则 `audit:related` 基线 190 漂移） | 【实测】notes 中位 46 词、max 97 词，单独成页必然薄；规则筛出 41 家；`sync-free-ai-apis.mjs` 用 `contentChanged` diff 驱动，只写 providers/models/ended/meta 四个文件 |
| 5 | 外链/内链 | 内链：hub 页 + api-finder 正文「深度指南」区块 + blog JSON 内链字段 + 补第 2 处 relatedTools 入链。站外**仅**三条零付费一手渠道：GSC 网址检查手动请求索引、Bing Webmaster Tools 手动提交 sitemap、IndexNow（已有脚本） | **不**做目录站批量提交、自动化外联、付费链接、精确锚文本 guest post | 【实测】`SEO-Link-Building-Strategy.md` 顶部标注 **方向冻结（DEBT-50，2026-11-05）**，用户已明确否决上述手法；`scripts/indexnow-ping.mjs` 已存在且只通知 Bing/Naver/Seznam/Yandex/Yep（**不含 Google**） |

---

## 2. GSC 关键词验证的实际情况（实测，非推测）

### 2.1 凭证与可达性

| 项 | 实测结果 | 取证方式 |
|---|---|---|
| 本地 `.env` / `.env.local` | **无** `GSC_SERVICE_ACCOUNT_*`；仅有 `GOOGLE_CLIENT_ID/SECRET`（OAuth，非 GSC 服务账号） | 只筛键名，未打印值 |
| Vercel 生产环境变量 | **已配置**：`GSC_SERVICE_ACCOUNT_KEY`（type=sensitive）、`GSC_SERVICE_ACCOUNT_EMAIL`（type=encrypted），target 均含 production | Vercel API `GET /v9/projects/{id}/env`，只取 `key/type/target` |
| `https://www.craftisle.com/api/analytics/trends` | **HTTP 403**（Cloudflare 挑战页） | `curl -o /dev/null -w %{http_code}` |
| Vercel 源站 `*.vercel.app/api/analytics/*` | **200，返回真实数据** | 绕过 Cloudflare 直连 `dpl_AcWH3n7uvtivXpnMddyGwfu5ud…` |
| 结论 | GSC 管道**在生产是通的**，障碍只是 Cloudflare 挡了 `www` 域名的读端点。关键词验证不需要新凭证，需要的是**换源站取证 + 固化证据文件** | — |

### 2.2 真实词数据（`top-queries?days=28`，4 个周快照 2026-11-23 / 11-30 / 12-07 / 12-14）

- 总查询数 **603**；AI/API 相关命中 **20 行**，逐行如下（其余 1 imp 的零散词省略）：

| 查询词 | 曝光 | 点击 | 位次 | 类型 |
|---|---:|---:|---:|---|
| `google gemini vs chatgpt` | 31 | 0 | 10.0 | blog |
| `ai/ml api alternatives` | 2 | 0 | 15.5 | other |
| `claude vs chatgpt` | 2 | 0 | 13.0 | blog |
| `chatgpt vs mistral` | 1 | 0 | 29.0 | blog |
| `github copilot free alternative` | 1 | 0 | 33.0 | tools |
| `best free chatgpt` / `chatgpt free alternative` / `advanced ai free` | 各 1 | 0 | 39–64 | tools |

- **零曝光词（逐字符串精确匹配，实测 0 行）**：`claude code`、`no card`、`no credit card`、`free api`、`api key`、`gemini api`、`free gemini`、`claude api`、`anthropic`。
- 页面级归因（`pages?limit=500`，最新周 2026-12-14，182 个有曝光页）：**`/api-finder` 无任何 impression 行**——该页 2026-12-17 才上线，晚于最新快照，连被抓取都还没发生。
- country 维度：现有 analytics 路由不输出 `country` 字段（`top-queries` 聚合模式只取 global 行），**无法据此选语言**。

### 2.3 由此产生的硬约束

1. PRD §9 P1 举例的两个主题只能标【假设，待 GSC 验证】，页面正文不得出现「根据搜索数据」「很多人在搜」之类表述。
2. 唯一有真实需求邻近信号的是 **`google gemini vs chatgpt`（31 imp / pos 10 / 0 clk）**。可据此做 1 篇「Gemini vs ChatGPT」角度的深度指南（内容基于工具真实能力：筛出提供 Gemini 模型的免费 provider），这是**有邻近实测支撑的假设**，比 `no card` 主题稳。
3. 关键词落地页的**解锁闸门**：某主题在 ≥2 个连续周快照、累计 ≥20 imp 且位次 <20 时才可升级为「实测」并扩页；未达标保持 0 页或仅试点页。

---

## 3. 完整文件列表

### 3.1 新建

| 路径 | 用途 | 归属任务 |
|---|---|---|
| `lib/content-seo/config.ts` | 阈值常量、页面类型→最低词数、provider 门槛参数、locale 码表（短码↔BCP47）、路由构造器。**单一事实源** | T1 |
| `lib/content-seo/loaders.ts` | 读 editorial / guide / translation JSON，统一返回 `{data, source, errors}`，缺文件不抛异常 | T1 |
| `lib/content-seo/eligibility.ts` | `isProviderEligible(provider, models, editorial)` 纯函数 + 失败原因枚举 | T1 |
| `lib/content-seo/word-count.ts` | 与 `audit:word-count` 同口径的可见正文字数统计（复用 `FIELDS_OF` 语义，不复制魔法数字） | T1 |
| `scripts/audit-content-seo.mjs` | 新门禁：页数门槛 + provider 双门槛 + 翻译字段完整性 + 新人审标记 | T1 |
| `audit-baselines/content-seo.json` | 新门禁的既有薄页基线（初始为空 `{}`，新增薄页 P0） | T1 |
| `scripts/seo/keyword-evidence.mjs` | 从 Vercel 源站 `top-queries` 拉数 → 过滤 AI-API 相关 → 写证据文件；`--check` 只校验不写 | T2 |
| `data/seo/keyword-evidence.json` | 词证据台账（query/impressions/clicks/position/snapshots/source/fetchedAt/status） | T2 |
| `docs/seo/keyword-hypotheses.md` | 「词 → 目标页 → 解锁条件」登记表，逐条标【实测】/【假设】 | T2 |
| `public/data/tool-blogs/<slug-a>.json` | 高价值指南 A（Gemini vs ChatGPT 角度，≥800 词） | T3 |
| `public/data/tool-blogs/<slug-b>.json` | 高价值指南 B（OpenAI-compatible vs Anthropic-compatible 选型，≥800 词） | T3 |
| `public/data/free-ai-apis/editorial/_manifest.json` | 人工编辑层清单：`{id, words, reviewer, reviewedAt, status}`。**同步脚本不写此目录** | T4 |
| `public/data/free-ai-apis/editorial/<id>.json` | 试点 provider 的人工稿（≥600 独有词），仅对 T4 选定的少数 id | T4 |
| `app/(marketing)/api-finder/provider/page.tsx` | provider 页 hub，只列双门槛通过的 id | T4 |
| `app/(marketing)/api-finder/provider/[id]/page.tsx` | provider 详情页，`generateStaticParams` 只产出合格 id | T4 |
| `app/(marketing)/api-finder/l/[lang]/page.tsx` | 翻译试点页路由（`/api-finder/l/<bcp47>`）。用 `l` 段避免与 `provider` 动态段冲突 | T5 |
| `public/data/i18n/api-finder/zh-CN.json` | zh-CN 人工审校翻译字段 + `reviewedBy/reviewedAt/sourceHash` | T5 |
| `docs/seo/submission-runbook.md` | 三条零付费渠道的手动操作步骤 + 登记格式 | T5 |

### 3.2 修改

| 路径 | 改动 | 归属任务 |
|---|---|---|
| `package.json` | 加 `audit:content-seo`、`seo:keyword-evidence`、`seo:keyword-evidence:check` 三个 script | T1 |
| `public/data/tool-blogs/_manifest.json` | 追加 T3 的 2 条（sitemap 自动收录，无需改 sitemap.ts） | T3 |
| `app/(marketing)/blog/tools/[slug]/page.tsx` | 正文末尾加「Related guides / Back to API Finder」内链区块；`ToolBlogContent` 加可选 `evidence`/`relatedIds` 字段 | T3 |
| `app/(marketing)/api-finder/page.tsx` | 加「Deep-dive guides」区块（指向 2 篇指南 + provider hub）；**不动** metadata/canonical/JSON-LD/现有正文区块 | T3 |
| `lib/tools.ts` | 给 `free-ai-api-finder` 的 relatedTools 补第 2 处入链（在当前 1 处 `html-visual-editor` 之外）；**不新增 toolMeta 条目** | T3 |
| `app/sitemap.ts` | 追加 provider hub + 合格 provider 页 + 翻译试点页；翻译页带 `alternates.languages`；现有 `/api-finder` 条目**原样保留** | T4/T5 |
| `lib/utils.ts` | `constructMetadata` 增可选 `languages?: Record<string,string>`，写入 `alternates.languages` 与 `openGraph.locale`；不传时行为**逐字节不变** | T5 |
| `scripts/indexnow-ping.mjs` | 加 `--only-content-seo` 过滤，避免每次全量 ping；默认行为不变 | T5 |

---

## 4. 数据结构与接口

### 4.1 类图

```mermaid
classDiagram
    %% ── 配置 / 单一事实源 ──
    class ContentSeoConfig {
        +THRESHOLDS: Record~PageType, number~
        +PROVIDER_RULE: ProviderRule
        +LOCALE_MAP: Record~string, string~
        +CONTENT_ROUTES: RouteBuilders
        +KEYWORD_UNLOCK: KeywordUnlockRule
    }
    class ProviderRule {
        +minNotesWords: int
        +minDistinctFields: int
        +blockingFlags: string[]
        +minModels: int
        +minEditorialWords: int
    }
    class KeywordUnlockRule {
        +minSnapshots: int
        +minImpressions: int
        +maxPosition: int
    }

    %% ── 数据模型 ──
    class Provider {
        +id: string
        +name: string
        +tier: "permanent"|"renewable"|"trial"
        +notes: string
        +verified: string
        +flags: string[]
        +card: boolean
        +openai_compatible: boolean
        +new: boolean
    }
    class Model {
        +provider: string
        +id: string
        +name: string
        +type: string
        +context: int
        +vision: boolean
    }
    class EditorialEntry {
        +id: string
        +words: int
        +reviewer: string
        +reviewedAt: string
        +status: "draft"|"published"
        +sections: EditorialSection[]
    }
    class EditorialSection {
        +heading: string
        +body: string
        +citations: string[]
    }
    class GuideEntry {
        +slug: string
        +title: string
        +toolUrl: string
        +evidence: EvidenceRef
        +content: GuideContent
        +relatedIds: string[]
    }
    class EvidenceRef {
        +status: "measured"|"hypothesis"
        +queries: string[]
        +source: string
        +snapshots: string[]
    }
    class TranslationEntry {
        +lang: string
        +fields: Record~string,string~
        +reviewedBy: string
        +reviewedAt: string
        +sourceHash: string
    }
    class KeywordEvidence {
        +query: string
        +impressions: int
        +clicks: int
        +position: float
        +snapshots: string[]
        +status: "measured"|"hypothesis"
    }

    %% ── 服务 ──
    class ContentLoaders {
        +loadEditorial(id) EditorialEntry
        +loadGuide(slug) GuideEntry
        +loadTranslation(lang) TranslationEntry
        +loadKeywordEvidence() KeywordEvidence[]
    }
    class EligibilityService {
        +isProviderEligible(p, models, ed) EligibilityResult
        +eligibleIds() string[]
        +rejectReasons(p) string[]
    }
    class EligibilityResult {
        +eligible: boolean
        +dataPass: boolean
        +editorialPass: boolean
        +reasons: string[]
    }
    class WordCounter {
        +countFields(obj, fields) int
        +assertMin(id, type, words) GateResult
    }
    class ContentGate {
        +run() GateReport
        +checkGuides() GateResult[]
        +checkProviders() GateResult[]
        +checkTranslations() GateResult[]
    }
    class HreflangBuilder {
        +build(lang, allLangs) Metadata
        +sitemapAlternates(slug) object
    }
    class SitemapIntegrator {
        +providerPages() SitemapEntry[]
        +translatedPages() SitemapEntry[]
        +preserveExisting(entry) SitemapEntry
    }

    %% ── 关系 ──
    ContentSeoConfig *-- ProviderRule
    ContentSeoConfig *-- KeywordUnlockRule
    Provider "1" --> "0..*" Model : hosts
    Provider "1" --> "0..1" EditorialEntry : augmented by
    EditorialEntry *-- EditorialSection
    GuideEntry *-- EvidenceRef
    EvidenceRef --> KeywordEvidence : cites
    ContentLoaders --> EditorialEntry : reads
    ContentLoaders --> GuideEntry : reads
    ContentLoaders --> TranslationEntry : reads
    ContentLoaders --> KeywordEvidence : reads
    EligibilityService --> Provider : evaluates
    EligibilityService --> EditorialEntry : requires
    EligibilityService --> ContentSeoConfig : uses ProviderRule
    EligibilityService ..> EligibilityResult : returns
    ContentGate --> WordCounter : uses
    ContentGate --> EligibilityService : uses
    ContentGate --> ContentLoaders : uses
    HreflangBuilder --> ContentSeoConfig : uses LOCALE_MAP
    SitemapIntegrator --> EligibilityService : eligibleIds
    SitemapIntegrator --> HreflangBuilder : alternates
```

### 4.2 内容页 schema（guide，复用现有 `ToolBlogContent` 并向后兼容）

```ts
interface GuideEntry {
  slug: string;                 // 文件名 + /blog/tools/<slug>
  title: string;                // H1，含假设主题词但不得声称「实测」
  toolName: string; toolUrl: string; category: string;
  date: string; readTime: number; tags: string[];
  keyTakeaways?: string[];
  evidence: {                   // 新增：可审计的证据块
    status: "measured" | "hypothesis";
    queries: string[];          // 来自 keyword-evidence.json；hypothesis 时写明来源
    source: "gsc-top-queries" | "tool-capability" | "prd-p1";
    snapshots: string[];
  };
  relatedIds: string[];         // 新增：内链到 /api-finder 与 provider hub
  content: { intro: string; sections: {heading: string; body: string}[]; conclusion: string };
}
```

### 4.3 多语言字段清单（可审计，禁止机器糊弄）

每个 `public/data/i18n/api-finder/<bcp47>.json` 必须包含且仅包含以下 12 个字段；缺一即 `audit:content-seo` P0：

| 字段 | 来源（英文原文） | 审校要求 |
|---|---|---|
| `title` / `description` | `toolMeta["free-ai-api-finder"].seoTitle/seoDesc` | 译文，不新增关键词主张 |
| `quickAnswer` | api-finder 页 Quick Answer 段 | 逐句对照，保留「index, not a service provider」限定语 |
| `h2.*`（6 个）/ `h3.*`（6 个） | 现有 H2/H3 | 语义翻译，不增删标题数量 |
| `faq[].q` / `faq[].a` | `toolMeta.faq` | 逐条对齐，条数必须相等 |
| `disclaimer` | CC BY + 「verify terms at the provider」 | 不得删减免责声明 |
| `reviewedBy` / `reviewedAt` / `sourceHash` | 人工填写 | `sourceHash` = 英文源文案的 sha256，源文案变更即需重译 |

路由与码表：`public/locales/` 短码 `cn/jp/de/fr/es` → sitemap BCP47 `zh-CN/ja/de/fr/es`，映射写死在 `ContentSeoConfig.LOCALE_MAP`，禁止运行时猜测。

### 4.4 Provider 门槛规则（`lib/content-seo/eligibility.ts`）

```ts
// 数据层（实测筛出 41/89，见 §6.2）
dataPass = notesWords >= 40
        && distinctFilledFields(free_offer, rate_limit, quota, signup, extra_setup, verification, notes) >= 4
        && !flags.some(f => ["models-unconfirmed","base-url-unconfirmed"].includes(f))
        && models.filter(m => m.provider === p.id).length >= 1;

// 编辑层（防薄页第二道）
editorialPass = editorial?.status === "published"
             && editorial.words >= 600
             && editorial.reviewedAt 非空;

// 出页 = dataPass && editorialPass；否则：不生成路由、不进 sitemap、hub 不链接
```

字段来源纪律：详情页的 `free_offer/rate_limit/quota/signup/card/protocol/verified_date/model_list` **全部运行时从 `providers.json`/`models.json` 读**；编辑稿**只允许**写方法论、选型建议、风险解释、术语表等不会被同步冲掉的内容。`meta.json._generated` 明示 `do not edit by hand`，绝不手改。

### 4.5 程序调用流

```mermaid
sequenceDiagram
    participant C as Vercel Cron (weekly)
    participant G as gsc-client.ts
    participant DB as Prisma SearchQuery/PageMetric
    participant E as keyword-evidence.mjs
    participant F as data/seo/keyword-evidence.json
    participant A as audit-content-seo.mjs
    participant S as app/sitemap.ts
    participant U as ProviderPage /api-finder/provider/[id]

    C->>G: fetchGscData(90d) + fetchGscPerformance(query,page)
    G-->>C: rows (configured=true, 生产凭证已就位)
    C->>DB: upsert SearchQuery / PageMetric / SiteMetric
    Note over C,DB: 现有管道不动；www 403 只影响读取展示，不影响写入

    E->>DB: GET /api/analytics/top-queries?days=28 (经 Vercel 源站)
    DB-->>E: 603 queries / 4 snapshots
    E->>E: 过滤 AI-API 相关；精确匹配零曝光词
    E->>F: 写 query/imp/pos/snapshots/status(measured|hypothesis)
    E-->>A: --check 模式返回是否与台账一致

    A->>A: checkGuides: countFields ≥ 800
    A->>A: checkProviders: dataPass && editorialPass && 边界外 id 无路由
    A->>A: checkTranslations: 12 字段齐 + reviewedBy + sourceHash 匹配
    A-->>A: P0 → exit 1（阻断发布）

    S->>S: 读 eligibleIds() → 只输出合格 provider URL
    S->>S: 翻译页加 alternates.languages；保留 /api-finder 原条目
    U->>U: generateStaticParams = eligibleIds()
    U->>U: 运行时从 providers.json/models.json 取字段 + editorial 取独有稿
```

---

## 5. 有序任务列表（T1–T5，均可独立 commit）

### T1 — 基础设施与单一事实源（P0，无依赖）

- **文件**：`lib/content-seo/config.ts`、`lib/content-seo/loaders.ts`、`lib/content-seo/eligibility.ts`、`lib/content-seo/word-count.ts`、`scripts/audit-content-seo.mjs`、`audit-baselines/content-seo.json`、`package.json`
- **动作**：落地阈值常量（guide 800 / provider 数据 notes 40 / 编辑 600 / translation 12 字段）、locale 码表、四个纯函数模块与新门禁脚本；基线初始为空
- **验收点**：`npm run audit:content-seo` 退出码 0 且输出 `0 个新页面`；负向测试（临时造一个 700 词 guide JSON）报 P0「新增薄页」；`audit:types` 通过
- **独立 commit**：✅ 只加文件 + 3 条 script，不改任何现有页面

### T2 — GSC 关键词证据链（P0，依赖 T1）

- **文件**：`scripts/seo/keyword-evidence.mjs`、`data/seo/keyword-evidence.json`、`docs/seo/keyword-hypotheses.md`、`package.json`
- **动作**：脚本经 Vercel 源站拉 28d 数据（键名/token 从环境或本地 token 文件读，**不落库、不打印**），产出证据台账；把 `google gemini vs chatgpt` 标 `measured-nearby`、其余主题标 `hypothesis`；写解锁条件
- **验收点**：台账里 `claude code`/`no card`/`free api` 等 status=`hypothesis` 且 impressions=0；`--check` 在篡改台账后报 P0；任何页面文案不得出现这些词「实测有需求」的表述（grep 校验）
- **独立 commit**：✅ 只加脚本/数据/文档，不改渲染

### T3 — 高价值内容页 + 内链（P1，依赖 T1）

- **文件**：2×`public/data/tool-blogs/<slug>.json`、`public/data/tool-blogs/_manifest.json`、`app/(marketing)/blog/tools/[slug]/page.tsx`、`app/(marketing)/api-finder/page.tsx`、`lib/tools.ts`
- **动作**：写 2 篇 ≥800 词人工稿（A：Gemini vs ChatGPT，基于已有 31 imp 邻近信号 + 工具的 Gemini provider 数据；B：OpenAI-compatible vs Anthropic-compatible 选型，标假设）；manifest 追加；blog 页加内链区块；api-finder 页加 Deep-dive 区块；relatedTools 补第 2 处入链
- **验收点**：`audit:content-seo` 报告两页 ≥800；`audit:sitemap` 见两条新 `/blog/tools/*` 且路由可解析；`audit:related` 仍为 190；`audit:word-count` 无新增薄页；`/api-finder` 的 title/desc/canonical/JSON-LD 与改动前 diff 为空
- **独立 commit**：✅ sitemap 由 manifest 自动收录，无需改 sitemap.ts

### T4 — Provider 内容页 + 薄页双门槛（P1，依赖 T1）

- **文件**：`public/data/free-ai-apis/editorial/_manifest.json`、试点 `editorial/<id>.json`、`app/(marketing)/api-finder/provider/page.tsx`、`app/(marketing)/api-finder/provider/[id]/page.tsx`、`app/sitemap.ts`
- **动作**：先跑 `eligibility.eligibleIds()`（实测 41 家数据层合格），选 2–3 家写人工稿达编辑层；hub + 详情页运行时读权威 JSON；sitemap 只收合格 id，`lastModified` 用 `provider.verified`（真实来源，非 now）
- **验收点**：合格集合 = 41（数据层）/ 2–3（双门槛全过）；`generateStaticParams` 只产出双门槛 id；不合格 id 直访 404；`validate:data` 通过；`audit:sitemap` 所有新 URL 可解析且现有 `/api-finder` 条目未变；带 `lastmod` 的 URL 均在 `data/content-lastmod.json` 中（`check:lastmod` 通过）或**不输出** lastmod
- **独立 commit**：✅ 编辑目录不在同步脚本写入列表，`sync:free-ai-apis --dry-run` 无 diff

### T5 — 多语言试点 + 提交渠道 + 全门禁联调（P1，依赖 T1、T4）

- **文件**：`lib/utils.ts`、`app/(marketing)/api-finder/l/[lang]/page.tsx`、`public/data/i18n/api-finder/zh-CN.json`、`app/sitemap.ts`、`scripts/indexnow-ping.mjs`、`docs/seo/submission-runbook.md`
- **动作**：`constructMetadata` 加 `languages`（不传时行为不变）；zh-CN 12 字段人工审校稿 + `sourceHash`；sitemap 加 `alternates.languages`（en 自指 + zh-CN）；runbook 写 GSC 手动请求索引 / Bing Webmaster Tools 提交 sitemap / IndexNow `--only-content-seo`
- **验收点**：`/api-finder/l/zh-CN` 有 self-canonical + hreflang en/zh-CN；英文页 hreflang 回指 zh-CN；`audit:schema` 通过；**全门禁绿**：`audit:pages` / `audit:related`(190) / `audit:sitemap` / `audit:schema` / `check:lastmod` / `audit:word-count` / `validate:data` / `audit:types` / `audit:handwritten` / `audit:content-seo`
- **独立 commit**：✅ 可拆为「机制 + 试点页」与「runbook」两个 commit

### 任务依赖图

```mermaid
graph LR
    T1[T1 基础设施与单一事实源] --> T2[T2 GSC 关键词证据链]
    T1 --> T3[T3 高价值内容页 + 内链]
    T1 --> T4[T4 Provider 内容页 + 双门槛]
    T1 --> T5[T5 多语言试点 + 提交渠道]
    T4 --> T5
    T3 -.内链引用.-> T4
    T2 -.解锁判定.-> T3
```

### Required Packages

**零新增依赖**（硬约束：零新增付费依赖）。全部用现有栈：Next.js `Metadata`/`generateStaticParams`、Node `fs`/`crypto`、既有 `@prisma/client`、既有 `fetch`。不引入 i18n 库、不引入翻译 API SDK、不引入新 schema 校验库。

---

## 6. 门禁影响与薄页防线

### 6.1 门禁矩阵

| 门禁 | 本轮是否受影响 | 具体处置 |
|---|---|---|
| `audit:pages` | 否 | 不新增 `toolMeta` / `componentLoaders` / `app/tools/<id>` 静态页 |
| `audit:related`（基线 190） | **需盯** | 只给**现有** `free-ai-api-finder` 补 relatedTools 入链；新增的是内容页不是 tool ⇒ slug 数不变。若误加 toolMeta 会立刻漂移 |
| `audit:sitemap` | **是** | 新 URL 必须能被真实路由解析（动态段 `[id]`/`[lang]` 可匹配）；`alternates` 不得指向 404；`/api-finder` 原条目保留；出口去重仍生效 |
| `audit:schema` | **是** | guide 沿用现有 Article JSON-LD；provider 页用 `Dataset`（`variableMeasured` 描述筛选维度）+ BreadcrumbList；翻译页 `inLanguage` 随 lang；单 script 不被拆 |
| `check:lastmod` | **需盯** | 新页带 lastmod 必须先在 `growth-ledger.json` 登记并由 `sync:lastmod` 生成；否则**不输出 lastmod**（sitemap 注释明确允许无真实日期就不输出），绝不用 now |
| `audit:word-count` | 否（也不覆盖新页） | 阈值 150/250/300/800 不调；新页由 `audit:content-seo` 用同口径另审 |
| `validate:data` | **是** | editorial / guide / i18n JSON 必须过现有校验器（或在同一校验器加 schema 分支），不另起一套 |
| `audit:types` | **是** | 新 TS 模块全量类型检查 |
| `audit:handwritten` | 否 | 86 篇手写页不受影响 |
| `audit:content-seo`（新） | **是** | 见 6.2 |

### 6.2 薄页防线的四层

1. **统计层**：guide ≥800（对齐 alternatives 阈值），provider 编辑稿 ≥600（+ 数据字段正文 ≈150–250，合计 ≥750），翻译页 12 字段齐全。
2. **规则层**：provider 数据门槛实测筛掉 48 家（36 家 notes<40、12 家阻断 flag、15 家字段<4、6 家无 model，有重叠）。实测合格 41 家：permanent 17 / renewable 13 / trial 11，其中 `new=true` 仅 2 家。
3. **基线层**：`audit-baselines/content-seo.json` 初始空；任何新增低于门槛的页 = P0，退化 = P0；修好自动移出。
4. **去重层**：`sourceHash` 绑定英文源文；源文变更即翻译失效需重审；provider 编辑稿不得复制 JSON 原生字段凑字数（`word-count` 只数编辑稿独有正文）。

### 6.3 与每日同步共存（diff 驱动）

- `sync-free-ai-apis.mjs` 只写 `providers/models/ended/meta`，且 `!contentChanged` 时直接 return ⇒ 编辑层与 i18n 目录永不被覆盖 ⇒ 不会产生「同步改了文案」的噪声 commit。
- provider 页是**渲染期**从 JSON 组装，不落盘生成物；数据更新后页面内容自动跟随，无需提交生成文件。
- sitemap 顺序稳定 + `Map` 去重 ⇒ 同一份数据不会因键顺序变动产生 diff。

---

## 7. 风险与回滚

| 风险 | 等级 | 缓解 | 回滚 |
|---|---|---|---|
| 用户「全做」被理解成 89 家全建页，与质量底线冲突 | 高 | 双门槛机制写进设计文档与 PR；只 2–3 家试点，对外说明「机制已完成，扩页按解锁条件」 | 删 `provider/` 路由 + sitemap 对应条目 + editorial 目录，其余不受影响 |
| 编造关键词被当成真实需求 | 高 | 每个词带 `status`；`--check` 校验；页面文案禁「实测有需求」；§2 零曝光清单纳入 grep 断言 | 撤回相关 guide JSON + manifest 条目 |
| 破坏已上线技术 SEO | 高 | T3 验收点要求 `/api-finder` 的 metadata/JSON-LD diff 为空；T5 `constructMetadata` 不传 `languages` 时逐字节不变 | 逐 task 独立 commit ⇒ `git revert <commit>` 单步回退 |
| `audit:related` 190 漂移 | 中 | 不改 toolMeta；T3/T4 验收点强制跑门禁 | revert 对应 commit |
| `check:lastmod` 因新页 lastmod 失败 | 中 | 无真实台账日期就不输出 lastmod；或先登记 ledger 再 `sync:lastmod` | 移除新页的 `lastModified` 字段 |
| hreflang 两套码表错配造成重复内容 | 中 | `LOCALE_MAP` 单一事实源；翻译页 self-canonical；英文页回指 | 移除 `languages` 参数 + 翻译页路由 |
| Cloudflare 再挡源站取证 | 低 | `keyword-evidence.mjs` 支持 `--origin` 覆盖；失败时保留上次台账并标 stale，不用旧数冒充新数 | 保留 `data/seo/keyword-evidence.json` 上一版 |
| 外链渠道误触已被否决的手法 | 高 | runbook 只写三条一手免费渠道；明确「禁止目录提交/外联自动化/付费」清单 | 不需要代码回滚，停止操作即可 |

**通用回滚顺序**：按 T5 → T4 → T3 → T2 → T1 逆序 revert（依赖反向）。所有任务独立 commit，无跨 task 的中间态。

---

## 8. 验收清单

### 8.1 门禁（全部必须绿，逐条贴输出）

```
npm run audit:pages          # 无 P0
npm run audit:related        # 有效 slug = 190
npm run audit:sitemap        # 无死链 / 无 alternates 404 / /api-finder 原条目在
npm run audit:schema         # 所有新页 JSON-LD 有效且单 script
npm run check:lastmod        # 台账一致，无 now 伪造
npm run audit:word-count     # 新增薄页 0（阈值未调）
npm run validate:data        # editorial/guide/i18n 全过
npm run audit:types          # 类型通过
npm run audit:handwritten    # 86/86
npm run audit:content-seo    # 新门禁：guide≥800 / provider 双门槛 / 翻译 12 字段
```

### 8.2 内容事实

- [ ] `data/seo/keyword-evidence.json` 中 `claude code`/`no card`/`free api`/`api key`/`gemini api`/`anthropic` 全部 `impressions=0` 且 `status=hypothesis`
- [ ] 2 篇新指南正文各 ≥800 词，且 `evidence.status` 与 GSC 事实一致（A=`measured-nearby`，B=`hypothesis`）
- [ ] provider 数据层合格集合 = 41；实际出页 = 2–3；不合格 id 直访 404
- [ ] provider 页所有 provider 字段来自 JSON（源码 grep 无硬编码 `free_offer`/`rate_limit` 值）
- [ ] zh-CN 试点 12 字段齐全，`reviewedBy/reviewedAt/sourceHash` 非空且 sourceHash 与英文源匹配
- [ ] 页面正文/标题中，`hypothesis` 主题没有「实测有需求 / 很多人在搜 / 根据搜索数据」表述

### 8.3 不破坏基线

- [ ] `/api-finder` 的 title / description(133) / keywords / canonical / OG / Twitter / JSON-LD(4 类型单 script) / H1/H2/H3 结构 / 505 词正文 与改动前完全一致（diff 为空）
- [ ] sitemap 中 `/api-finder` 原条目（lastmod 2026-12-17）保留且唯一
- [ ] 顶部导航 7 项与 relatedTools 入链数量（≥2）不减少
- [ ] `sync:free-ai-apis --dry-run` 无 diff；`git status` 无同步产生的噪声文件

### 8.4 未决事项（Anything UNCLEAR）

1. **GSC country 维度不可得**：现有 analytics 路由不输出国家分布 ⇒ 多语言选择无法数据驱动。zh-CN 是「已有 locale 文件 + 最大中文市场」的【推断】，不是实测需求。[决策] 只做 1 页试点，扩页前若仍无 country 数据，保持试点规模。
2. **用户「全部做掉」与 N4 的张力**：本设计以「机制全做、页面按门槛」解释。若团队要求 89 家必须全部出页，需用户**显式书面**豁免薄页底线，并在 `content-seo.json` 基线登记 89 条债务——不建议。
3. **`keyword-evidence.mjs` 的 token 来源**：本轮用本地 `~/.workbuddy/memory/vercel-token-reference.md` 取证；CI 中应改读环境变量 `VERCEL_TOKEN`，**不得**把 token 写进仓库或日志。该细节需运维确认 CI secret 名。
4. **Bing Webmaster Tools / GSC 账号归属**：站点所有权在谁名下未知；runbook 只写步骤，不代操作、不假设有权限。
