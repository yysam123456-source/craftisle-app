/**
 * sitemap 覆盖自检（非阻断）
 *
 * 为什么需要：2026-12-27 连续两轮踩同一个坑 —— `/blog/how-to` 600 页、
 * `/categories/*` 12 页、`/l/*` 29 页都是「页面已生成、站内可点，但 sitemap 里 0 条」。
 * 产品侧做完了、索引侧忘了登记，靠人肉核对 sitemap 才能发现。
 *
 * 做法：把产物里所有 HTML 的一级路径前缀，与 sitemap 里 loc 的一级前缀对一遍，
 * 报出「有页面但 sitemap 没有」的前缀。只警告、不改变退出码 —— sitemap 漏项
 * 不该让整站发不出去。
 *
 * 直接运行：node scripts/check-sitemap-coverage.mjs
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";

/** 有意不进 sitemap 的前缀（工具目录、错误页等）。 */
const IGNORE = new Set([
  "_next",
  "404",
  "500",
  "api",
  "_not-found", // framework 404 产物
  "index", // 根 index.html 的别名副本
  "favorites", // 本地收藏页，noIndex
  "recent", // 本地最近使用页，noIndex
]);

export function checkSitemapCoverage({ root = process.cwd(), quiet = false } = {}) {
  const outDir = join(root, "out");
  if (!existsSync(outDir)) {
    console.log("  ⚠ 没有 out/ 目录，跳过 sitemap 自检");
    return { missing: [], total: 0, covered: 0 };
  }

  // 1) sitemap 里出现过的一级前缀
  const locPrefixes = new Set();
  for (const f of readdirSync(outDir)) {
    if (!/^sitemap.*\.xml$/.test(f)) continue;
    const xml = readFileSync(join(outDir, f), "utf8");
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      let seg;
      try {
        seg = new URL(m[1]).pathname.split("/").filter(Boolean)[0];
      } catch {
        continue;
      }
      if (seg) locPrefixes.add(seg);
    }
  }
  if (locPrefixes.size === 0) {
    console.log("  ⚠ 未找到 sitemap.xml（或其中没有 loc），跳过自检");
    return { missing: [], total: 0, covered: 0 };
  }

  // 2) 产物 HTML 的一级前缀（含页数）
  const htmlPrefixes = new Map();
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name !== "_next") walk(p);
        continue;
      }
      if (!e.name.endsWith(".html")) continue;
      const rel = relative(outDir, p).split("\\").join("/");
      const first = rel.split("/")[0].replace(/\.html$/, "");
      if (!first || IGNORE.has(first)) continue;
      htmlPrefixes.set(first, (htmlPrefixes.get(first) ?? 0) + 1);
    }
  };
  walk(outDir);

  const missing = [...htmlPrefixes.entries()]
    .filter(([k]) => !locPrefixes.has(k))
    .sort((a, b) => b[1] - a[1]);
  const covered = [...htmlPrefixes.keys()].filter((k) => locPrefixes.has(k)).length;

  if (!quiet) {
    console.log(`  产物一级前缀 ${htmlPrefixes.size} 个，sitemap 覆盖 ${covered} 个`);
    if (missing.length === 0) {
      console.log("  ✅ 没有「有页面却不在 sitemap」的前缀");
    } else {
      for (const [k, n] of missing) {
        console.log(`  ⚠ /${k} — 产物 ${n} 页，sitemap 里 0 条`);
      }
      console.log("  （仅警告：若是有意排除，忽略即可）");
    }
  }

  return { missing, total: htmlPrefixes.size, covered };
}

// 直接执行时跑一次
if (import.meta.url === `file://${process.argv[1]}`) {
  console.log("=== sitemap 覆盖自检 ===");
  checkSitemapCoverage();
}
