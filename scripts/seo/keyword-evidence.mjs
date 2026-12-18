#!/usr/bin/env node
/**
 * keyword-evidence.mjs —— GSC 查询词证据链（T2）
 *
 * 事实纪律：
 *   · 只从 Vercel 源站的 `/api/analytics/top-queries?days=28` 读真实数据；
 *     www 域有 Cloudflare 挑战（HTTP 403），源站 200，这是实测结论。
 *   · token 只从 `VERCEL_TOKEN` 环境变量或本地 token 参考文件读取，
 *     仅用于**发现**最新生产部署域名；绝不写进台账、文档或 stdout。
 *   · 零曝光词写死为 impressions=0 / status=hypothesis，不从「未出现在 top N」
 *     反推需求；精确匹配校验后落库。
 *   · `google gemini vs chatgpt` 的唯一真实信号是 31 imp / pos 10 / 0 clk，
 *     由它派生的「Gemini vs ChatGPT 选型」主题只标 measured-nearby（邻近信号），
 *     不得写成「该主题实测有需求」。
 *
 * 用法：
 *   npm run seo:keyword-evidence                 # 拉数并重写台账 + 假设文档
 *   npm run seo:keyword-evidence:check            # 离线校验台账完整性与防篡改
 *   node scripts/seo/keyword-evidence.mjs --origin https://<deployment>.vercel.app
 */

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

const ROOT = process.cwd();
const OUTPUT_JSON = path.join(ROOT, "data/seo/keyword-evidence.json");
const OUTPUT_DOC = path.join(ROOT, "docs/seo/keyword-hypotheses.md");
const TOKEN_FILE = path.join(homedir(), ".workbuddy/memory/vercel-token-reference.md");
const VERCEL_TEAM = "team_cbq3ThBwJUGjQFHerAPnajbT";
const VERCEL_PROJECT = "prj_9tnccg19lV14aBjq73a4rRNTo8hP";
/** 已实测可用的生产源站；CI 可用 --origin 覆盖，失败时不复用旧数冒充新数。 */
const DEFAULT_ORIGIN = "https://craftisle-n48c6plzr-yysam123456-7242s-projects.vercel.app";
const ENDPOINT = "/api/analytics/top-queries?days=28&limit=1000";

const MEASURED_QUERY = "google gemini vs chatgpt";
const ZERO_QUERIES = [
  "claude code", "no card", "no credit card", "free api", "api key",
  "gemini api", "free gemini", "claude api", "anthropic",
];
/** 词边界过滤：避免 "clip studio paint" 里的 "ai" 被当成 AI-API 相关词。 */
const AI_API_RE =
  /\b(api|apis|gemini|chatgpt|claude|anthropic|mistral|copilot|llm|ai\/ml|generative ai|ai sites|prompt hub|chat gpt)\b/i;

const args = process.argv.slice(2);
const CHECK_ONLY = args.includes("--check");
const argIndex = args.indexOf("--origin");
const ORIGIN_OVERRIDE = argIndex >= 0 ? String(args[argIndex + 1] ?? "").replace(/\/$/, "") : "";

/** 只取 token 值，不回显、不写盘。找不到就返回空串（源站公开端点无需 token）。 */
function readVercelToken() {
  const fromEnv = process.env.VERCEL_TOKEN;
  if (fromEnv && fromEnv.trim()) return fromEnv.trim();
  try {
    if (!existsSync(TOKEN_FILE)) return "";
    const text = readFileSync(TOKEN_FILE, "utf8");
    const m = text.match(/vcp_[A-Za-z0-9]+/);
    return m ? m[0] : "";
  } catch {
    return "";
  }
}

