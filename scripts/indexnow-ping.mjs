/**
 * IndexNow：内容变更时主动通知参与的搜索引擎。
 *
 * 官方定义（indexnow.org）："a simple ping so that search engines know that a URL
 * and its content has been added, updated, or deleted"，只用于让引擎优先抓取。
 * 🔴 边界（必须诚实）：
 *   · 支持方仅 Microsoft Bing / Naver / Seznam.cz / Yandex / Yep，**Google 不参与**；
 *   · 只承诺「即时通知」，**不承诺索引或排名**；页面质量差提交再快也没用；
 *   · 因此它只是一条辅助发现通道，不能当增长动作，也不写入曝光回读台账。
 *
 * 用法：
 *   node scripts/indexnow-ping.mjs               # dryRun，只打印将要提交的 URL
 *   node scripts/indexnow-ping.mjs --apply       # 真正 POST 到 api.indexnow.org
 *   INDEXNOW_DAYS=7 node ... --apply             # 只提交最近 N 天有真实改动的 URL
 *   INDEXNOW_URLS="https://... ,https://..." node ... --apply   # 显式指定 URL
 *
 * 时间源：data/content-lastmod.json（由 sync-content-lastmod.mjs 从台账生成），
 * 与 sitemap 的 lastModified 同一份真实日期，避免「全站同时提交」的噪声。
 */
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { resolve, join } from "node:path";

const KEY = "1288c88560eae6cf8ee09a65102986e2";
const HOST = "craftisle.com";
const ENDPOINT = "https://api.indexnow.org/indexnow";
const APPLY = process.argv.includes("--apply");
// 🔴 2026-12-18（T5）：只提交本轮内容 SEO 页面，避免为了 5 篇新页 ping 全站。
//   默认行为（不带该 flag）完全不变，仍按 content-lastmod 的真实改动日期筛选。
const ONLY_CONTENT_SEO = process.argv.includes("--only-content-seo");
const ROOT = process.cwd();
const DAYS = Number(process.env.INDEXNOW_DAYS ?? 7);
const DATA = resolve(process.cwd(), "data", "content-lastmod.json");
// 🔴 2026-12-16（工单 T5）：每次真实提交追加一行，供监控侧做收录延迟归因。
const LOG = resolve(process.cwd(), "data", "indexnow_log.json");

function appendLog(status, count) {
  let entries = [];
  try { if (existsSync(LOG)) entries = JSON.parse(readFileSync(LOG, "utf-8")); }
  catch { entries = []; }
  for (const url of urlList) {
    entries.push({ url, submitted_at: new Date().toISOString(), status });
  }
  // 保留最近 2000 条，避免无限增长
  if (entries.length > 2000) entries = entries.slice(-2000);
  writeFileSync(LOG, JSON.stringify(entries, null, 2));
  console.log(`[indexnow] logged ${count} submissions to data/indexnow_log.json`);
}

/** 读一个 JSON；缺文件按空处理（内容 SEO 页面可能尚未落地）。 */
function readJsonSafe(file) {
  try {
    return JSON.parse(readFileSync(file, "utf-8"));
  } catch {
    return null;
  }
}

/**
 * 只收集本轮内容 SEO 纳管页：hub + 有 evidence 的指南 + published 编辑层 provider
 * + 已审校翻译页。不按日期猜、不把全站 URL 拉进来；默认通道不受影响。
 */
function collectContentSeoUrls() {
  const urls = [`https://${HOST}/api-finder/provider`];

  const blogManifest = readJsonSafe(join(ROOT, "public/data/tool-blogs/_manifest.json"));
  if (Array.isArray(blogManifest)) {
    for (const entry of blogManifest) {
      if (entry?.evidence && entry?.slug) urls.push(`https://${HOST}/blog/tools/${entry.slug}`);
    }
  }

  const editorialManifest = readJsonSafe(join(ROOT, "public/data/free-ai-apis/editorial/_manifest.json"));
  if (Array.isArray(editorialManifest)) {
    for (const entry of editorialManifest) {
      if (entry?.status === "published" && entry?.id) {
        urls.push(`https://${HOST}/api-finder/provider/${entry.id}`);
      }
    }
  }

  const i18nDir = join(ROOT, "public/data/i18n/api-finder");
  if (existsSync(i18nDir)) {
    for (const file of readdirSync(i18nDir)) {
      if (file.endsWith(".json")) urls.push(`https://${HOST}/api-finder/l/${file.replace(/\.json$/, "")}`);
    }
  }
  return urls;
}

/** B7（2027-01-03）：sitemap 里被标 noindex 的 G2 分类页不能提交（规则同 lib/api-finder-index.ts）。 */
function g2CategoryUrls() {
  const out = new Set();
  try {
    const d = readJsonSafe(join(ROOT, "public", "data", "public-apis-resources.json"));
    if (!d || !Array.isArray(d.resources)) return out;
    const cnt = new Map();
    const words = new Map();
    for (const r of d.resources) {
      const c = r.category || "";
      cnt.set(c, (cnt.get(c) || 0) + 1);
      const w = String(r.description || "").trim().split(/\s+/).filter(Boolean).length;
      words.set(c, (words.get(c) || 0) + w);
    }
    for (const [c, n] of cnt) {
      const w = words.get(c) || 0;
      if (!(n >= 5 && w >= 120)) out.add(`https://${HOST}/api-finder/category/${c}`);
    }
  } catch { /* 数据缺失时不做额外排除，交给 sitemap 本身 */ }
  return out;
}

