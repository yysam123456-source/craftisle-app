#!/usr/bin/env node
/**
 * sync-giveaways.mjs — 为 /directory 首页 "Free Software Giveaways" block 生成数据（English only）
 *
 * 只抓 3 个英文限免软件 RSS（与 docs/DESIGN-freebie-radar-source-mapping-2026-12-18.md 的 P1 一致）：
 *   - Giveaway of the Day  https://www.giveawayoftheday.com/feed/   每日一款，仅当天有效
 *   - TickCoupon           https://giveaway.tickcoupon.com/feed/    限时注册码；逐条打开文章页抓 "Ends/Deadline/activated by" 到期日，
 *                                                                     抓不到时退回 14 天内（RSS 本身不带到期日）
 *   - SharewareOnSale      https://sharewareonsale.com/feed         仅取 "(100% discount)" 条目，保留 2 天内
 *
 * 输出:
 *   public/data/radar/giveaways.json — { generatedAt, items[] }
 *     item = { id, title, url, source, sourceName, publishedAt, expiresAt }
 *     expiresAt: YYYY-MM-DD（最后有效日）或 null（源没给出到期日）
 *
 * 用法:
 *   node scripts/sync-giveaways.mjs            # fetch → filter → diff → write
 *   node scripts/sync-giveaways.mjs --dry-run  # fetch + print, never writes
 *   node scripts/sync-giveaways.mjs --check    # offline: validate local giveaways.json shape
 *
 * 失败契约：任一源失败 / 非 RSS / 0 原始条目 / 校验失败 → 非零退出，不写任何文件（旧文件保留）。
 * 无变化不写盘（与 sync-free-ai-apis / sync-ai-intel 同一纪律）。
 */
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { writeJsonAtomic } from "./lib/data-io.mjs";
import { parseRssItems } from "./lib/rss.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "public", "data", "radar");
const OUT_PATH = join(DATA_DIR, "giveaways.json");
const TIMEOUT_MS = 25000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * 每个源的过滤规则：
 *   maxAgeDays — 距今天（UTC）最多几天仍算有效（源不提供到期时间时的保守窗口）
 *   keep(title) — 是否属于"真正免费"的 giveaway（SharewareOnSale 混有折扣商品）
 *   cleanTitle — 去掉源站标题里的固定前后缀，只留软件名
 *   deriveExpiry(publishedAt) — 可确定时给出"最后有效日"，否则 null
 */
const SOURCES = [
  {
    id: "giveawayoftheday",
    name: "Giveaway of the Day",
    url: "https://www.giveawayoftheday.com/feed/",
    maxAgeDays: 0,
    keep: () => true,
    cleanTitle: (t) => t,
    deriveExpiry: (publishedAt) => publishedAt,
  },
  {
    id: "tickcoupon",
    name: "TickCoupon",
    url: "https://giveaway.tickcoupon.com/feed/",
    maxAgeDays: 14,
    keep: (t) => /\bgiveaway\b/i.test(t),
    cleanTitle: (t) => t.replace(/^giveaway:\s*/i, "").trim(),
    deriveExpiry: () => null,
    enrichExpiry: extractTickcouponExpiry,
  },
  {
    id: "sharewareonsale",
    name: "SharewareOnSale",
    url: "https://sharewareonsale.com/feed",
    maxAgeDays: 2,
    keep: (t) => /\(100%\s*discount\)/i.test(t),
    cleanTitle: (t) => t.replace(/\s*\(100%\s*discount\)\s*$/i, "").trim(),
    deriveExpiry: () => null,
  },
];

const SOURCE_ORDER = new Map(SOURCES.map((s, i) => [s.id, i]));
const SOURCE_IDS = new Set(SOURCES.map((s) => s.id));

const MONTH_INDEX = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

function today() {
  return new Date().toISOString().slice(0, 10);
}

function shortHash(value) {
  return createHash("sha1").update(String(value)).digest("hex").slice(0, 12);
}

