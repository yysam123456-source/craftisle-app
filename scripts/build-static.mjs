/**
 * 静态构建（供 Cloudflare Pages 使用）
 *
 * 背景：2026-12-27 Netlify 免费额度（300 credits/月）被真实流量打爆，站点暂停。
 *   Cloudflare Pages 免费层带宽无限、静态资源不计 CPU/请求，是唯一零成本出路；
 *   但 Workers Free 的 CPU 上限 10ms/请求，官方明确 SSR 属 10-20ms 负载 ⇒
 *   公共页必须构建期预渲染成纯静态。
 *
 * 同时 Cloudflare Pages 免费层有 20,000 文件/站点 的硬上限，而本站资源页有 19,591 个，
 * 每页静态导出还会产出 HTML + RSC payload 两个文件 ⇒ 不能全量预渲染。
 * 资源页数量用 STATIC_RESOURCE_LIMIT 控制（见 app/(marketing)/directory/resource/[id]）。
 *
 * 做法：构建前把不属于静态站的运行时部分临时挪到 .static-stash/，
 *   构建结束后无论成败都恢复，源码结构不被破坏。
 */

import { existsSync, mkdirSync, renameSync, readFileSync, writeFileSync, rmSync, readdirSync, statSync } from "node:fs";
import { execSync } from "node:child_process";
import { join, relative } from "node:path";
import { checkSitemapCoverage } from "./check-sitemap-coverage.mjs";

const ROOT = process.cwd();
const STASH = join(ROOT, ".static-stash");

// 必须在静态站里排除的路径（API 与需要登录态的私有页）
const EXCLUDE = [
  "app/api",
  "app/(protected)",
  // 2027-01-02：登录 / 注册页改为可静态导出（layout 里服务端 getCurrentUser 已改成客户端跳转）。
  //   此前被排除导致线上 /login /register 404，导航与 /favorites 的登录入口全是死链。
  "app/admin",
  // 2026-12-27：settings 是纯前端页（noIndex），排除后变成 613 处入链打 404，
  // 故改为静态化；regex-vis 仍是动态段，排除路径跟着 route group 一起搬家。
  "app/(workbench)/tools/regex-vis",
  // 调试路由：动态段无 generateStaticParams，output:'export' 下必然报错
  "app/test-seo",
  // 脚手架文档：4 页（index / installation / configuration / in-progress="Not Implemented"），
  // 中位 148 词，无任何已发布页面入链（唯一引用它的 components/i-tools/ClientLayout 未被使用）。
  // 对 AdSense 只有「薄内容」负分，故不进静态站；旧 URL 由 public/_redirects 静态 301 收口。
  "app/(docs)/docs",
  // 译文页：build-all-content 只产出扁平 <id>.json（无语言子目录），该路由枚举结果恒为空，
  // 而 output:'export' 不允许空 generateStaticParams，故静态站不提供译文 URL。
  "app/(marketing)/directory/resource/[id]/[lang]",
  // 2027-01-02：定价页已重写为纯静态（Free / Pro 候补名单 / 收录推广），不再依赖登录态、
  //   Stripe 或 Server Action，故从 EXCLUDE 移出、重新导出；此前页脚与 hero 指向 /pricing 全是 404。
  // 2026-12-27：wasm 引擎资产共 267MB，其中 soffice.wasm 141MB / soffice.data 95MB /
  // ffmpeg-core.wasm 31MB 全部超过 Cloudflare Pages 单文件 25MiB 上限；且唯一的消费者
  // components/tools/UniversalConverterTool.tsx 当前没有任何页面引用。故静态站不携带。
  "public/wasm",
];

// output:'export' 不允许 dynamicParams=true，构建期临时改为 false 并备份
const DYNAMIC_PARAMS_FILES = [
  "app/(marketing)/directory/best/[slug]/page.tsx",
  "app/(marketing)/directory/compare/[...slug]/page.tsx",
  "app/(marketing)/directory/resource/[id]/page.tsx",
  "app/(marketing)/directory/resource/[id]/[lang]/page.tsx",
];

const moved = [];
const patched = [];

