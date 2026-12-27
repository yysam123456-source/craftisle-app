/**
 * 生成首页「随机推荐」用的精简资源池。
 *
 * 背景：首页原来调 /api/random-resources，那个接口读的是
 * public/data/fmhy-resources.json —— 6.5MB、17,029 条、字段冗长。
 * 迁到 Cloudflare Workers 后这条 API 必须去掉（Workers 没有 fs），
 * 但也不能让浏览器去拉 6.5MB 全量文件。
 *
 * 做法：构建期把全量数据瘦身成一个 3000 条的池子，只保留展示需要的字段，
 * 再把描述压到 160 字内。产物约 400KB，gzip 后约 90KB，
 * 前端一次加载后在本地随机抽取，切换推荐不用再发请求。
 *
 * 池子固定（不每次构建重抽），保证 CDN 可长期缓存。
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "public/data/fmhy-resources.json");
const OUT_DIR = join(ROOT, "out/data");
const OUT = join(OUT_DIR, "random-pool.json");

const MAX_ITEMS = 3000;
const MAX_DESC = 160;

/** 与原组件的 isGarbageResource 保持同一判定，避免把脏数据推到首页。 */
function isGarbage(r) {
  const name = r.name || "";
  const desc = r.description || "";
  if (/^(https?:\/\/|www\.)/.test(name)) return true;
  if (desc.includes("[[") && desc.includes("]]")) return true;
  if (/\(https?:\/\/[^\)]+\)\s*[-—]\s*HTML/.test(desc)) return true;
  if (!r.url || !/^https?:\/\//.test(r.url)) return true;
  if (!desc || desc === "**" || desc.length < 12) return true;
  return false;
}

function main() {
  if (!existsSync(SRC)) {
    console.log("  跳过 random-pool：源数据不存在");
    return;
  }
  const data = JSON.parse(readFileSync(SRC, "utf-8"));
  const pool = [];
  const seenUrl = new Set();

  for (const [catKey, cat] of Object.entries(data.categories || {})) {
    for (const r of cat.resources || []) {
      if (isGarbage(r)) continue;
      if (seenUrl.has(r.url)) continue;
      seenUrl.add(r.url);
      const desc = (r.description || "").replace(/\s+/g, " ").trim();
      pool.push({
        id: r.id,
        name: r.name,
        url: r.url,
        description: desc.length > MAX_DESC ? desc.slice(0, MAX_DESC) + "…" : desc,
        category: catKey,
        categoryName: cat.nameZh || catKey,
        categoryIcon: cat.icon || "📦",
      });
    }
  }

  // 确定性抽样：按 id 排序后等距取，保证每次构建结果一致（CDN 可长期缓存）
  pool.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const step = Math.max(1, Math.floor(pool.length / MAX_ITEMS));
  const sampled = [];
  for (let i = 0; i < pool.length && sampled.length < MAX_ITEMS; i += step) {
    sampled.push(pool[i]);
  }

  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(OUT, JSON.stringify(sampled), "utf-8");
  const kb = (Buffer.byteLength(JSON.stringify(sampled)) / 1024).toFixed(0);
  console.log(`  random-pool.json: ${sampled.length} 条 / ${kb}KB`);
}

main();
