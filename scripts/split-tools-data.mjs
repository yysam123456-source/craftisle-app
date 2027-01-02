/**
 * 把 lib/tools.ts 里的 toolMeta 大对象（≈2.1 万行 TS 字面量）拆成纯数据 `data/tools.json`。
 *
 * 为什么：toolMeta 是「工具目录」的唯一事实源，但它只以 TS 字面量存在——
 *  · 运营脚本 / 监控工作台 / 外部页面拿不到，只能再复制一份；
 *  · 改一条 FAQ 要动 2 万行文件的 diff，审阅困难。
 * 拆成 data/tools.json 后，lib/tools.ts 只剩类型 + 薄封装（同样导出 toolMeta），
 * 站点代码零改动；build-tool-index.mjs 从同一份数据派生物继续生成 ⌘K 索引。
 *
 * 用法：node scripts/split-tools-data.mjs            # toolMeta → data/tools.json
 *       node scripts/split-tools-data.mjs --check    # 只校验 data/tools.json 与 lib/tools.ts 求值一致
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "data", "tools.json");
const CHECK = process.argv.includes("--check");

async function evalModule(entry, names) {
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
  const mod = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString("base64")}`);
  const picked = {};
  for (const n of names) picked[n] = mod[n];
  return picked;
}

/** 去掉值为 undefined 的键后再比（JSON 化会丢 undefined，语义等价）。 */
function canon(v) {
  if (Array.isArray(v)) return v.map(canon);
  if (v && typeof v === "object") {
    const o = {};
    for (const k of Object.keys(v).sort()) if (v[k] !== undefined) o[k] = canon(v[k]);
    return o;
  }
  return v;
}

const { toolMeta } = await evalModule("lib/tools.ts", ["toolMeta"]);
const serialized = JSON.stringify(toolMeta, null, 1);

if (CHECK) {
  if (!fs.existsSync(OUT)) { console.error("data/tools.json 不存在"); process.exit(1); }
  const onDisk = JSON.parse(fs.readFileSync(OUT, "utf8"));
  const same = JSON.stringify(canon(onDisk)) === JSON.stringify(canon(toolMeta));
  console.log(same ? `[tools.json] OK：${Object.keys(onDisk).length} 条与 lib/tools.ts 一致` : "[tools.json] 不一致！");
  process.exit(same ? 0 : 1);
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, serialized + "\n");
const back = JSON.parse(fs.readFileSync(OUT, "utf8"));
const ok = JSON.stringify(canon(back)) === JSON.stringify(canon(toolMeta));
console.log(
  `[tools.json] ${Object.keys(back).length} 条 → data/tools.json (${(fs.statSync(OUT).size / 1024).toFixed(1)} KB) · 回读一致=${ok}`,
);
process.exit(ok ? 0 : 1);
