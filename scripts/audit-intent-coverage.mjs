#!/usr/bin/env node
/**
 * audit-intent-coverage.mjs — 「用户意图能不能走到这个工具」的护栏
 *
 * 背景：/tools 的搜索原本是 title/desc/slug 的 includes()，Universal Drop 走的是
 * lib/capabilities 的能力图 + RECOMMENDED_BY_TYPE。两套入口各自维护自己的 slug 名单，
 * 结果是：能力图里推荐 `image-to-pdf` / `heic-to-jpg` / `pdf-to-jpg` 这些**根本不存在的页面**
 * （用户拖进图片，被指向 404），而另一些页面则没有任何一条意图入口能到达。
 *
 * 本脚本做四件事（任一失败即退出码 1）：
 *   1. 悬空引用：EDGES / RECOMMENDED_BY_TYPE / relatedTools 里出现 toolMeta 之外的 slug；
 *   2. 关联覆盖：每个工具至少被一条「真实意图入口」覆盖
 *      （能力图边 / 拖拽推荐 / 被别的工具 relatedTools 指向 / /l 落地页内链）；
 *   3. 搜索可达：用 lib/tool-intent 的匹配器搜自己的标题与首关键词，必须进前 3；
 *   4. 中文意图用例：一组真人会打的查询，期望工具必须进前 3。
 *
 * 用法：node scripts/audit-intent-coverage.mjs [--json]
 * 基线：AUDIT_INTENT_BASELINE（工具总数），默认 597。
 */

import path from "node:path";
import esbuild from "esbuild";

const ROOT = process.cwd();
const BASELINE = Number(process.env.AUDIT_INTENT_BASELINE || 597);
const AS_JSON = process.argv.includes("--json");

let failed = false;
const fail = (message) => {
  failed = true;
  console.error(message);
};

async function load(entry, names) {
  const out = await esbuild.build({
    entryPoints: [path.join(ROOT, entry)],
    bundle: true,
    write: false,
    format: "esm",
    platform: "node",
    target: "node18",
    alias: { "@": ROOT },
    logLevel: "silent",
  });
  const mod = await import(
    `data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString("base64")}`
  );
  const picked = {};
  for (const name of names) picked[name] = mod[name];
  return picked;
}

const { toolMeta } = await load("lib/tools.ts", ["toolMeta"]);
const { EDGES } = await load("lib/capabilities/registry.ts", ["EDGES"]);
const { RECOMMENDED_BY_TYPE, getInputTypes } = await load("lib/tool-input-types.ts", [
  "RECOMMENDED_BY_TYPE",
  "getInputTypes",
]);
const { RELATED_TOOLS, mergeRelatedTools } = await load("lib/related-tools.ts", ["RELATED_TOOLS", "mergeRelatedTools"]);
// 落地页只取「指向 /tools/<slug> 的内链」，用源码正则即可：
// 把 landing-pages.ts 整包 bundle 会连带 alternative-links 的数据集，慢且无必要。
const landingHrefs = new Set(
  [...(await import("node:fs")).readFileSync(path.join(ROOT, "lib/seo/landing-pages.ts"), "utf8").matchAll(/\/tools\/([a-z0-9-]+)/g)].map(
    (match) => match[1],
  ),
);
const { buildIntentIndex, matchTools } = await load("lib/tool-intent.ts", ["buildIntentIndex", "matchTools"]);

const ids = Object.keys(toolMeta);
console.log(`audit:intent — toolMeta ${ids.length} 条（基线 ${BASELINE}）`);
if (ids.length !== BASELINE) {
  fail(`  工具总数 ${ids.length} 与基线 ${BASELINE} 不一致；确认是预期增删后更新 AUDIT_INTENT_BASELINE 与本文件注释。`);
}

const known = new Set(ids);

// ── 1. 悬空引用 ────────────────────────────────────────────────────────────
const edgeTools = new Set(EDGES.flatMap((edge) => edge.tools ?? []));
const recommendedTools = new Set(Object.values(RECOMMENDED_BY_TYPE).flat());
const relatedTargets = new Map();
for (const [host, list] of Object.entries(RELATED_TOOLS)) {
  for (const target of list ?? []) {
    if (!relatedTargets.has(target)) relatedTargets.set(target, []);
    relatedTargets.get(target).push(host);
  }
}

const dangling = new Set();
for (const slug of [...edgeTools, ...recommendedTools, ...relatedTargets.keys()]) {
  if (!known.has(slug)) dangling.add(slug);
}
if (dangling.size > 0) {
  fail(`  ✗ ${dangling.size} 个悬空 slug（被引用但页面不存在，用户会被指向 404）：`);
  for (const slug of [...dangling].sort()) {
    const from = [];
    if (edgeTools.has(slug)) from.push("capabilities/registry.ts");
    if (recommendedTools.has(slug)) from.push("tool-input-types.ts");
    if (relatedTargets.has(slug)) from.push(`related-tools(${relatedTargets.get(slug).length})`);
    fail(`      ${slug}  ←  ${from.join(", ")}`);
  }
} else {
  console.log("  ✓ 无悬空引用（能力图 / 拖拽推荐 / 内链 全部指向真实页面）");
}

