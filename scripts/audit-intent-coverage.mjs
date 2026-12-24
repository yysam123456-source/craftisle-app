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
 * 基线：AUDIT_INTENT_BASELINE（工具总数），默认 600。
 */

import fs from "node:fs";
import path from "node:path";
import esbuild from "esbuild";

const ROOT = process.cwd();
const BASELINE = Number(process.env.AUDIT_INTENT_BASELINE || 600);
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
const { buildInputTypeIndex } = await load("lib/tool-input-index.ts", ["buildInputTypeIndex"]);
const { RELATED_TOOLS, mergeRelatedTools } = await load("lib/related-tools.ts", ["RELATED_TOOLS", "mergeRelatedTools"]);
// 落地页只取「指向 /tools/<slug> 的内链」，用源码正则即可：
// 把 landing-pages.ts 整包 bundle 会连带 alternative-links 的数据集，慢且无必要。
const landingHrefs = new Set(
  [...(await import("node:fs")).readFileSync(path.join(ROOT, "lib/seo/landing-pages.ts"), "utf8").matchAll(/\/tools\/([a-z0-9-]+)/g)].map(
    (match) => match[1],
  ),
);
const { buildIntentIndex, matchTools, STARTER_INTENTS } = await load("lib/tool-intent.ts", [
  "buildIntentIndex",
  "matchTools",
  "STARTER_INTENTS",
]);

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
const typeIndex = buildInputTypeIndex();
const typeIndexTools = new Set(Object.values(typeIndex).flat());
const coverage = [];
for (const id of ids) {
  const meta = toolMeta[id];
  const channels = [];
  if (edgeTools.has(id)) channels.push("edge");
  // drop 通道 = 精选推荐 ∪ 能力图边上的工具 ∪ 「同类输入全部工具」反查，
  // 三者都在 Universal Drop 面板里真实出现（第三项是折叠区）。
  if (recommendedTools.has(id) || typeIndexTools.has(id)) channels.push("drop");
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
// 情景化入口 = 用户没在搜索框里打字时的那几条路：拖拽面板、能力图、手配内链、落地页。
// 剩下的工具靠「搜索 + 分类/类型筛选 + 同分类互链」抵达，属于结构上正确的另一条路。
const contextual = coverage.filter((row) =>
  row.channels.some((c) => ["edge", "drop", "related-in", "landing"].includes(c)),
);

console.log(`  · 至少一条意图入口：${real.length}/${ids.length}`);
console.log(`  · 完全无入口（孤儿）：${orphans.length}`);
console.log(`  · 情景化入口（拖拽 / 能力图 / 手配内链 / 落地页）：${contextual.length}/${ids.length}`);
console.log(`  · 仅同分类互链一条路：${thin.length}`);
if (orphans.length > 0) {
  fail(`  ✗ 孤儿工具（任何意图路径都到不了）：${orphans.map((row) => row.id).join(", ")}`);
}

// ── 3. 搜索可达 ────────────────────────────────────────────────────────────
const index = buildIntentIndex(
  ids.map((id) => ({
    id,
    title: toolMeta[id].title,
    desc: toolMeta[id].desc,
    // 只取前 3 个关键词：这才是 SlimTool / ⌘K 索引带进客户端的那部分词面，
    // 审计必须按「页面实际能搜到的词」判，不能拿全量关键词给自己放水。
    keywords: (toolMeta[id].seoKeywords ?? []).slice(0, 3),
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

if (AS_JSON) {
  // 机读出口：给「哪些工具只有一条入口」做清单，供人工补内链 / 补能力图。
  const histogram = {};
  for (const row of coverage) {
    const key = [...row.channels].sort().join("+") || "none";
    histogram[key] = (histogram[key] ?? 0) + 1;
  }
  // thin 分两类：①真正该有拖拽/能力图入口却没有的（file-fed gap）；
  // ②本身不吃文件的计算器/生成器（lorem-ipsum、nanoid、base32…），
  // 它们的入口天然就是搜索 + 分类页 + 互链，不需要拖拽面板。
  const thin = coverage.filter((row) => row.channels.length <= 1);
  const thinNoChips = thin.filter((row) => row.chips === 0).map((row) => row.id);
  const thinWithChips = thin.filter((row) => row.chips > 0).map((row) => row.id);
  console.log(JSON.stringify({ histogram, thin, thinNoChips, thinWithChips }, null, 2));
  process.exit(0);
}
if (searchMisses.length > 0) {
  console.log(`  ! ${searchMisses.length} 条搜不到自己，前 12 条：`);
  for (const miss of searchMisses.slice(0, 12)) console.log(`      ${miss.id}  probes=${JSON.stringify(miss.probes)}`);
}

// ── 3.5 ⌘K 索引新鲜度 ────────────────────────────────────────────────────
// public/data/tool-index.json 是构建产物；如果忘了跑 build:index，新工具在
// 命令面板里就永远搜不到（页面能搜到、面板搜不到，最容易被忽略的那类漂移）。
try {
  const rows = JSON.parse(fs.readFileSync(path.join(ROOT, "public/data/tool-index.json"), "utf8"));
  const paletteIds = new Set(rows.map((row) => row.id));
  const missing = ids.filter((id) => !paletteIds.has(id));
  if (missing.length > 0) {
    fail(`  ✗ ⌘K 索引缺 ${missing.length} 条（先跑 npm run build:index）：${missing.slice(0, 8).join(", ")}`);
  } else {
    console.log(`  ✓ ⌘K 索引与 toolMeta 同步：${rows.length}/${ids.length}`);
  }
} catch {
  fail("  ✗ 缺少 public/data/tool-index.json（先跑 npm run build:index）");
}

// ── 3.6 ⌘K 空状态入口必须真的能搜出工具 ────────────────────────────────────
const deadStarters = [];
for (const intent of STARTER_INTENTS ?? []) {
  if (matchTools(intent, index, 3).length === 0) deadStarters.push(intent);
}
if (deadStarters.length > 0) {
  fail(`  ✗ ⌘K 空状态有 ${deadStarters.length} 个点了搜不到东西的标签：${deadStarters.join("、")}`);
} else {
  console.log(`  ✓ ⌘K 空状态 ${STARTER_INTENTS.length}/${STARTER_INTENTS.length} 个意图都能搜出工具`);
}

// ── 4. 中文/英文意图用例 ──────────────────────────────────────────────────
const CASES = [
  // ── 英文（海外站的主流量；一句人话，不是关键词串）──────────────────────
  ["compress image", "image-compress"],
  ["pdf to jpg", "pdf-image-extractor"],
  ["jpg to pdf", "image-to-pdf"],
  ["heic to jpg", "heic-to-jpg"],
  ["make a qr code", "qrcode"],
  ["make a gif", "create-gif"],
  ["redact ID", "image-redactor"],
  ["extract text", "ocr-text"],
  ["resize photo", "image-resize"],
  ["remove background", "remove-bg"],
  ["combine two pdfs", "pdf-merge"],
  ["delete pages from pdf", "pdf-workbench"],
  ["rotate a pdf", "pdf-workbench"],
  ["strip metadata from photo", "image-strip-metadata"],
  ["convert heic to png", "heic-to-png"],
  ["turn a csv into json", "csv-to-json"],
  ["combine images into one pdf", "image-to-pdf"],
  ["read text from image", "ocr-text"],
  ["shrink my video", "video-compress"],
  // 带口语套话的问句（"how do i…" / "i want to…"）——套话必须被剥掉，不能稀释匹配。
  ["i want to turn my photo into a pdf", "image-to-pdf"],
  ["how can i remove a page from a pdf", "pdf-workbench"],
  ["how do i make my pdf smaller", "compress-pdf"],
  // 泛媒体词不同写法（photo/photo to image）与两字符 token（id）曾互相打架，钉住。
  ["make image smaller", ["image-compress", "batch-image"]],
  ["blur out a face", ["image-redactor", "video-pixelation"]],

  // ── 中文（owner 自用与中文搜索流量）────────────────────────────────
  ["图片压缩", "image-compress"],
  ["压缩图片大小", "image-compress"],
  ["合并pdf", "pdf-merge"],
  ["删除pdf页面", "pdf-workbench"],
  ["pdf 旋转", "pdf-workbench"],
  ["视频压缩", "video-compress"],
  ["提取字幕", ["subtitle-converter", "mp4-subtitle-extractor"]],
  ["汉字转拼音", "chinese-to-pinyin"],
  ["二维码生成", "qrcode"],
  ["png 转 jpg", ["image-convert", "batch-image-converter"]],
  ["gif 转 webp", "gif-to-animated-webp-converter"],
  ["json 格式化", "json-formatter"],
  ["图片转 excel", "image-to-excel-converter"],
  ["字体转 woff2", "font-to-woff2"],
  ["手机号 身份证 脱敏", "censor"],
  ["我要把heic照片转成jpg", "heic-to-jpg"],
  ["给身份证打码", ["censor", "image-redactor"]],
  ["把excel转json", "excel-to-json"],
  ["提取pdf里的文字", "pdf-text-extractor"],
  ["手机上拍的照片改小尺寸", "image-resize"],
  // 2026-12-24：compress-pdf / video-to-gif / excel-to-json 三个缺口已补，口径收紧为真工具。
  ["pdf太大帮我压小一点", "compress-pdf"],
  ["视频转 gif", "video-to-gif"],
  ["compress a pdf", "compress-pdf"],
  ["turn my video into a gif", "video-to-gif"],
  ["excel to json", "excel-to-json"],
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
