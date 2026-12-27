#!/usr/bin/env node
/**
 * check-redirects.mjs —— 按 Cloudflare Pages parser 的真实逻辑校验 _redirects
 *
 * 为什么需要它：
 *   Cloudflare 的 parseRedirects.ts 里，一行只有满足三个条件才算「静态」——
 *   源里没有 * 、没有 :placeholder、**且它之前从未出现过动态行**。
 *   第一条动态行会永久打开一个标志位，之后所有行（包括纯静态的
 *   /old /new 301）都会被计入动态额度。动态额度只有 100 条，
 *   超了就打一行 "Skipping remaining N lines of file" 然后 break，
 *   后面所有规则静默消失 —— 而且只是一条 warning，build 依旧是绿的。
 *
 *   2026-12-27 我们就踩了这个：为了收敛 compare 把一条 :paid/* 动态规则
 *   放在第 54 行，结果后面 555 条 best 变体 308 全被算进动态额度，
 *   100 条用完即截断。线上表现为「一部分 308 生效、后面全部 404」，
 *   而每次构建都是 ✅ Deploy successful。
 *
 * 用法：
 *   node scripts/check-redirects.mjs [path]     # 默认 out/_redirects
 *   node scripts/check-redirects.mjs public/_redirects
 *
 * 退出码：0 安全；1 会被截断（构建应因此失败）。
 */
import { readFileSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");

const MAX_DYNAMIC = 100;
const MAX_STATIC = 2000;
const SPLAT = /\*/;
const PLACEHOLDER = /:[A-Za-z]\w*/;

const argPath = process.argv[2];
const target = argPath ? resolve(process.cwd(), argPath) : join(ROOT, "out", "_redirects");

if (!existsSync(target)) {
  console.error(`✗ 找不到 ${target}`);
  process.exit(1);
}

const lines = readFileSync(target, "utf8").split("\n");

let statics = 0;
let dynamics = 0;
let firstDynamicLine = null;
let cutAtLine = null;
let totalRules = 0;

const violations = [];

lines.forEach((raw, i) => {
  const line = raw.trim();
  if (!line || line.startsWith("#")) return;
  // 只有「至少两段」的才算规则（防止误把注释块里的示例当成规则）
  const parts = line.split(/\s+/);
  if (parts.length < 2 || !parts[0].startsWith("/")) return;

  totalRules += 1;
  const from = parts[0];
  const looksDynamic = SPLAT.test(from) || PLACEHOLDER.test(from);

  if (firstDynamicLine === null && !looksDynamic) {
    statics += 1;
    return;
  }
  if (firstDynamicLine === null) {
    firstDynamicLine = i + 1;
  }
  dynamics += 1;
  if (dynamics > MAX_DYNAMIC && cutAtLine === null) {
    cutAtLine = i + 1;
  }
  if (cutAtLine !== null) {
    violations.push({ line: i + 1, rule: line });
  }
});

console.log(`\n=== _redirects 校验（${target.replace(ROOT + "/", "")}）===`);
console.log(`  规则总数: ${totalRules}`);
console.log(`  静态: ${statics} / ${MAX_STATIC}`);
console.log(
  `  动态: ${dynamics} / ${MAX_DYNAMIC}` +
    (firstDynamicLine !== null ? `（第一条动态规则在第 ${firstDynamicLine} 行）` : "")
);

let failed = false;

if (statics > MAX_STATIC) {
  console.error(`  ✗ 静态规则超限：${statics} > ${MAX_STATIC}`);
  failed = true;
}

if (cutAtLine !== null) {
  console.error(
    `  ✗ 第 ${cutAtLine} 行之后会被 Cloudflare 静默丢弃：` +
      `动态额度 ${MAX_DYNAMIC} 条已用完，丢弃 ${violations.length} 条`
  );
  console.error(
    `    原因：第 ${firstDynamicLine} 行出现第一条动态规则（含 * 或 :placeholder）后，` +
      `其后所有规则都会被计入动态额度。`
  );
  console.error(`    修法：把全部静态规则移到动态规则之前。以下是会被丢弃的规则（前 10 条）：`);
  for (const v of violations.slice(0, 10)) {
    console.error(`      L${v.line}: ${v.rule}`);
  }
  if (violations.length > 10) {
    console.error(`      …还有 ${violations.length - 10} 条`);
  }
  failed = true;
}

if (failed) {
  console.error("\n✗ 校验未通过 —— 这些规则在线上会静默失效（build 仍会显示成功）\n");
  process.exit(1);
}

console.log("  ✓ 全部规则都会生效\n");
