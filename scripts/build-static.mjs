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

const ROOT = process.cwd();
const STASH = join(ROOT, ".static-stash");

// 必须在静态站里排除的路径（API 与需要登录态的私有页）
const EXCLUDE = [
  "app/api",
  "app/(protected)",
  "app/(auth)",
  "app/admin",
  "app/tools/settings",
  "app/tools/regex-vis",
  // 调试路由：动态段无 generateStaticParams，output:'export' 下必然报错
  "app/test-seo",
  // 译文页：build-all-content 只产出扁平 <id>.json（无语言子目录），该路由枚举结果恒为空，
  // 而 output:'export' 不允许空 generateStaticParams，故静态站不提供译文 URL。
  "app/(marketing)/directory/resource/[id]/[lang]",
  // 定价页：SaaS 脚手架残留，依赖登录态与订阅组件，内部含唯一的 server action
  // （output:'export' 明确不支持 Server Actions），静态站无订阅能力，故不导出。
  "app/(marketing)/pricing",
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

  console.log("\n=== 4/4 静态导出 ===");
  const limit = process.env.STATIC_RESOURCE_LIMIT || "4000";
  console.log(`  资源页预渲染上限: ${limit}`);
  run("npx next build --webpack", { EXPORT_STATIC: "1", NEXT_PUBLIC_STATIC_EXPORT: "1", STATIC_RESOURCE_LIMIT: limit });
  trimOversizeAssets();
  trimSegmentPrefetch();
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
  console.log("\n✅ 静态构建完成，产物在 out/");
} catch (e) {
  console.error("\n❌ 构建失败:", e?.message ?? e);
  process.exitCode = 1;
} finally {
  restoreAll();
  console.log("↩ 源码已恢复");
}