/** 经 Vercel API 发现最新 READY 生产部署域名；失败时退回已知源站并说明原因。 */
async function discoverOrigin(token) {
  if (!token) return { origin: DEFAULT_ORIGIN, discovery: "token-unavailable:use-known-origin" };
  try {
    const url = `https://api.vercel.com/v6/deployments?teamId=${VERCEL_TEAM}&projectId=${VERCEL_PROJECT}&limit=1&target=production&state=READY`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) return { origin: DEFAULT_ORIGIN, discovery: `vercel-api-${res.status}:use-known-origin` };
    const json = await res.json();
    const urlValue = json?.deployments?.[0]?.url;
    if (typeof urlValue !== "string" || !urlValue) {
      return { origin: DEFAULT_ORIGIN, discovery: "no-ready-deployment:use-known-origin" };
    }
    return { origin: `https://${urlValue}`, discovery: "vercel-api-latest-production" };
  } catch (error) {
    const reason = error instanceof Error ? error.name : "unknown";
    return { origin: DEFAULT_ORIGIN, discovery: `${reason}:use-known-origin` };
  }
}

/** 拉真实 28d 聚合数据；空数据/非聚合/字段缺失一律失败（不拿旧数冒充新数）。 */
async function fetchPayload(origin) {
  const res = await fetch(`${origin}${ENDPOINT}`, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`源站返回 HTTP ${res.status}（Origin: ${origin}）`);
  const payload = await res.json();
  if (payload.aggregated !== true || payload.days !== 28) {
    throw new Error("源站未返回 28 天聚合口径（days=28 & aggregated=true）");
  }
  if (!Array.isArray(payload.queries) || !Array.isArray(payload.snapshots) || payload.snapshots.length < 1) {
    throw new Error("源站响应结构异常：queries/snapshots 缺失");
  }
  if (!(payload.total > 0)) throw new Error("源站返回 0 条查询：无数据不是无需求，拒绝写台账");
  return payload;
}

/** 构造可复现的台账主体；integrity 单独算，避免自指。 */
function buildBody(payload, origin, discovery, fetchedAt) {
  const snapshots = payload.snapshots.slice().sort();
  const rows = payload.queries
    .filter((row) => AI_API_RE.test(String(row.query ?? "")))
    .map((row) => ({
      query: String(row.query),
      impressions: Number(row.impressions ?? 0),
      clicks: Number(row.clicks ?? 0),
      position: Number(row.position ?? 0),
      weeks: Number(row.weeks ?? 0),
      type: String(row.type ?? "other"),
      snapshots,
      status: "measured",
    }))
    .sort((a, b) => b.impressions - a.impressions || a.query.localeCompare(b.query));

  // 零曝光词：精确匹配源站数据，只承认真的 0；非零则报错而不是悄悄改写。
  const lowerMap = new Map(payload.queries.map((r) => [String(r.query).toLowerCase(), r]));
  const zeroChecks = ZERO_QUERIES.map((query) => {
    const found = lowerMap.get(query);
    const actual = found ? Number(found.impressions ?? 0) : 0;
    if (actual !== 0) throw new Error(`零曝光词「${query}」实测 ${actual} imp，需人工复核假设清单`);
    return { query, impressions: 0, clicks: 0, position: 0, snapshots, status: "hypothesis", exactMatchInTopRows: !!found };
  });

  const measured = rows.find((r) => r.query === MEASURED_QUERY);
  if (!measured || measured.impressions !== 31 || measured.clicks !== 0 || measured.position !== 10) {
    throw new Error(
      `邻近信号与已知实测不符：期望 ${MEASURED_QUERY} 31imp/0clk/pos10，` +
      `实为 ${measured ? `${measured.impressions}imp/${measured.clicks}clk/pos${measured.position}` : "缺失"}`
    );
  }

  return {
    meta: {
      source: "gsc-top-queries",
      origin,
      discovery,
      endpoint: ENDPOINT,
      fetchedAt,
      windowDays: payload.windowDays ?? 28,
      snapshots,
      totalQueries: Number(payload.total ?? 0),
      aiRelatedRows: rows.length,
      note: "实测 = 源站返回的行；假设 = 无曝光支撑的主题词。本台账不证明任何假设词有搜索需求。",
    },
    queries: rows,
    zeroImpressionChecks: zeroChecks,
    topics: [
      {
        topic: "Gemini vs ChatGPT for free API model selection",
        status: "measured-nearby",
        basisQuery: MEASURED_QUERY,
        impressions: measured.impressions,
        clicks: measured.clicks,
        position: measured.position,
        note: "邻近查询有真实曝光，但本页标题/主题本身无直接曝光数据；按假设试点，不宣称该主题有已验证搜索需求。",
        targetPage: "/blog/tools/gemini-vs-chatgpt-free-api",
        unlock: "≥2 连续快照 ∧ 累计 ≥20 imp ∧ 位次 <20（含主题词本身的精确曝光）",
      },
      {
        topic: "OpenAI-compatible vs Anthropic-compatible provider selection",
        status: "hypothesis",
        basisQuery: null,
        impressions: 0,
        clicks: 0,
        position: 0,
        note: "来自 PRD P1 的选题，GSC 零曝光；不得声称该词有已验证搜索需求。",
        targetPage: "/blog/tools/openai-vs-anthropic-compatible-apis",
        unlock: "≥2 连续快照 ∧ 累计 ≥20 imp ∧ 位次 <20（当前 0 imp，保持试点）",
      },
    ],
    unlockRule: { minSnapshots: 2, minImpressions: 20, maxPosition: 20 },
  };
}

