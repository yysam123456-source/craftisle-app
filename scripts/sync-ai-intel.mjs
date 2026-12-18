#!/usr/bin/env node
/**
 * sync-ai-intel.mjs — 为 /api-finder 生成 "Recent changes" 情报（English only）
 *
 * 只抓面向国外用户的英文源（不接任何中文 UGC/新闻源）：
 *   1. OpenRouter  GET /api/v1/models              → 新出现的 ":free" 模型（new_free_model）
 *   2. free-llm-intel 英文 feed（34 家厂商官方博客）→ 只留能对上我们 89 provider 的厂商（vendor_news）
 *   3. 我们自己的 providers.json diff              → new_provider / quota_change
 *
 * 输出:
 *   public/data/free-ai-apis/intel.json        — { generatedAt, items[] }（构建期静态 import）
 *   public/data/free-ai-apis/intel-state.json  — 上一轮 provider 字段快照 + OpenRouter :free id（diff 用）
 *
 * 用法:
 *   node scripts/sync-ai-intel.mjs            # fetch → merge → write
 *   node scripts/sync-ai-intel.mjs --dry-run  # fetch + print, never writes
 *   node scripts/sync-ai-intel.mjs --check    # offline: validate local intel.json shape
 *
 * 失败契约：任一源失败/校验失败 → 非零退出，不写任何文件（旧 intel.json 原样保留）。
 * 无变化不写盘（与 sync-free-ai-apis 同一纪律）。
 */
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { writeJsonAtomic } from "./lib/data-io.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "public", "data", "free-ai-apis");
const PATHS = {
  providers: join(DATA_DIR, "providers.json"),
  intel: join(DATA_DIR, "intel.json"),
  state: join(DATA_DIR, "intel-state.json"),
};

const OPENROUTER_URL = "https://openrouter.ai/api/v1/models";
const VENDOR_FEED_URL = "https://free-llm-intel.aishort.top/feeds/llm-news-all.en.xml";
const TIMEOUT_MS = 25000;
const MAX_ITEMS = 100;
const MAX_AGE_DAYS = 60;

/** 追踪的 provider 字段（只在这些字段变化时产 quota_change）。 */
const TRACKED_FIELDS = [
  ["tier", "tier"],
  ["quota", "quota"],
  ["rate_limit", "rate limit"],
  ["free_offer", "free offer"],
];

/** free-llm-intel feed 的 <category> 厂商名 → 我们 providers.json 的 id（只放能对上的）。 */
const VENDOR_TO_PROVIDER = {
  "groq": "groq",
  "cohere": "cohere",
  "openrouter": "openrouter",
  "jina ai": "jina-ai",
  "cerebras": "cerebras",
  "siliconflow": "siliconflow",
  "fireworks ai": "fireworks-ai",
  "cloudflare workers ai": "cloudflare-workers-ai",
  "google gemini": "google-ai-studio",
  "qwen": "qwen",
  "zhipu glm": "zhipu-bigmodel",
  "inception labs": "inception-labs",
};

function today() {
  return new Date().toISOString().slice(0, 10);
}

function dateMinusDays(days) {
  return new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
}

/** 稳定短 id：对完整 URL 做 sha1（前 12 位 hex），避免不同文章撞 id。 */
function shortHash(value) {
  return createHash("sha1").update(String(value)).digest("hex").slice(0, 12);
}

function readJsonOrNull(path) {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf-8"));
  } catch {
    return null;
  }
}

async function fetchText(url) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { "User-Agent": "craftisle-app sync-ai-intel" },
  });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.text();
}

