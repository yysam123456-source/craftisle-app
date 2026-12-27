/**
 * 生成站点搜索用的轻量索引：public/data/{src}-resources-simple.json
 *
 * 背景（2026-12-27）：
 *   /directory/search 页在静态站上完全搜不出东西 —— 它的 results 直接等于
 *   `/api/search` 的返回值，而 app/api 在静态导出时被 build-static.mjs 移走，
 *   线上该接口 404。页内 loadAllData() 拉的是 `{src}-resources-simple.json`，
 *   但只有 public-apis 一个源存在该文件，fmhy（16,798 条，占 86%）根本没有，
 *   只能回退加载 6.2MB 的完整版。
 *
 *   同时旧 simple 文件只保留 name/url/description/tags，缺 githubStars /
 *   isOpenSource / githubLastUpdated，导致页面上「有 GitHub / 开源 / 近期更新」
 *   三个过滤器对三个源全部失效。
 *
 * 另外这里还要处理两个数据层缺陷：
 *   1) awesome-selfhosted 1,211 条里只有 26 条带 id，其余是 scrape 时漏赋的裸条目。
 *      索引必须按 `{source}--{name-slug}` 补齐，否则这些资源搜不到（与
 *      lib/fmhy-data.ts 的 loadSourceResources 使用完全相同的规则）。
 *   2) fmhy 中有约 2% 是 wiki 导航占位条目（name 带 ◄►、description 只有 "**"），
 *      它们进索引只会污染搜索结果，直接剔除。
 */
import { readFileSync, writeFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "public", "data");

/** 搜索页真正会用到的字段，多一个都不要（体积就是首屏体验） */
const KEEP = [
  "id",
  "name",
  "url",
  "description",
  "category",
  "tags",
  "source",
  "githubStars",
  "isOpenSource",
  "githubLastUpdated",
  "freeTier",
];

const DESC_MAX = 140;

function slugifyName(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** 开源近似判定：有 GitHub 仓，或描述里出现常见开源协议标记 */
function looksOpenSource(r) {
  if (r.isOpenSource === true) return true;
  if (r.githubUrl) return true;
  const d = String(r.description || "");
  return /`(?:MIT|GPL|AGPL|Apache|BSD|MPL|Unlicense|ISC|CC0)[^`]*`|open[- ]source/i.test(d);
}

/** 导航占位/空条目：不构成一条可被搜索的资源 */
function isJunk(r) {
  const name = String(r.name || "");
  // 1) 空名 / wiki 导航占位符（fmhy 有 440 条形如 "◄◄ Back to Wiki Index"）
  if (!name || /[◄►]/.test(name)) return true;
  // 2) 没有真实落地地址
  if (!String(r.url || "").startsWith("http")) return true;
  // 3) 名字本身是纯符号，且没有任何可检索正文
  const nameChars = name.replace(/[^\p{L}\p{N}]/gu, "");
  const body = `${r.description || ""} ${r.freeTier || ""}`.replace(/[*_\s]/g, "");
  if (nameChars.length < 2 && body.length < 3) return true;
  // 描述为空本身不算垃圾：free-for-dev 有 1,227 条只有名字+URL，
  // 让它们从索引里消失等于把整批资源从站内抹掉，描述只该影响排序不该影响存在。
  return false;
}

function slim(r, source) {
  const o = {};
  // 免费额度是这类站点最核心的搜索信息（用户搜 "free tier"、"免费额度"时靠它命中），
  // free-for-dev 整列 description 为空、内容都在 freeTier，两者合并成一段可检索正文。
  const parts = [];
  if (r.description) parts.push(String(r.description).trim());
  if (r.freeTier) parts.push(String(r.freeTier).trim());
  const body = parts.join(" — ").slice(0, DESC_MAX);

  for (const k of KEEP) {
    if (k === "freeTier" || k === "description") continue;
    const v = r[k];
    if (v === undefined || v === null || v === "") continue;
    if (k === "isOpenSource") {
      if (v === true) o.isOpenSource = true;
      continue;
    }
    o[k] = v;
  }
  if (body) o.description = body;
  if (o.isOpenSource === undefined && looksOpenSource(r)) o.isOpenSource = true;
  o.source = source;
  return o;
}

function loadJson(f) {
  const p = join(DATA_DIR, f);
  if (!existsSync(p)) return null;
  try {
    return JSON.parse(readFileSync(p, "utf8"));
  } catch (e) {
    console.warn(`  ⚠️ ${f} 解析失败：${e.message}`);
    return null;
  }
}

/** 各源的资源列表可能藏在 categories 下或顶层 resources 下，两种都兜住 */
function flatten(data) {
  if (!data) return [];
  const out = [];
  if (data.categories && typeof data.categories === "object") {
    for (const [catId, cat] of Object.entries(data.categories)) {
      for (const r of cat?.resources || []) {
        out.push({ ...r, category: r.category || cat?.name || catId });
      }
    }
  }
  if (Array.isArray(data.resources)) {
    for (const r of data.resources) out.push({ ...r });
  }
  return out;
}

const SOURCES = [
  { file: "fmhy-resources.json", id: "fmhy" },
  { file: "free-for-dev-resources.json", id: "free-for-dev" },
  { file: "public-apis-resources.json", id: "public-apis" },
  { file: "awesome-selfhosted-resources.json", id: "awesome-selfhosted" },
];

console.log("── 构建搜索索引（simple）──");
let total = 0;
const summary = [];

for (const { file, id } of SOURCES) {
  const data = loadJson(file);
  if (!data) {
    console.log(`  ✗ ${id}: 源文件缺失`);
    summary.push({ id, count: 0, kb: 0, skipped: true });
    continue;
  }
  const rows = flatten(data);
  const seen = new Set();
  const out = [];
  let junk = 0;
  let idFilled = 0;
  for (const r of rows) {
    if (!r) continue;
    if (isJunk(r)) {
      junk++;
      continue;
    }
    let rid = r.id;
    if (!rid) {
      rid = `${id}--${slugifyName(r.name)}`;
      idFilled++;
    }
    if (seen.has(rid)) continue;
    seen.add(rid);
    out.push(slim({ ...r, id: rid }, id));
  }
  const payload = JSON.stringify(out);
  writeFileSync(join(DATA_DIR, `${id}-resources-simple.json`), payload);
  const kb = Math.round(Buffer.byteLength(payload) / 1024);
  total += out.length;
  console.log(
    `  ✓ ${id}: ${out.length} 条 → ${kb} KB` +
      (junk ? `（剔除导航/空条目 ${junk}）` : "") +
      (idFilled ? `（补 id ${idFilled}）` : "")
  );
  summary.push({ id, count: out.length, kb });
}

// 缺源直接失败：静默少一个源，搜索页会「看起来正常但搜不到东西」
const missing = summary.filter((s) => s.skipped);
if (missing.length) {
  console.error(`❌ 有 ${missing.length} 个源未生成：${missing.map((m) => m.id).join(", ")}`);
  process.exit(1);
}

console.log(`\n合计 ${total} 条，四源齐全`);