/** 规范序列化 -> sha256； integrity 不参与自身哈希。 */
function digest(body) {
  return createHash("sha256").update(JSON.stringify(body), "utf8").digest("hex");
}

/** 离线校验：完整性 + 事实纪律断言；检测任何手改台账的行为。 */
function checkLedger() {
  if (!existsSync(OUTPUT_JSON)) {
    console.error("[keyword-evidence:check] 台账不存在，请先跑 npm run seo:keyword-evidence");
    process.exit(1);
  }
  let ledger;
  try {
    ledger = JSON.parse(readFileSync(OUTPUT_JSON, "utf8"));
  } catch (error) {
    console.error(`[check] 台账 JSON 损坏：${error instanceof Error ? error.message : error}`);
    process.exit(1);
  }
  const body = { ...ledger };
  delete body.integrity;
  const actual = digest(body);
  const problems = [];
  if (ledger.integrity?.algorithm !== "sha256(canonical-json)") problems.push("integrity.algorithm 缺失或被改");
  if (ledger.integrity?.sha256 !== actual) problems.push(`integrity 不匹配（期望 ${ledger.integrity?.sha256 ?? "无"}，实算 ${actual}）`);

  for (const query of ZERO_QUERIES) {
    const hit = [...(ledger.queries ?? []), ...(ledger.zeroImpressionChecks ?? [])].find((r) => r.query === query);
    if (!hit) problems.push(`零曝光词「${query}」未登记`);
    else if (Number(hit.impressions ?? 0) !== 0 || hit.status !== "hypothesis") {
      problems.push(`零曝光词「${query}」被改成 ${hit.impressions} imp / ${hit.status}`);
    }
  }
  const measured = (ledger.queries ?? []).find((r) => r.query === MEASURED_QUERY);
  if (!measured || measured.status !== "measured" || Number(measured.impressions) !== 31) {
    problems.push("邻近实测词 google gemini vs chatgpt 的 31imp/measured 断言被改");
  }
  if ((ledger.topics ?? []).find((t) => t.topic.startsWith("OpenAI-compatible"))?.status !== "hypothesis") {
    problems.push("OpenAI-compatible 主题必须标 hypothesis");
  }
  if (problems.length) {
    console.error(`[keyword-evidence:check] ❌ ${problems.length} 项不一致（台账可能被手改）：`);
    problems.forEach((p, i) => console.error(`  ${i + 1}. ${p}`));
    process.exit(1);
  }
  console.log(`[keyword-evidence] ✅ 校验通过：integrity ${actual.slice(0, 12)}…；零曝光词 ${ZERO_QUERIES.length} 条均为 hypothesis/0 imp；邻近信号 31imp/pos10 未变`);
  process.exit(0);
}