/** 解码 RSS/XML 文本里的实体（含数字实体 &#8211;）。 */
function decodeEntities(s) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function stripTags(s) {
  return decodeEntities(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function extractTag(block, tag) {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return m ? m[1] : null;
}

/** 极简 RSS 解析：只要 title / link / pubDate / category。 */
function parseRssItems(xml) {
  const out = [];
  for (const m of xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)) {
    const block = m[0];
    const title = stripTags(extractTag(block, "title") ?? "");
    const link = stripTags(extractTag(block, "link") ?? "");
    const pubRaw = stripTags(extractTag(block, "pubDate") ?? "");
    const category = stripTags(extractTag(block, "category") ?? "");
    if (!title || !link) continue;
    const d = new Date(pubRaw);
    const publishedAt = Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
    out.push({ title, link, publishedAt, category });
  }
  return out;
}

/** 把 feed 标题里的 "[Vendor] " 前缀去掉（UI 会单独显示 provider 名）。 */
function stripVendorPrefix(title, vendor) {
  if (!vendor) return title;
  const re = new RegExp(`^\\[${vendor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\]\\s*`, "i");
  return title.replace(re, "");
}

function titleCase(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/**
 * 计算 provider 字段 diff（上一轮到这一轮的 tier/quota/rate_limit/free_offer）。
 * 返回 [{ provider, changed: ["quota","rate limit"] }]
 */
function diffProviders(prevSnap, providers) {
  const events = [];
  if (!prevSnap) return events; // 首次运行只记基线，不产事件
  const prevMap = new Map(Object.entries(prevSnap));
  const seen = new Set();
  for (const p of providers) {
    const id = String(p.id ?? "");
    if (!id) continue;
    seen.add(id);
    const prev = prevMap.get(id);
    if (!prev) {
      events.push({ kind: "new_provider", provider: p });
      continue;
    }
    const changed = [];
    for (const [field, label] of TRACKED_FIELDS) {
      if (String(p[field] ?? "") !== String(prev[field] ?? "")) changed.push(label);
    }
    if (changed.length) events.push({ kind: "quota_change", provider: p, changed });
  }
  return events;
}

/** 上一轮 provider 字段快照。 */
function snapshotProviders(providers) {
  const snap = {};
  for (const p of providers) {
    const id = String(p.id ?? "");
    if (!id) continue;
    snap[id] = {
      tier: p.tier ?? "",
      quota: p.quota ?? "",
      rate_limit: p.rate_limit ?? "",
      free_offer: p.free_offer ?? "",
    };
  }
  return snap;
}

/** OpenRouter models → 仅 ":free" 结尾的 id（按 id 排序，保证确定性）。 */
function openrouterFreeIds(modelsJson) {
  const list = Array.isArray(modelsJson?.data) ? modelsJson.data : [];
  return list
    .map((m) => String(m?.id ?? ""))
    .filter((id) => id.endsWith(":free"))
    .sort();
}

function newFreeModelItems(prevIds, curIds, modelsJson) {
  if (!prevIds) return []; // 首次运行只记基线
  const prev = new Set(prevIds);
  const byId = new Map((modelsJson?.data ?? []).map((m) => [String(m?.id ?? ""), m]));
  const items = [];
  for (const id of curIds) {
    if (prev.has(id)) continue;
    const m = byId.get(id);
    const label = String(m?.name ?? id.replace(/:free$/, ""));
    items.push({
      id: `new_free_model:${id}`,
      type: "new_free_model",
      providerId: "openrouter",
      providerName: "OpenRouter",
      title: `New free model: ${label}`,
      url: `https://openrouter.ai/${id}`,
      publishedAt: today(),
      observedAt: today(),
    });
  }
  return items;
}

function vendorNewsItems(feedXml, providerById) {
  const items = [];
  const seen = new Set();
  for (const it of parseRssItems(feedXml)) {
    const key = it.category.trim().toLowerCase();
    const providerId = VENDOR_TO_PROVIDER[key];
    if (!providerId) continue;
    const provider = providerById.get(providerId);
    const url = it.link;
    if (!url || seen.has(url)) continue;
    seen.add(url);
    items.push({
      id: `vendor_news:${providerId}:${shortHash(url)}`,
      type: "vendor_news",
      providerId,
      providerName: provider?.name ?? titleCase(it.category),
      title: stripVendorPrefix(it.title, it.category),
      url,
      publishedAt: it.publishedAt ?? today(),
      observedAt: today(),
    });
  }
  return items;
}

/** 合并：已有 items + 新 events → 去重 → 剪 60 天（新旧都剪）→ 截前 100 → 排序。 */
function mergeItems(existingItems, freshItems) {
  const cutoff = dateMinusDays(MAX_AGE_DAYS);
  const freshEnough = (it) => {
    const dt = it.publishedAt || it.observedAt || "";
    return !dt || dt >= cutoff;
  };
  const map = new Map();
  for (const it of existingItems ?? []) {
    if (!it || !it.id || !freshEnough(it)) continue;
    map.set(it.id, it);
  }
  for (const it of freshItems) {
    if (!it || !it.id || !freshEnough(it)) continue;
    map.set(it.id, it);
  }
  return [...map.values()]
    .sort((a, b) => {
      const da = a.publishedAt || a.observedAt || "";
      const db = b.publishedAt || b.observedAt || "";
      if (db !== da) return db.localeCompare(da);
      return String(a.id).localeCompare(String(b.id));
    })
    .slice(0, MAX_ITEMS);
}

function validateIntelShape(data) {
  const errors = [];
  if (!data || typeof data !== "object") return ["intel.json is not an object"];
  if (!Array.isArray(data.items)) return ["intel.json: items is not an array"];
  const types = new Set(["new_free_model", "quota_change", "new_provider", "vendor_news"]);
  data.items.forEach((it, i) => {
    const at = `items[${i}]`;
    if (!it || typeof it !== "object") { errors.push(`${at}: not an object`); return; }
    for (const k of ["id", "type", "title", "url", "observedAt"]) {
      if (!it[k] || typeof it[k] !== "string") errors.push(`${at}: missing ${k}`);
    }
    if (it.type && !types.has(it.type)) errors.push(`${at}: unknown type ${it.type}`);
  });
  return errors;
}

function runCheck() {
  if (!existsSync(PATHS.intel)) {
    console.log("[ai-intel] --check: 无 intel.json（还没跑过 sync）");
    process.exit(0);
  }
  const intel = readJsonOrNull(PATHS.intel);
  const errors = validateIntelShape(intel);
  if (errors.length) {
    console.error(`[ai-intel] --check FAILED (${errors.length}):`);
    errors.slice(0, 10).forEach((e) => console.error("  - " + e));
    process.exit(1);
  }
  const counts = {};
  for (const it of intel.items) counts[it.type] = (counts[it.type] ?? 0) + 1;
  console.log(
    `[ai-intel] --check OK: ${intel.items.length} items ${JSON.stringify(counts)} (generatedAt ${intel.generatedAt})`,
  );
  process.exit(0);
}

async function main() {
  const args = new Set(process.argv.slice(2));
  if (args.has("--check")) return runCheck();
  const dryRun = args.has("--dry-run");

  console.log("[ai-intel] reading providers snapshot ...");
  const providers = readJsonOrNull(PATHS.providers);
  if (!Array.isArray(providers) || providers.length === 0) {
    throw new Error("providers.json missing or empty — run sync-free-ai-apis first");
  }
  const providerById = new Map(providers.map((p) => [String(p.id ?? ""), p]));

  const prevIntel = readJsonOrNull(PATHS.intel);
  const prevState = readJsonOrNull(PATHS.state);

  const [openrouterText, feedXml] = await Promise.all([
    fetchText(OPENROUTER_URL),
    fetchText(VENDOR_FEED_URL),
  ]);
  const openrouterJson = JSON.parse(openrouterText);
  const freeIds = openrouterFreeIds(openrouterJson);
  if (freeIds.length === 0) throw new Error("OpenRouter returned 0 free models — abort (schema/API changed?)");
  if (!/<rss[\s>]/i.test(feedXml)) throw new Error("free-llm-intel feed is not RSS — abort");

  // 1) provider diff (new provider / quota change)
  const fresh = [];
  const diffEvents = diffProviders(prevState?.providers ?? null, providers);
  for (const ev of diffEvents) {
    const p = ev.provider;
    if (ev.kind === "new_provider") {
      fresh.push({
        id: `new_provider:${p.id}`,
        type: "new_provider",
        providerId: p.id,
        providerName: p.name,
        title: `New provider: ${p.name}`,
        url: p.website || p.key_url || "https://craftisle.com/api-finder",
        publishedAt: today(),
        observedAt: today(),
      });
    } else if (ev.kind === "quota_change") {
      fresh.push({
        id: `quota_change:${p.id}:${ev.changed.join("|")}:${today()}`,
        type: "quota_change",
        providerId: p.id,
        providerName: p.name,
        title: `${p.name} — free-tier ${ev.changed.join(", ")} updated`,
        url: p.website || p.key_url || "https://craftisle.com/api-finder",
        publishedAt: today(),
        observedAt: today(),
      });
    }
  }

  // 2) new free models on OpenRouter
  fresh.push(...newFreeModelItems(prevState?.openrouterFreeModels ?? null, freeIds, openrouterJson));

  // 3) vendor news from free-llm-intel (English feed, mapped vendors only)
  fresh.push(...vendorNewsItems(feedXml, providerById));

  const items = mergeItems(prevIntel?.items ?? [], fresh);

  const nextState = {
    generatedAt: today(),
    providers: snapshotProviders(providers),
    openrouterFreeModels: freeIds,
  };
  const nextIntel = { generatedAt: today(), items };

  const intelChanged = JSON.stringify(prevIntel?.items ?? []) !== JSON.stringify(items) || !existsSync(PATHS.intel);
  const stateChanged = JSON.stringify(prevState ?? null) !== JSON.stringify(nextState) || !existsSync(PATHS.state);
  const changed = intelChanged || stateChanged;

  console.log(
    `[ai-intel] events this run: ${fresh.length} (new_free_model ${fresh.filter((i) => i.type === "new_free_model").length}, ` +
    `vendor_news ${fresh.filter((i) => i.type === "vendor_news").length}, ` +
    `quota_change ${fresh.filter((i) => i.type === "quota_change").length}, ` +
    `new_provider ${fresh.filter((i) => i.type === "new_provider").length})`,
  );
  console.log(`[ai-intel] items total: ${items.length} (intelChanged=${intelChanged}, stateChanged=${stateChanged})`);

  if (dryRun) {
    console.log("[ai-intel] dry-run: no files written");
    return;
  }
  if (!changed) {
    console.log("[ai-intel] no changes — skip write");
    return;
  }

  if (stateChanged) writeJsonAtomic(PATHS.state, nextState);
  if (intelChanged) writeJsonAtomic(PATHS.intel, nextIntel);
  console.log(
    `[ai-intel] wrote ${[stateChanged ? "intel-state.json" : null, intelChanged ? "intel.json" : null].filter(Boolean).join(" + ")}`,
  );
}

main().catch((err) => {
  console.error(`[ai-intel] ERROR: ${err?.message ?? String(err)}`);
  process.exit(1);
});