function stash(relPath) {
  const src = join(ROOT, relPath);
  if (!existsSync(src)) return false;
  const dest = join(STASH, relPath.replaceAll("/", "__"));
  renameSync(src, dest);
  moved.push({ relPath, dest });
  return true;
}

function restoreAll() {
  for (const { relPath, dest } of moved.reverse()) {
    const src = join(ROOT, relPath);
    if (!existsSync(dest)) continue;
    mkdirSync(join(src, ".."), { recursive: true });
    renameSync(dest, src);
  }
  moved.length = 0;
  for (const { file, original } of patched.reverse()) {
    writeFileSync(join(ROOT, file), original, "utf8");
  }
  patched.length = 0;
  if (existsSync(STASH)) rmSync(STASH, { recursive: true, force: true });
}

function patchDynamicParams(relPath) {
  const abs = join(ROOT, relPath);
  if (!existsSync(abs)) return;
  const original = readFileSync(abs, "utf8");
  const next = original.replace(/export const dynamicParams = true;/g, "export const dynamicParams = false;");
  if (next !== original) {
    writeFileSync(abs, next, "utf8");
    patched.push({ file: relPath, original });
  }
}

function run(cmd, env = {}) {
  console.log(`\n▶ ${cmd}`);
  execSync(cmd, { stdio: "inherit", cwd: ROOT, env: { ...process.env, ...env } });
}

function main() {
  const t0 = Date.now();
  const mark = (label) => console.log(`  ⏱ ${label}: ${((Date.now() - t0) / 1000).toFixed(1)}s（累计）`);

  mkdirSync(STASH, { recursive: true });
  console.log("=== 1/4 临时移出运行时路由 ===");
  for (const p of EXCLUDE) {
    const ok = stash(p);
    console.log(`  ${ok ? "移出" : "跳过"} ${p}`);
  }

  console.log("\n=== 2/4 处理 dynamicParams ===");
  for (const f of DYNAMIC_PARAMS_FILES) {
    patchDynamicParams(f);
    console.log(`  已处理 ${f}`);
  }

  console.log("\n=== 3/4 生成内容与索引 ===");
  run("node scripts/build-tool-index.mjs");
  run("node scripts/build-all-content.mjs");
  // copy-wasm-assets 在静态站跳过：wasm 已随 public/wasm 一起移出（单文件超 25MiB 上限）
  console.log("  跳过 copy-wasm-assets.mjs（静态站不托管 wasm）");
  mark("前置生成");

  console.log("\n=== 4/4 静态导出 ===");
  const limit = process.env.STATIC_RESOURCE_LIMIT || "4000";
  console.log(`  资源页预渲染上限: ${limit}`);
  const tBuild = Date.now();
  run("npx next build --webpack", { EXPORT_STATIC: "1", NEXT_PUBLIC_STATIC_EXPORT: "1", STATIC_RESOURCE_LIMIT: limit });
  // 🔴 构建计时：Cloudflare Pages 免费档单次构建硬超时 20 分钟，
  //    842af876 实测已跑满 20 分钟。这里把耗时打出来，任何一个阶段
  //    超过 15 分钟就必须停下来砍页面，不能等它撞上限再全站回滚。
  const buildSec = (Date.now() - tBuild) / 1000;
  console.log(`  ⏱ next build 耗时: ${buildSec.toFixed(1)}s`);
  if (buildSec > 900) {
    console.warn(`  ⚠️ 构建已超 15 分钟，距 20 分钟硬超时只剩 ${((1200 - buildSec) / 60).toFixed(1)} 分钟，需立即裁剪页面`);
  }
  trimOversizeAssets();
  trimSegmentPrefetch();
  buildBestVariantRedirects();
  // 首页随机推荐池：原 /api/random-resources 在 Workers 上没有文件系统，
  // 改成构建期把 6.5MB 全量数据瘦身成 3000 条精简池，随静态资源一起发 CDN。
  run("node scripts/build-random-pool.mjs");
  mark("构建总计");
}