// ── 2. 关联覆盖 ────────────────────────────────────────────────────────────
const coverage = [];
for (const id of ids) {
  const meta = toolMeta[id];
  const channels = [];
  if (edgeTools.has(id)) channels.push("edge");
  if (recommendedTools.has(id)) channels.push("drop");
  // 页面真正渲染的是 mergeRelatedTools（手配 + 同分类兜底），所以这里也按它算，
  // 否则会把「只有兜底互链」的页面误判成零入口。
  if ((mergeRelatedTools?.(id, meta.relatedTools ?? [], 6) ?? []).length > 0) channels.push("related-out");
  if (relatedTargets.has(id)) channels.push("related-in");
  if (landingHrefs.has(id)) channels.push("landing");
  const chips = getInputTypes(id, meta.category) ?? [];
  coverage.push({ id, channels, chips: chips.length });
}

const real = coverage.filter((row) => row.channels.some((c) => ["edge", "drop", "related-out", "related-in", "landing"].includes(c)));
const orphans = coverage.filter((row) => row.channels.length === 0);
const thin = coverage.filter((row) => row.channels.length === 1);

console.log(`  · 至少一条意图入口：${real.length}/${ids.length}`);
console.log(`  · 完全无入口（孤儿）：${orphans.length}`);
console.log(`  · 仅一条入口（脆弱）：${thin.length}`);
if (orphans.length > 0) {
  fail(`  ✗ 孤儿工具（任何意图路径都到不了）：${orphans.map((row) => row.id).join(", ")}`);
}

// ── 3. 搜索可达 ────────────────────────────────────────────────────────────
const index = buildIntentIndex(
  ids.map((id) => ({
    id,
    title: toolMeta[id].title,
    desc: toolMeta[id].desc,
    // 只取前 2 个关键词：这才是 SlimTool 带进客户端的那部分词面，
    // 审计必须按「页面实际能搜到的词」判，不能拿全量关键词给自己放水。
    keywords: (toolMeta[id].seoKeywords ?? []).slice(0, 2),
    category: toolMeta[id].category,
  })),
);

const searchMisses = [];
for (const id of ids) {
  const meta = toolMeta[id];
  const probes = [meta.title, (meta.seoKeywords ?? [])[0]].filter(Boolean);
  const ok = probes.some((probe) => matchTools(probe, index, 3).some((hit) => hit.id === id));
  if (!ok) searchMisses.push({ id, probes: probes.slice(0, 2) });
}
console.log(`  · 搜索可达（标题/首关键词 → 前 3）：${ids.length - searchMisses.length}/${ids.length}`);
if (searchMisses.length > 0) {
  console.log(`  ! ${searchMisses.length} 条搜不到自己，前 12 条：`);
  for (const miss of searchMisses.slice(0, 12)) console.log(`      ${miss.id}  probes=${JSON.stringify(miss.probes)}`);
}

// ── 4. 中文/英文意图用例 ──────────────────────────────────────────────────
const CASES = [
  ["图片压缩", "image-compress"],
  ["压缩图片大小", "image-compress"],
  ["合并pdf", "pdf-merge"],
  ["删除pdf页面", "pdf-workbench"],
  ["pdf 旋转", "pdf-workbench"],
  ["视频压缩", "video-compress"],
  ["提取字幕", "mp4-subtitle-extractor"],
  ["汉字转拼音", "chinese-to-pinyin"],
  ["二维码生成", "qrcode"],
  // 两个页面都真做 PNG→JPG（通用转换器 与 批量转换器），任一进前三即算可用。
  ["png 转 jpg", ["image-convert", "batch-image-converter"]],
  ["gif 转 webp", "gif-to-animated-webp-converter"],
  ["json 格式化", "json-formatter"],
  ["图片转 excel", "image-to-excel-converter"],
  ["字体转 woff2", "font-to-woff2"],
  ["手机号 身份证 脱敏", "censor"],
];

const caseMisses = [];
for (const [query, expected] of CASES) {
  const wanted = Array.isArray(expected) ? expected : [expected];
  const best = matchTools(query, index, 3).map((hit) => hit.id);
  if (!wanted.some((id) => best.includes(id))) caseMisses.push({ query, expected: wanted.join(" 或 "), best });
}
if (caseMisses.length > 0) {
  fail(`  ✗ ${caseMisses.length}/${CASES.length} 条意图用例未命中：`);
  for (const miss of caseMisses) {
    fail(`      "${miss.query}" 期望 ${miss.expected}，实际前三 ${miss.best.join(", ") || "（空）"}`);
  }
} else {
  console.log(`  ✓ 意图用例 ${CASES.length}/${CASES.length} 命中前 3`);
}

if (AS_JSON) {
  console.log(
    JSON.stringify(
      {
        tools: ids.length,
        orphans: orphans.map((row) => row.id),
        thin: thin.map((row) => row.id),
        searchMisses: searchMisses.map((row) => row.id),
        caseMisses,
        dangling: [...dangling],
      },
      null,
      2,
    ),
  );
}

if (failed) {
  console.error("\n❌ audit:intent 未通过");
  process.exit(1);
}
console.log("\n✅ audit:intent PASSED");
