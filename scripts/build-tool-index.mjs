/**
 * 生成 `/data/tool-index.json` —— ⌘K 命令面板的数据源。
 *
 * 为什么要单独一份静态 JSON，而不是把 597 条工具塞进 RSC payload：
 *  - 面板在每个页面都挂着，但绝大多数访问者从不打开它；
 *  - 静态 JSON 只在第一次按 ⌘K 时才 fetch，命中 CDN 后基本等于零成本；
 *  - 它和 `buildSlimTools` 同源（同样只带 title/desc/前 2 个关键词），
 *    所以面板搜到的词与 /tools 页内搜索一致，不会出现「面板能搜到、进页面搜不到」。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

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
const { getInputTypes } = await load("lib/tool-input-types.ts", ["getInputTypes"]);

const rows = Object.entries(toolMeta).map(([id, meta]) => ({
  id,
  title: meta.title,
  desc: meta.desc,
  category: meta.category,
  icon: meta.icon,
  kw: (meta.seoKeywords ?? []).slice(0, 3).join(" "),
  // 非文本信号：评分（stars）与它吃哪些输入（kinds）。面板靠这两项在
  // 「用户手里已经有一个 PDF」时把 PDF 工具排前面，而不是纯靠字面命中。
  stars: meta.stars ?? 0,
  kinds: getInputTypes(id),
}));

rows.sort((a, b) => a.id.localeCompare(b.id));

const target = path.join(ROOT, "public", "data", "tool-index.json");
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, JSON.stringify(rows));
const kb = (fs.statSync(target).size / 1024).toFixed(1);
console.log(`[tool-index] ${rows.length} 条 → public/data/tool-index.json (${kb} KB)`);