/**
 * best 变体 308：把 563 个历史变体逐条指向 canonical 基址（2026-12-27 修正版）
 *
 * 【上一版错在哪】
 * 上一版误判成「Cloudflare 只认约 120 条规则」，于是把 555 条变体 308 全删了、
 * 让变体走硬 404。真实原因是顺序问题，不是条数上限：
 *
 *   workers-sdk 的 parseRedirects.ts 里，一行算「静态」必须同时满足三条：
 *   ① 源没有 *   ② 源没有 :placeholder   ③ 它之前从未出现过动态行。
 *   第一条动态行一出现，标志位永久打开 —— 之后哪怕 /old /new 301 这种
 *   纯静态行也会被计入「动态」额度。动态额度只有 100 条，超了就打一行
 *   "Skipping remaining N lines" 然后 break，后面全部静默消失，
 *   而且只是 warning，build 依然是绿的。
 *
 *   我们为了收敛 compare 在第 54 行放了 /directory/compare/:paid/*，
 *   后面 555 条变体静态规则因此全被算成动态，100 条用完即截断。
 *   实测断点 #121 生效 / #151 失效，正好等于「动态行之后 100 条」。
 *
 * 【现在的做法】
 *   - public/_redirects 里所有静态规则在前，动态规则集中在文件末尾的
 *     「动态规则分隔线」之下；
 *   - 本函数把变体 308 插到那条分隔线之前（即静态区末尾），保证它们计入静态额度
 *     （588 条 << 2,000）；
 *   - 插入后立刻跑 scripts/check-redirects.mjs，用同一套 parser 逻辑复算，
 *     一旦会被截断就让构建失败 —— 不允许「build 绿、线上静默失效」再发生。
 *
 * 影射来源优先 .best-variants.json（页面在 generateStaticParams 阶段导出的
 * 精确映射，覆盖率 100%）；缺失时按历史后缀推演兜底。
 */
const DYNAMIC_SECTION_MARKER = "# ── 动态规则：以下必须保持在本文件最末尾 ──";

function buildBestVariantRedirects() {
  console.log("\n=== 5/5 best 变体 308 ===");
  const dir = join(ROOT, "out", "directory", "best");
  if (!existsSync(dir)) {
    console.log("  无 best 产物，跳过");
    return;
  }
  const bases = readdirSync(dir)
    .filter((f) => f.endsWith(".html"))
    .map((f) => f.replace(/\.html$/, ""));
  const baseSet = new Set(bases);

  // 1) 生成「变体 → 基址」规则
  const rules = [];
  const mapPath = join(ROOT, ".best-variants.json");
  if (existsSync(mapPath)) {
    const map = JSON.parse(readFileSync(mapPath, "utf8"));
    for (const [variant, target] of Object.entries(map)) {
      if (baseSet.has(variant)) continue; // 变体本身成了真实页面时不要覆盖
      rules.push(`/directory/best/${variant}  /directory/best/${target}  308`);
    }
    console.log(`  映射来源: .best-variants.json（精确映射，${rules.length} 条）`);
  } else {
    for (const base of bases) {
      for (const suffix of ["-2026", "-tools", "-tools-2026"]) {
        const variant = base + suffix;
        if (baseSet.has(variant)) continue;
        if (variant.includes("-tools-tools")) continue;
        rules.push(`/directory/best/${variant}  /directory/best/${base}  308`);
      }
    }
    console.log(`  映射来源: 后缀推演（无 .best-variants.json，${rules.length} 条）`);
  }

  // 2) 插到动态规则分隔线之前
  const redirPath = join(ROOT, "out", "_redirects");
  const existing = existsSync(redirPath) ? readFileSync(redirPath, "utf8") : "";
  if (!existing.includes(DYNAMIC_SECTION_MARKER)) {
    throw new Error(
      `out/_redirects 里找不到动态规则分隔线「${DYNAMIC_SECTION_MARKER}」。\n` +
        `变体 308 必须插在它之前才能计入静态额度，否则会被算进 100 条动态额度而静默失效。`
    );
  }
  const before = existing.split(DYNAMIC_SECTION_MARKER)[0].trimEnd();
  const after = DYNAMIC_SECTION_MARKER + existing.split(DYNAMIC_SECTION_MARKER)[1];
  const block =
    "\n\n# ── best 变体 308（构建期生成，勿手改）──\n" + rules.join("\n") + "\n\n";
  writeFileSync(redirPath, before + block + after);
  console.log(`  已插入 ${rules.length} 条变体 308（位于动态规则分隔线之前）`);

  // 3) 按 Cloudflare parser 逻辑自检，超限直接 fail
  execSync("node scripts/check-redirects.mjs", { cwd: ROOT, stdio: "inherit" });
}

