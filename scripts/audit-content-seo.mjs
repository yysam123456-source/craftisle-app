#!/usr/bin/env node
/**
 * audit:content-seo —— 内容层 SEO 质量闸门（T1）
 *
 * 四层薄页防线的第 1/3 层：
 *   1. 统计层：新指南 ≥800 词、provider 编辑层 ≥600 独有词、翻译 12 字段齐；
 *   2. 规则层：provider 数据双门槛（复用 lib/content-seo/eligibility.ts 纯函数）；
 *   3. 基线层：首次见到的薄页 = P0「新增薄页」，退化 = P0；修好自动移出；
 *   4. 去重层：sourceHash 绑定英文源文案，源文变更即需重译。
 *
 * 门槛只从 lib/content-seo/config.ts 读取，并在脚本入口断言未被调低。
 * 基线图默认只读；要固化债务必须显式 --update（避免每次审计刷脏 git）。
 *
 * 用法：npm run audit:content-seo [-- --update]
 * 退出码：0 = 无 P0；1 = 存在 P0（阻断发布）。
 */

import esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const BASELINE_FILE = path.join(ROOT, "audit-baselines/content-seo.json");
const UPDATE = process.argv.includes("--update");

const P0 = [];
const P1 = [];
const INFO = [];

/** 用 esbuild 加载 TS 模块（与 audit:related / audit:word-count 同源做法）。 */
async function loadModule(rel) {
  const out = await esbuild.build({
    entryPoints: [path.join(ROOT, rel)],
    bundle: true,
    write: false,
    format: "esm",
    platform: "node",
    target: "node18",
    alias: { "@": ROOT },
    logLevel: "silent",
  });
  return import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString("base64")}`);
}

const config = await loadModule("lib/content-seo/config.ts");
const words = await loadModule("lib/content-seo/word-count.ts");
const eligibility = await loadModule("lib/content-seo/eligibility.ts");
const loaders = await loadModule("lib/content-seo/loaders.ts");

// ── 0. 反调低断言 ────────────────────────────────────────────────────────
const EXPECTED_THRESHOLDS = { guide: 800, provider: 600, translation: 12 };
for (const [key, value] of Object.entries(EXPECTED_THRESHOLDS)) {
  if (config.THRESHOLDS[key] !== value) {
    P0.push(`阈值被改动：THRESHOLDS.${key}=${config.THRESHOLDS[key]}，应为 ${value}（禁止调低门槛过闸）`);
  }
}
if (config.PROVIDER_RULE.minNotesWords !== 40 || config.PROVIDER_RULE.minDistinctFields !== 4 ||
    config.PROVIDER_RULE.minModels !== 1 || config.PROVIDER_RULE.minEditorialWords !== 600) {
  P0.push("ProviderRule 被改动：期望 40 词 / 4 字段 / 1 model / 600 编辑词");
}

// ── 基线 ────────────────────────────────────────────────────────────────
let baseline = { note: "", generatedAt: "", thresholds: {}, thin: {} };
if (fs.existsSync(BASELINE_FILE)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(BASELINE_FILE, "utf8"));
    baseline = { ...baseline, ...parsed, thin: parsed.thin ?? {} };
  } catch (error) {
    P0.push(`基线文件损坏：${BASELINE_FILE}（${error instanceof Error ? error.message : error}）`);
  }
}
const currentThin = {};

// ── 1. 指南 ─────────────────────────────────────────────────────────────
// 范围：带 evidence 字段的内容 SEO 纳管稿。13 篇 legacy 短稿没有 evidence，
// 由它们自己的历史债务负责（audit:word-count 也明确不覆盖 blog/tools），
// 不把旧账伪装成「新增薄页」。新稿必须声明证据，故负向测试必被拦。
const guideResults = [];
for (const slug of loaders.listGuideSlugs()) {
  const loaded = loaders.loadGuide(slug);
  if (loaded.errors.length) {
    P0.push(`指南读取失败：${loaded.errors.join("；")}`);
    continue;
  }
  const guide = loaded.data;
  if (!guide?.evidence) {
    INFO.push(`legacy 指南（无 evidence，不在本闸门范围）：${slug}`);
    continue;
  }
  const count = words.countGuideWords(guide.content);
  const thr = config.THRESHOLDS.guide;
  guideResults.push({ id: slug, words: count, min: thr });
  if (count < thr) currentThin[`guide:${slug}`] = count;

  if (!config.EVIDENCE_STATUSES.includes(guide.evidence.status)) {
    P0.push(`指南 ${slug} 的 evidence.status=${String(guide.evidence.status)} 非法`);
  }
  for (const query of guide.evidence.queries ?? []) {
    const q = String(query).toLowerCase();
    if (config.ZERO_IMPRESSION_QUERIES.includes(q) && guide.evidence.status !== "hypothesis") {
      P0.push(`指南 ${slug} 把零曝光词「${q}」标成了 ${guide.evidence.status}（必须 hypothesis）`);
    }
  }
  if (!Array.isArray(guide.relatedIds) || !guide.relatedIds.some((id) => String(id).includes("/api-finder"))) {
    P0.push(`指南 ${slug} 缺少指向 /api-finder 的 relatedIds 内链`);
  }
}

// ── 2. Provider 双门槛 ───────────────────────────────────────────────────
const providerResults = [];
const manifest = loaders.loadEditorialManifest();
if (manifest.errors.length) {
  INFO.push(`editorial manifest 尚未建立：${manifest.errors.join("；")}`);
} else {
  const providers = loaders.loadProviders().data ?? [];
  const models = loaders.loadModels().data ?? [];
  const dataIds = new Set(eligibility.dataEligibleIds());
  for (const entry of manifest.data ?? []) {
    if (entry.status !== "published") {
      INFO.push(`editorial 草稿（不出页）：${entry.id}`);
      continue;
    }
    const provider = providers.find((p) => p.id === entry.id);
    const editorial = loaders.loadEditorial(entry.id).data;
    if (!provider) {
      P0.push(`provider 编辑层 id 不存在于 providers.json：${entry.id}`);
      continue;
    }
    const result = eligibility.isProviderEligible(provider, models, editorial);
    const count = words.countEditorialWords(editorial);
    providerResults.push({ id: entry.id, words: count, min: config.THRESHOLDS.provider });
    if (count < config.THRESHOLDS.provider) currentThin[`provider:${entry.id}`] = count;
    if (!result.eligible) {
      P0.push(`provider ${entry.id} 双门槛未过：${result.reasons.join("；")}`);
    }
    if (entry.words !== count) {
      P0.push(`provider ${entry.id} 的 manifest.words=${entry.words} 与正文实测 ${count} 不一致`);
    }
  }
  INFO.push(`数据层合格 provider：${dataIds.size} 家；出页（双门槛过）：${eligibility.eligibleIds().length} 家`);

  const hubPage = path.join(ROOT, "app/(marketing)/api-finder/provider/page.tsx");
  const detailPage = path.join(ROOT, "app/(marketing)/api-finder/provider/[id]/page.tsx");
  if (fs.existsSync(hubPage) || fs.existsSync(detailPage)) {
    const detailSrc = fs.existsSync(detailPage) ? fs.readFileSync(detailPage, "utf8") : "";
    if (!/eligibleIds\s*\(/.test(detailSrc)) P0.push("provider 详情页未用 eligibleIds() 生成路由");
    if (!/\bnotFound\s*\(/.test(detailSrc)) P0.push("provider 详情页缺少 notFound()，不合格 id 会出软 404");
    const sitemapSrc = fs.readFileSync(path.join(ROOT, "app/sitemap.ts"), "utf8");
    if (!/eligibleIds\s*\(/.test(sitemapSrc)) P0.push("sitemap 未用 eligibleIds() 限量收录 provider 页");
  }
}

// ── 3. 翻译 ─────────────────────────────────────────────────────────────
const translationResults = [];
const expectedHash = loaders.computeSourceHash();
const toolsModule = await loadModule("lib/tools.ts");
const expectedFaqCount = (toolsModule.toolMeta["free-ai-api-finder"]?.faq ?? []).length;
for (const lang of loaders.listTranslationLangs()) {
  const loaded = loaders.loadTranslation(lang);
  if (loaded.errors.length) {
    P0.push(`翻译读取失败：${loaded.errors.join("；")}`);
    continue;
  }
  const t = loaded.data;
  const keys = Object.keys(t ?? {});
  const missing = config.TRANSLATION_FIELDS.filter((f) => !keys.includes(f));
  const extra = keys.filter((k) => !config.TRANSLATION_FIELDS.includes(k));
  if (missing.length) P0.push(`翻译 ${lang} 缺字段：${missing.join(", ")}`);
  if (extra.length) P0.push(`翻译 ${lang} 多出未声明字段：${extra.join(", ")}`);
  if (t.h2?.length !== config.API_FINDER_HEADING_COUNTS.h2) {
    P0.push(`翻译 ${lang} 的 h2 应为 ${config.API_FINDER_HEADING_COUNTS.h2} 条，实为 ${t.h2?.length ?? 0}`);
  }
  if (t.h3?.length !== config.API_FINDER_HEADING_COUNTS.h3) {
    P0.push(`翻译 ${lang} 的 h3 应为 ${config.API_FINDER_HEADING_COUNTS.h3} 条，实为 ${t.h3?.length ?? 0}`);
  }
  if (t.faq?.length !== expectedFaqCount) {
    P0.push(`翻译 ${lang} 的 faq 条数 ${t.faq?.length ?? 0} 与英文源 ${expectedFaqCount} 不一致`);
  }
  if ((t.faq ?? []).some((item) => !item?.q?.trim() || !item?.a?.trim())) {
    P0.push(`翻译 ${lang} 存在空白 faq 字段`);
  }
  for (const field of ["reviewedBy", "reviewedAt", "sourceHash"]) {
    if (!String(t[field] ?? "").trim()) P0.push(`翻译 ${lang} 的 ${field} 为空`);
  }
  if (t.sourceHash && t.sourceHash !== expectedHash) {
    P0.push(`翻译 ${lang} 的 sourceHash 与英文源文案不匹配（源文变更需人工重译）`);
  }
  translationResults.push({ id: lang, fields: keys.length, min: config.THRESHOLDS.translation });
}

// ── 4. 基线判定 ─────────────────────────────────────────────────────────
for (const [id, count] of Object.entries(currentThin)) {
  const prefix = id.split(":")[0];
  const min = prefix === "guide" ? config.THRESHOLDS.guide : config.THRESHOLDS.provider;
  if (!(id in baseline.thin)) {
    P0.push(`新增薄页：${id} 仅 ${count} 词，阈值 ${min} —— 不过闸门不发布`);
  } else if (count < baseline.thin[id]) {
    P0.push(`内容退化：${id} 从 ${baseline.thin[id]} 词降到 ${count} 词`);
  } else {
    P1.push(`既有薄页（债务）：${id} ${count} 词，阈值 ${min}`);
  }
}
const fixed = Object.keys(baseline.thin).filter((id) => !(id in currentThin));

if (UPDATE && !P0.length) {
  fs.mkdirSync(path.dirname(BASELINE_FILE), { recursive: true });
  fs.writeFileSync(
    BASELINE_FILE,
    JSON.stringify(
      {
        note: "audit:content-seo 的既有薄页基线。新增薄页或退化 ⇒ P0；修好自动移出。默认只读，需 --update 才写。",
        generatedAt: new Date().toISOString(),
        thresholds: config.THRESHOLDS,
        thin: currentThin,
      },
      null,
      2
    ),
    "utf8"
  );
  INFO.push(`基线已更新：${path.relative(ROOT, BASELINE_FILE)}`);
}

// ── 5. 输出 ─────────────────────────────────────────────────────────────
console.log("audit:content-seo —— 内容层 SEO 质量闸门\n");
console.log("── 覆盖 ──");
console.log(`  纳管指南 ${guideResults.length} 篇：${guideResults.map((r) => `${r.id} ${r.words}/${r.min}`).join("；") || "无"}`);
console.log(`  provider 编辑层 ${providerResults.length} 家：${providerResults.map((r) => `${r.id} ${r.words}/${r.min}`).join("；") || "无"}`);
console.log(`  翻译试点 ${translationResults.length} 页：${translationResults.map((r) => `${r.id} ${r.fields}/${r.min} 字段`).join("；") || "无"}`);
const newPageCount = Object.entries(currentThin).filter(
  ([id, count]) => !(id in baseline.thin) || count < baseline.thin[id]
).length;
console.log(
  `  新增薄页/退化 ${newPageCount} 个；既有债务 ${P1.length} 条；已修复 ${fixed.length} 条`
);
console.log(
  `  ${newPageCount} 个新页面（相对基线的新增薄页/退化；纳管页共 ${
    guideResults.length + providerResults.length + translationResults.length
  } 个）`
);
if (P0.length) {
  console.log(`\n🔴 P0（阻断）：${P0.length}`);
  P0.forEach((m, i) => console.log(`  ${i + 1}. ${m}`));
}
if (P1.length) {
  console.log(`\n🟡 P1（既有债务）：${P1.length}`);
  P1.forEach((m, i) => console.log(`  ${i + 1}. ${m}`));
}
if (INFO.length) {
  console.log(`\nℹ️ INFO：${INFO.length}`);
  INFO.slice(0, 20).forEach((m, i) => console.log(`  ${i + 1}. ${m}`));
  if (INFO.length > 20) console.log(`  … 另有 ${INFO.length - 20} 条`);
}
if (P0.length) {
  console.log("\n❌ 内容质量闸门未通过：新增薄页/退化/字段缺失一律阻断发布。");
  process.exit(1);
}
console.log("\n✅ audit:content-seo PASSED");
process.exit(0);
