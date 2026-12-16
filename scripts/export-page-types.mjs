#!/usr/bin/env node
/**
 * export-page-types.mjs — 从 next build 日志导出页面渲染类型表（工单 T4）
 *
 * 为什么：监控侧要区分 ○ Static / ● SSG / ƒ Dynamic，否则「改静态页提升增长」
 * 这类伪任务会被反复提出（实测 /about /contact /cookie-policy 已是 ○ Static，
 * /privacy /terms 是 ● SSG —— 改它们对增长无意义）。
 *
 * 用法：
 *   npx next build --webpack 2>&1 | tee /tmp/build.log
 *   node scripts/export-page-types.mjs /tmp/build.log > page_types.json
 *
 * 输出：{"pages":{"/about":"static","/privacy":"ssg","/tools/[tool]":"dynamic"}}
 *
 * 符号映射（Next.js build 输出）：
 *   ○ static  ● ssg  ƒ dynamic  λ dynamic  ◐ isr
 */
import fs from "node:fs";
import path from "node:path";

const SYM = { "○": "static", "●": "ssg", "ƒ": "dynamic", "λ": "dynamic", "◐": "isr" };

const logPath = process.argv[2];
if (!logPath || !fs.existsSync(logPath)) {
  console.error("Usage: node scripts/export-page-types.mjs <build-log-path>");
  process.exit(1);
}

const out = { generatedAt: new Date().toISOString(), pages: {} };
for (const line of fs.readFileSync(logPath, "utf8").split("\n")) {
  // 匹配树形前缀 + 类型符号 + 路径，如 "├ ○ /about" / "│ ├ /tools/aes-des"
  const m = line.match(/^\s*[├└│\s]*([○●ƒλ◐])\s+(\S+)/);
  if (m) {
    const rawPath = m[2].split("?")[0];
    // Next.js 15/16 会给每个 SSG 子页标 ●，但类型由路由段决定 —— 保留首见者
    if (!(rawPath in out.pages)) out.pages[rawPath] = SYM[m[1]];
  }
}

process.stdout.write(JSON.stringify(out, null, 1) + "\n");
console.error(`[export-page-types] ${Object.keys(out.pages).length} pages from ${path.basename(logPath)}`);
