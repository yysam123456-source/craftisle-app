/**
 * 复制 WASM 引擎资产到 public/wasm/。
 *
 * 这些文件体积大（LibreOffice 237MB、ffmpeg 31MB），不提交 git，
 * 构建前由本脚本从 node_modules 复制。Vercel 在 buildCommand 中调用。
 *
 * 用法：node scripts/copy-wasm-assets.mjs
 */
import { cp, mkdir, access } from "node:fs/promises";
import { join } from "node:path";

const root = process.cwd();
const out = join(root, "public", "wasm");
const tasks = [
  {
    from: join(root, "node_modules", "@matbee", "libreoffice-converter", "wasm"),
    to: join(out, "libreoffice"),
    files: ["soffice.data", "soffice.wasm", "soffice.js", "soffice.worker.js"],
  },
  {
    from: join(root, "node_modules", "@matbee", "libreoffice-converter", "dist"),
    to: join(out, "libreoffice"),
    files: ["browser.worker.global.js"],
  },
  {
    from: join(root, "node_modules", "@ffmpeg", "core", "dist", "esm"),
    to: join(out, "ffmpeg"),
    files: ["ffmpeg-core.js", "ffmpeg-core.wasm"],
  },
];

await mkdir(out, { recursive: true });

for (const task of tasks) {
  await mkdir(task.to, { recursive: true });
  for (const file of task.files) {
    const src = join(task.from, file);
    const dst = join(task.to, file);
    try {
      await access(dst);
      console.log(`skip  ${file} (exists)`);
    } catch {
      await cp(src, dst);
      console.log(`copy  ${file}`);
    }
  }
}
console.log("WASM assets ready.");