// Cloudflare Pages 免费层 20,000 文件/站点是硬上限。
// Next 16 的静态导出会为每个路由额外产出若干 __next.*.txt —— 这是服务端（Vercel）专用的
// RSC 分段预取缓存协议，Cloudflare Pages 不消费。实测同一份代码在本机每路由产 3 个、
// 在 Cloudflare 构建机上产 9 个（构建机并行度不同），因此这里做全站清理而不是只清资源页：
// 删除后站内点击会退化为浏览器硬导航（页面完整、可访问、SEO 无损），换来约 1.1 万个文件余量。
function trimSegmentPrefetch() {
  const outDir = join(ROOT, "out");
  if (!existsSync(outDir)) return;
  const removed = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) {
        walk(p);
        if (readdirSync(p).length === 0) rmSync(p, { recursive: true, force: true });
      } else if (e.isFile() && /^__next\..*\.txt$/.test(e.name)) {
        removed.push(p);
      }
    }
  };
  walk(outDir);
  let bytes = 0;
  for (const p of removed) {
    bytes += statSync(p).size;
    rmSync(p);
  }
  console.log("\n=== 6/6 清理 RSC 分段预取片段（全站）===");
  console.log(`  删除 ${removed.length} 个文件，回收 ${(bytes / 1024 / 1024).toFixed(1)} MB（CF Pages 不消费该协议）`);
  // 兜底：仍超上限则直接报错，避免部署到一半才失败
  let total = 0;
  const count = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) count(join(dir, e.name));
      else total++;
    }
  };
  count(outDir);
  console.log(`  当前产物文件总数: ${total} / 20000`);
  if (total > 19950) {
    throw new Error(`产物文件数 ${total} 接近或超过 Cloudflare Pages 20000 上限，需继续裁剪`);
  }
}

// Cloudflare Pages 单文件硬上限 25 MiB。当前唯一超限的是 transformers.js 打进
// client bundle 的 onnxruntime wasm（26MB，仅 /tools/image-upscale 使用）。
// 删掉它部署才能通过；该工具的 AI 推理在静态站随之不可用（其余功能不受影响）。
function trimOversizeAssets() {
  const outDir = join(ROOT, "out");
  if (!existsSync(outDir)) return;
  const LIMIT = 25 * 1024 * 1024;
  const removed = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) {
        const size = statSync(p).size;
        if (size > LIMIT) {
          removed.push([relative(ROOT, p), size]);
          rmSync(p);
        }
      }
    }
  };
  walk(outDir);
  console.log("\n=== 5/5 清理超过 25MiB 的产物 ===");
  if (removed.length === 0) console.log("  无超限文件");
  for (const [p, s] of removed) {
    console.log(`  已删除 ${p} (${(s / 1024 / 1024).toFixed(1)} MB) — 超出 Cloudflare 单文件上限`);
  }
}

try {
  main();
  // === 6/6 sitemap 覆盖自检（非阻断：只警告，不影响构建结果）===
  console.log("\n=== 6/6 sitemap 覆盖自检 ===");
  try {
    checkSitemapCoverage();
  } catch (e) {
    console.log(`  ⚠ 自检异常（不影响构建）：${e?.message ?? e}`);
  }
  console.log("\n✅ 静态构建完成，产物在 out/");
} catch (e) {
  console.error("\n❌ 构建失败:", e?.message ?? e);
  process.exitCode = 1;
} finally {
  restoreAll();
  console.log("↩ 源码已恢复");
}
