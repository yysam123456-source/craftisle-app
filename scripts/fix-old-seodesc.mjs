#!/usr/bin/env node
/**
 * 2026-12-22 — 老工具页 seoDesc 口径补齐。
 *
 * 背景：B1–B4 新增的 145 条工具按新规范写 seoDesc（150–160 字符、必含
 * "no upload" 或 "in your browser"），但 B1 之前的 154 条历史条目没这层约束：
 * 实测 334 条 toolMeta 里 170 条短于 150（最短 78），其中 154 条不含口径关键词。
 * SERP 摘要因此长短不一，且这 154 条拿不到「浏览器内运行 / 不上传」这条差异化卖点。
 *
 * 做法：不重写原句（保语义），只在句末追加**事实性**短句，并从候选库里选
 * 能让总长落进 150–160 的那一条；已达标（既够长又含关键词）的条目一律不动。
 */
import fs from "node:fs";
import path from "node:path";

const FILE = path.join(process.cwd(), "lib/tools.ts");
const src = fs.readFileSync(FILE, "utf8");
const start = src.indexOf("export const toolMeta");
const head = src.slice(0, start);
const body = src.slice(start);

const CANDIDATES = [
  " No upload.",
  " Runs in your browser.",
  " No upload, no signup.",
  " Runs in your browser — no upload.",
  " Free, no signup, runs in your browser.",
  " Runs entirely in your browser — no upload.",
  " Runs in your browser — no upload, no signup.",
  " Everything runs in your browser — no upload, no signup.",
];

const KW = /no upload|in your browser/i;

const edits = [];
for (const m of body.matchAll(/^ {2}"([a-z0-9-]+)": \{[\s\S]*?^ {4}seoDesc: "((?:[^"\\]|\\.)*)"/gm)) {
  const id = m[1];
  const sd = m[2].replace(/\\"/g, '"');
  const len = sd.length;
  const hasKw = KW.test(sd);
  if (len >= 150 && len <= 160 && hasKw) continue;

  let base = sd;
  // 统一以句号收尾，便于直接追加整句
  if (!/[.!?]$/.test(base)) base = `${base}.`;
  if (base.length >= 150 && base.length <= 160 && hasKw) {
    edits.push({ id, before: sd, after: base });
    continue;
  }

  let chosen = null;
  for (const c of CANDIDATES) {
    const out = base + c;
    if (out.length >= 150 && out.length <= 160 && KW.test(out)) { chosen = out; break; }
  }
  // 候选都不合适：取「不超 160 且含关键词」里最长的一句
  if (!chosen) {
    const fits = CANDIDATES.map((c) => base + c)
      .filter((s) => s.length <= 160 && KW.test(s))
      .sort((a, b) => b.length - a.length);
    if (fits.length) chosen = fits[0];
  }
  if (!chosen) {
    console.log(`SKIP(too long, ${base.length}) ${id}`);
    continue;
  }
  edits.push({ id, before: sd, after: chosen });
}

// 从后往前替换，避免位移
let out = body;
const positions = [];
for (const m of body.matchAll(/^ {2}"([a-z0-9-]+)": \{[\s\S]*?^ {4}seoDesc: "((?:[^"\\]|\\.)*)"/gm)) {
  positions.push({ id: m[1], idx: m.index + m[0].length - m[2].length - 1, raw: m[2] });
}
const byId = new Map(edits.map((e) => [e.id, e]));
const applied = [];
for (let i = positions.length - 1; i >= 0; i--) {
  const pos = positions[i];
  const e = byId.get(pos.id);
  if (!e) continue;
  const esc = e.after.replace(/"/g, '\\"');
  out = out.slice(0, pos.idx) + esc + out.slice(pos.idx + pos.raw.length);
  applied.push(e);
}

fs.writeFileSync(FILE, head + out);
console.log(`patched ${applied.length} / 候选 ${edits.length}`);
const lens = applied.map((e) => e.after.length);
if (lens.length) console.log(`长度 min=${Math.min(...lens)} max=${Math.max(...lens)}`);
console.log(applied.slice(0, 5).map((e) => `${e.id}: ${e.after}`).join("\n"));