/** B7：线上 sitemap 差集 —— 只提交「在 sitemap 里但从未提交过」的 URL，单次上限 INDEXNOW_MAX（默认 200）。 */
async function collectSitemapDiff() {
  const res = await fetch(`https://${HOST}/sitemap.xml`, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; craftisle-indexnow/1.0)" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`sitemap HTTP ${res.status}`);
  const xml = await res.text();
  const locs = [...xml.matchAll(/<loc>([^<\s]+)<\/loc>/g)].map((m) => m[1].trim());
  const g2 = g2CategoryUrls();
  const eligible = [...new Set(locs)].filter((u) => u.startsWith(`https://${HOST}/`) && !g2.has(u));
  let logged = new Set();
  try {
    if (existsSync(LOG)) {
      for (const e of JSON.parse(readFileSync(LOG, "utf-8"))) {
        if (e && e.url && (e.status === 200 || e.status === 202)) logged.add(e.url);
      }
    }
  } catch { logged = new Set(); }
  const fresh = eligible.filter((u) => !logged.has(u)).sort();
  const cap = Number(process.env.INDEXNOW_MAX ?? 200);
  console.log(`[indexnow] sitemap 共 ${locs.length} 条，已提交 ${logged.size} 条，新 URL ${fresh.length} 条，本次提交 ${Math.min(fresh.length, cap)} 条`);
  return fresh.slice(0, cap);
}

function collectUrls() {
  if (SITEMAP_DIFF) return []; // 异步版本在下面单独取（顶层 await）
  if (ONLY_CONTENT_SEO) return collectContentSeoUrls();
  const explicit = process.env.INDEXNOW_URLS;
  if (explicit) {
    return explicit.split(",").map((s) => s.trim()).filter((s) => s.startsWith(`https://${HOST}/`));
  }
  if (!existsSync(DATA)) {
    console.error("[indexnow] 缺 data/content-lastmod.json —— 请先跑 scripts/sync-content-lastmod.mjs");
    return [];
  }
  const { urls } = JSON.parse(readFileSync(DATA, "utf-8"));
  const cutoff = Date.now() - DAYS * 86_400_000;
  return Object.entries(urls ?? {})
    .filter(([url, iso]) => url.startsWith(`https://${HOST}/`) && new Date(iso).getTime() >= cutoff)
    .map(([url]) => url);
}

const SITEMAP_DIFF = process.argv.includes("--sitemap-diff");
let diffUrls = [];
if (SITEMAP_DIFF) {
  try { diffUrls = await collectSitemapDiff(); }
  catch (e) { console.error("[indexnow] sitemap-diff 失败:", String(e).slice(0, 200)); process.exit(0); }
}
const urlList = [...new Set(SITEMAP_DIFF ? diffUrls : collectUrls())].sort();
if (SITEMAP_DIFF && urlList.length === 0) {
  console.log("[indexnow] 新 URL = 0，无需提交");
  process.exit(0);
}
const scope = SITEMAP_DIFF ? "sitemap 新 URL 差集" : ONLY_CONTENT_SEO ? "内容 SEO 纳管页" : `最近 ${DAYS} 天真实改动`;
console.log(`[indexnow] ${APPLY ? "APPLY" : "dryRun"} · ${scope} ${urlList.length} 条 URL`);
for (const u of urlList.slice(0, 10)) console.log(`  ${u}`);
if (urlList.length > 10) console.log(`  … 其余 ${urlList.length - 10} 条`);

if (!APPLY) {
  console.log("[indexnow] dryRun 未发送。加 --apply 才真正 POST。");
  process.exit(0);
}
if (urlList.length === 0) {
  console.log("[indexnow] 无近期真实改动 ⇒ 不提交（避免无意义 ping）");
  process.exit(0);
}

const body = JSON.stringify({
  host: HOST,
  key: KEY,
  keyLocation: `https://${HOST}/${KEY}.txt`,
  urlList,
});

try {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body,
    signal: AbortSignal.timeout(30_000),
  });
  // IndexNow 返回 200/202 都表示「已接收」，不代表已索引
  const ok = res.status === 200 || res.status === 202;
  console.log(`[indexnow] HTTP ${res.status} ${ok ? "(已接收；不代表索引)" : "(失败)"}`);
  if (!ok) console.log((await res.text()).slice(0, 500));
  appendLog(res.status, urlList.length); // 工单 T5：成功/失败都记，状态码取响应
  if (!ok) process.exitCode = 1;
} catch (e) {
  // 静默 catch 会把「通知没发出」伪装成成功：必须显式报错
  console.error(`[indexnow] 请求失败：${e instanceof Error ? e.message : String(e)}`);
  appendLog(0, urlList.length); // 网络失败记 status 0，不伪造成功
  process.exitCode = 1;
}