/** 用于跨源去重：同款软件被两个源同时推时只保留排序靠前的一条。 */
function normalizeTitle(title) {
  return String(title).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function ageDays(publishedAt, now) {
  const a = Date.parse(`${publishedAt}T00:00:00Z`);
  const b = Date.parse(`${now}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return Infinity;
  return Math.round((b - a) / 86400000);
}

function isoDate(year, month, day) {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

/**
 * 从 TickCoupon 文章页正文里抓明确写出的到期日（RSS 不带）：
 *   "Ends 25 Dec 2026, 15:00 (UTC)" / "Deadline: January 14, 2027" /
 *   "must be activated by January 4, 2027" / "promotion ends on January 14, 2027"
 * 返回最后一个有效日 YYYY-MM-DD；没有就返回 null（不编造）。
 */
function extractTickcouponExpiry(html, publishedAt) {
  const txt = String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ");

  const patterns = [
    /\bEnds\s+(\d{1,2})\s+([A-Za-z]{3,9})\.?\s+(\d{4})/g,
    /\bDeadline:\s*([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})/g,
    /\bactivated by\s+([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})/g,
    /\bends? on\s+([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})/g,
  ];
  const dates = [];
  for (const re of patterns) {
    for (const m of txt.matchAll(re)) {
      let iso = null;
      if (/^\d/.test(m[1])) {
        iso = isoDate(m[3], MONTH_INDEX[m[2].slice(0, 3).toLowerCase()], m[1]);
      } else {
        iso = isoDate(m[3], MONTH_INDEX[m[1].slice(0, 3).toLowerCase()], m[2]);
      }
      if (iso && (!publishedAt || iso >= publishedAt)) dates.push(iso);
    }
  }
  dates.sort();
  return dates[0] ?? null;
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
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; craftisle-sync/1.0; +https://craftisle.com)",
      Accept: "application/rss+xml, application/xml, text/xml, */*",
    },
  });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.text();
}

/** 解析单个源的 RSS，返回符合有效期的 giveaway 条目（未去重）。 */
async function itemsFromFeed(source, xml, now) {
  if (!/<rss[\s>]/i.test(xml)) throw new Error(`${source.id}: response is not RSS — abort`);
  const raw = parseRssItems(xml);
  if (raw.length === 0) throw new Error(`${source.id}: feed has 0 items — schema/API changed?`);

  const candidates = [];
  for (const entry of raw) {
    if (!source.keep(entry.title)) continue;
    const publishedAt = entry.publishedAt ?? now;
    const title = source.cleanTitle(entry.title);
    if (!title) continue;
    candidates.push({
      id: `${source.id}:${shortHash(entry.link)}`,
      title,
      url: entry.link,
      source: source.id,
      sourceName: source.name,
      publishedAt,
      expiresAt: source.deriveExpiry(publishedAt) ?? null,
    });
  }

  // 可选：从文章页补到期日（best-effort；页面抓不到不视为源失败，交给 maxAgeDays 兜底）
  if (source.enrichExpiry) {
    await Promise.all(
      candidates.map(async (item) => {
        try {
          const html = await fetchText(item.url);
          const expiry = source.enrichExpiry(html, item.publishedAt);
          if (expiry) item.expiresAt = expiry;
        } catch {
          // 忽略单页失败：expiresAt 保持 null → 走 maxAgeDays
        }
      }),
    );
  }

  // 过期剔除：有明确到期日 → 按 expiresAt；没有 → 按源保守窗口 maxAgeDays
  return candidates.filter((item) => {
    if (item.expiresAt) return item.expiresAt >= now;
    return ageDays(item.publishedAt, now) <= source.maxAgeDays;
  });
}

/** 合并多源 → 去重（URL / 标题）→ 按日期倒序、源顺序、标题排序。 */
function mergeAndSort(perSource) {
  const candidates = perSource.flat().sort((a, b) => {
    if (a.publishedAt !== b.publishedAt) return b.publishedAt.localeCompare(a.publishedAt);
    const so = (SOURCE_ORDER.get(a.source) ?? 99) - (SOURCE_ORDER.get(b.source) ?? 99);
    if (so !== 0) return so;
    return a.title.localeCompare(b.title);
  });

  const seenUrls = new Set();
  const seenTitles = new Set();
  const out = [];
  for (const item of candidates) {
    const urlKey = item.url.replace(/[?#].*$/, "").replace(/\/+$/, "").toLowerCase();
    const titleKey = normalizeTitle(item.title);
    if (seenUrls.has(urlKey) || (titleKey && seenTitles.has(titleKey))) continue;
    seenUrls.add(urlKey);
    if (titleKey) seenTitles.add(titleKey);
    out.push(item);
  }
  return out;
}

function validateGiveawaysShape(data) {
  const errors = [];
  if (!data || typeof data !== "object") return ["giveaways.json is not an object"];
  if (!DATE_RE.test(String(data.generatedAt ?? ""))) errors.push("generatedAt is not YYYY-MM-DD");
  if (!Array.isArray(data.items)) return [...errors, "items is not an array"];
  const ids = new Set();
  data.items.forEach((it, i) => {
    const at = `items[${i}]`;
    if (!it || typeof it !== "object") {
      errors.push(`${at}: not an object`);
      return;
    }
    for (const k of ["id", "title", "url", "source", "sourceName", "publishedAt"]) {
      if (!it[k] || typeof it[k] !== "string") errors.push(`${at}: missing ${k}`);
    }
    if (it.source && !SOURCE_IDS.has(it.source)) errors.push(`${at}: unknown source ${it.source}`);
    if (it.url && !/^https?:\/\//.test(it.url)) errors.push(`${at}: url must be absolute http(s)`);
    if (it.publishedAt && !DATE_RE.test(it.publishedAt)) errors.push(`${at}: bad publishedAt`);
    if (it.expiresAt !== null && it.expiresAt !== undefined && !DATE_RE.test(String(it.expiresAt))) {
      errors.push(`${at}: bad expiresAt`);
    }
    if (it.id) {
      if (ids.has(it.id)) errors.push(`${at}: duplicate id ${it.id}`);
      ids.add(it.id);
    }
  });
  return errors;
}

function runCheck() {
  if (!existsSync(OUT_PATH)) {
    console.error("[giveaways] --check FAILED: public/data/radar/giveaways.json missing — run sync first");
    process.exit(1);
  }
  const data = readJsonOrNull(OUT_PATH);
  if (!data) {
    console.error("[giveaways] --check FAILED: giveaways.json is not valid JSON");
    process.exit(1);
  }
  const errors = validateGiveawaysShape(data);
  if (errors.length) {
    console.error(`[giveaways] --check FAILED (${errors.length}):`);
    errors.slice(0, 10).forEach((e) => console.error("  - " + e));
    process.exit(1);
  }
  const counts = {};
  for (const it of data.items) counts[it.source] = (counts[it.source] ?? 0) + 1;
  console.log(
    `[giveaways] --check OK: ${data.items.length} items ${JSON.stringify(counts)} (generatedAt ${data.generatedAt})`,
  );
  process.exit(0);
}

async function main() {
  const args = new Set(process.argv.slice(2));
  if (args.has("--check")) return runCheck();
  const dryRun = args.has("--dry-run");
  const now = today();

  const settled = await Promise.allSettled(SOURCES.map((s) => fetchText(s.url)));
  const failures = [];
  const feeds = [];
  settled.forEach((result, i) => {
    if (result.status === "rejected") failures.push(`${SOURCES[i].id}: ${result.reason?.message ?? result.reason}`);
    else feeds.push({ source: SOURCES[i], xml: result.value });
  });
  if (failures.length) throw new Error(`source fetch failed → ${failures.join(" | ")}`);

  let perSource;
  try {
    perSource = await Promise.all(feeds.map(({ source, xml }) => itemsFromFeed(source, xml, now)));
  } catch (error) {
    throw new Error(`feed parse failed → ${error?.message ?? error}`);
  }

  const items = mergeAndSort(perSource);
  const counts = {};
  for (const it of items) counts[it.source] = (counts[it.source] ?? 0) + 1;

  const prev = readJsonOrNull(OUT_PATH);
  const changed = JSON.stringify(prev?.items ?? null) !== JSON.stringify(items) || !existsSync(OUT_PATH);
  console.log(
    `[giveaways] eligible per source: ${SOURCES.map((s) => `${s.id} ${counts[s.id] ?? 0}`).join(", ")} → ${items.length} total`,
  );
  console.log(`[giveaways] items: ${items.length} (changed=${changed})`);

  if (dryRun) {
    for (const it of items) {
      console.log(`  ${it.publishedAt} ${it.source.padEnd(16)} ${it.publishedAt}/${it.expiresAt ?? "-"} ${it.title}`);
    }
    console.log("[giveaways] dry-run: no files written");
    return;
  }
  if (!changed) {
    console.log("[giveaways] no changes — skip write");
    return;
  }

  const next = { generatedAt: now, items };
  const errors = validateGiveawaysShape(next);
  if (errors.length) throw new Error(`output failed validation: ${errors[0]}`);
  mkdirSync(DATA_DIR, { recursive: true });
  writeJsonAtomic(OUT_PATH, next);
  console.log(`[giveaways] wrote ${OUT_PATH}`);
}

main().catch((err) => {
  console.error(`[giveaways] ERROR: ${err?.message ?? String(err)}`);
  process.exit(1);
});
