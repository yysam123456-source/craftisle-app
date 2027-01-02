#!/usr/bin/env node
/**
 * 生成 data/directory-hosts.json —— 目录里已存在的域名索引（去重用）
 *
 * 用法：node scripts/build-directory-hosts.mjs
 * 输入：public/data/{fmhy,free-for-dev,public-apis,awesome-selfhosted}-resources[-simple].json
 *       + data/new-listings.json
 * 输出：data/directory-hosts.json  { updatedAt, count, hosts: [...已小写、去 www.] }
 *
 * 为什么要在仓库里落一份：运行时（Cloudflare Worker）读不到 public/data 大文件，
 * 但 import JSON 会被打包进去。索引只有 ~15k 个域名（约 250KB，gzip 后 ~60KB），
 * 用来在投稿预审阶段判「已在目录中」，避免重复收录。
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");

const SOURCES = [
  "public/data/fmhy-resources.json",
  "public/data/fmhy-resources-simple.json",
  "public/data/free-for-dev-resources.json",
  "public/data/free-for-dev-resources-simple.json",
  "public/data/public-apis-resources.json",
  "public/data/public-apis-resources-simple.json",
  "public/data/awesome-selfhosted-resources.json",
  "public/data/awesome-selfhosted-resources-simple.json",
];

function hostOf(raw) {
  if (!raw || typeof raw !== "string") return null;
  try {
    const u = new URL(raw.includes("://") ? raw : `https://${raw}`);
    if (!/^https?:$/.test(u.protocol)) return null;
    return u.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

const hosts = new Set();

function walk(obj) {
  if (Array.isArray(obj)) {
    for (const x of obj) walk(x);
  } else if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) {
      if ((k === "url" || k === "href" || k === "link" || k === "website") && typeof v === "string") {
        const h = hostOf(v);
        if (h) hosts.add(h);
      } else if (typeof v === "object") walk(v);
    }
  }
}

for (const rel of SOURCES) {
  const p = join(ROOT, rel);
  if (!existsSync(p)) {
    console.warn(`[skip] ${rel} not found`);
    continue;
  }
  walk(JSON.parse(readFileSync(p, "utf-8")));
}

const listingsPath = join(ROOT, "data/new-listings.json");
if (existsSync(listingsPath)) {
  for (const l of JSON.parse(readFileSync(listingsPath, "utf-8")).listings || []) {
    const h = hostOf(l.url);
    if (h) hosts.add(h);
  }
}

const sorted = [...hosts].sort();
const out = {
  updatedAt: new Date().toISOString().slice(0, 10),
  count: sorted.length,
  hosts: sorted,
};
writeFileSync(join(ROOT, "data/directory-hosts.json"), JSON.stringify(out));
console.log(`directory-hosts.json: ${sorted.length} hosts`);