function renderDoc(ledger) {
  const { meta, queries, zeroImpressionChecks, topics } = ledger;
  const lines = [
    "# 关键词台账：实测 vs 假设",
    "",
    "> 由 `npm run seo:keyword-evidence` 生成；禁止手工改写数字（改了 `--check` 会 P0）。",
    "> 本表只登记**词 → 目标页 → 解锁条件**，不宣称任何假设词有搜索需求。",
    "",
    `## 证据口径`,
    "",
    `- 来源：Vercel 源站 \`${meta.endpoint}\`（源站 \`${meta.origin}\`；www 域有 Cloudflare 403）。`,
    `- 发现方式：${meta.discovery}；抓取时间：${meta.fetchedAt}。`,
    `- 窗口：${meta.windowDays} 天，快照 ${meta.snapshots.join(" / ")}；总查询 ${meta.totalQueries} 条，AI/API 相关 ${meta.aiRelatedRows} 行。`,
    `- 台账完整性：\`${ledger.integrity.sha256}\`（sha256 of canonical JSON，不含 integrity 自身）。`,
    "",
    "## 【实测】AI/API 相关查询词",
    "",
    "| 查询词 | 曝光 | 点击 | 位次 | 周数 | 类型 | 状态 |",
    "|---|---:|---:|---:|---:|---|---|",
    ...queries.map((q) =>
      `| \`${q.query}\` | ${q.impressions} | ${q.clicks} | ${q.position} | ${q.weeks} | ${q.type} | ${q.status} |`
    ),
    "",
    "## 【实测零曝光】禁止写成「有需求」的词",
    "",
    "| 查询词 | 曝光 | 是否出现在 top 行 | 状态 |",
    "|---|---:|---|---|",
    ...zeroImpressionChecks.map((q) =>
      `| \`${q.query}\` | ${q.impressions} | ${q.exactMatchInTopRows ? "是（0 imp）" : "否"} | ${q.status} |`
    ),
    "",
    "## 词 → 页面主题 → 解锁条件",
    "",
    "| 主题 | 状态 | 依据 | 目标页 | 解锁条件 |",
    "|---|---|---|---|---|",
    ...topics.map((t) =>
      `| ${t.topic} | ${t.status} | ${t.basisQuery ? `邻近实测词 \`${t.basisQuery}\`（31 imp / pos 10 / 0 clk）` : "无 GSC 数据支撑"} | ${t.targetPage} | ${t.unlock} |`
    ),
    "",
    "## 升级闸门",
    "",
    `某主题在 ≥${ledger.unlockRule.minSnapshots} 个连续周快照、累计 ≥${ledger.unlockRule.minImpressions} imp 且位次 <${ledger.unlockRule.maxPosition} 时，才能从 hypothesis / measured-nearby 升级为「实测」并扩页。`,
    "未达标前：保持试点页规模；页面文案禁止宣称任何假设词有已验证搜索需求。",
    "",
  ];
  return lines.join("\n");
}

if (CHECK_ONLY) checkLedger();

const token = readVercelToken();
const discovered = ORIGIN_OVERRIDE
  ? { origin: ORIGIN_OVERRIDE, discovery: "cli-override" }
  : await discoverOrigin(token);
const payload = await fetchPayload(discovered.origin);
const fetchedAt = new Date().toISOString();
const body = buildBody(payload, discovered.origin, discovered.discovery, fetchedAt);
const ledger = { ...body, integrity: { algorithm: "sha256(canonical-json)", sha256: digest(body) } };

for (const output of [OUTPUT_JSON, OUTPUT_DOC]) {
  mkdirSync(path.dirname(output), { recursive: true });
}
writeFileSync(OUTPUT_JSON, `${JSON.stringify(ledger, null, 2)}\n`, "utf8");
writeFileSync(OUTPUT_DOC, renderDoc(ledger), "utf8");
console.log(
  `[keyword-evidence] ✅ ${metaSummary(ledger)}；integrity ${ledger.integrity.sha256.slice(0, 12)}…（token 未写入任何产物）`
);

function metaSummary(ledger) {
  return `${ledger.meta.totalQueries} queries / ${ledger.meta.aiRelatedRows} AI-API rows / ${ledger.meta.snapshots.length} snapshots`;
}
