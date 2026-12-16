#!/usr/bin/env node
/**
 * audit-handwritten-coverage.mjs — 手写资源页 sitemap 覆盖门禁
 *
 * 为什么必须有（2026-12-16 事故）：
 *   86 篇手写原创评测中，31 篇的 ID（awesome-selfhosted 系列 / free-for-dev 系列 /
 *   public-apis--pokeapi）只存在于 generated-content-map.ts，4 个数据源 JSON 里
 *   没有任何对应条目 ⇒ getAllResources() 找不到 ⇒ 页面 404 且 sitemap 漏收。
 *   实测：线上 sitemap 资源页仅 55 篇，31 篇原创内容零曝光。
 *
 *   这类缺陷不会让构建失败、不会让 lint 报警、也不会让 audit:sitemap 报警
 *   （那个查的是「sitemap 里的 URL 会不会 404」，方向相反）。
 *
 * 判据（本地静态，离线可跑）：
 *   handwritten-resources.json 的每个 id ⇒ 必须出现在两个地方：
 *     1. 至少一个数据源 JSON 的 resources[].id（否则页面 404）
 *     2. .next/server/app/sitemap.xml.body 的 <loc> 里（否则搜索引擎拿不到）
 *
 * 用法：
 *   node scripts/audit-handwritten-coverage.mjs
 *   需先跑过 next build（读 sitemap 产物）；无产物时对第 2 条给出 skip 提示。
 *
 * 退出码：0 = 全覆盖；1 = 存在缺口（可用于 CI 门禁）。
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const HW_FILE = path.join(ROOT, "public/data/handwritten-resources.json");
const SOURCE_FILES = [
  "fmhy-resources.json",
  "free-for-dev-resources.json",
  "public-apis-resources.json",
  "awesome-selfhosted-resources.json",
].map((f) => path.join(ROOT, "public/data", f));
const SITEMAP_PRODUCT = path.join(ROOT, ".next/server/app/sitemap.xml.body");

let failed = false;

function fail(msg) {
  failed = true;
  console.error(`  ✗ ${msg}`);
}

// ── 1. 读手写清单 ────────────────────────────────────
const handwritten = JSON.parse(fs.readFileSync(HW_FILE, "utf-8")).ids || [];
console.log(`手写清单: ${handwritten.length} 篇`);

// ── 2. 收集所有数据源 id（判据 1：页面存在性）──────────
const sourceIds = new Set();
for (const f of SOURCE_FILES) {
  if (!fs.existsSync(f)) {
    console.warn(`  ! 数据源缺失: ${path.basename(f)}`);
    continue;
  }
  const data = JSON.parse(fs.readFileSync(f, "utf-8"));
  // fmhy-resources.json 的条目嵌在 categories.*.resources，其余三个是顶层 resources
  const flat = data.resources || [];
  const nested = Object.values(data.categories || {}).flatMap(
    (c) => c.resources || [],
  );
  for (const r of [...flat, ...nested]) {
    if (r.id) sourceIds.add(r.id);
  }
}
console.log(`数据源 id 总数: ${sourceIds.size}`);

const noSource = handwritten.filter((id) => !sourceIds.has(id));
if (noSource.length) {
  fail(`${noSource.length} 篇手写页在数据源中无条目（页面必然 404）:`);
  noSource.forEach((id) => console.error(`      ${id}`));
} else {
  console.log("  ✓ 全部手写页在数据源中有条目");
}

// ── 3. 检查 sitemap 产物（判据 2：可索引性）───────────
if (fs.existsSync(SITEMAP_PRODUCT)) {
  const sm = fs.readFileSync(SITEMAP_PRODUCT, "utf-8");
  const notInSitemap = handwritten.filter(
    (id) => !sm.includes(`/directory/resource/${id}<`),
  );
  if (notInSitemap.length) {
    fail(`${notInSitemap.length} 篇手写页不在 sitemap 产物中:`);
    notInSitemap.forEach((id) => console.error(`      ${id}`));
  } else {
    console.log("  ✓ 全部手写页已进入 sitemap 产物");
  }
} else {
  console.warn("  ! 无 sitemap 产物（未跑 next build），跳过判据 2");
  console.warn("    提示: 先 npx next build --webpack 再跑本门禁");
}

if (failed) {
  console.error("\n✗ audit-handwritten-coverage FAILED");
  process.exit(1);
}
console.log("\n✓ audit-handwritten-coverage PASSED");
