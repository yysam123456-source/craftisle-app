/**
 * 手写生成内容的名称索引。
 *
 * 背景（2026-12-27 实测）
 * ────────────────────────
 * `generatedContentMap` 的 key 是 fmhy 的数据 id（如 `artificial-intelligence-00003`）。
 * fmhy 每次同步会往分类里插入新条目，导致已有条目的 id 整体后移 —— 指针没坏，
 * 但它现在指向另一个产品了。实测 86 条内容里 9 条渲染到了错误的产品页：
 * 用户点进「Google AI Studio」，读到的是 DeepSeek 的整篇介绍。
 *
 * 产品名不会漂移，id 会。所以查找顺序改为「名称优先，id 兜底」。
 * 这样上游数据再怎么增删条目，内容都不会再串到别人头上。
 *
 * fmhy 的 name 里混有不参与显示的字形控制符（如 U+2060 word joiner，
 * 出现在「⁠Z.ai」这类条目里），比较前必须剥掉，否则同名却匹配不上。
 */

import { generatedContentMap } from "./generated-content-map";

const INVISIBLE = /[\u2060\u200b\u200c\u200d\ufeff\u00a0]/g;

/** 产品名归一化：剥掉不可见字符、标点与大小写差异 */
export function normalizeProductName(name?: string): string {
  return (name || "").replace(INVISIBLE, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** 名称 → 内容。同名条目保留先出现的一条（实测仅 GitHub 重复，且是同一产品）。 */
const byName = new Map<string, any>();
for (const content of Object.values(generatedContentMap) as any[]) {
  const key = normalizeProductName(content?.name);
  if (key && !byName.has(key)) byName.set(key, content);
}

export function getGeneratedContentByName(name?: string): any | null {
  if (!name) return null;
  return byName.get(normalizeProductName(name)) ?? null;
}

/**
 * 判断某条内容是否真的属于这个产品。
 *
 * 只在名称完全相等、或一方是另一方的前缀且差异很短时才算匹配 —— 后者用于
 * 覆盖「Yahoo Finance」vs「Yahoo Finance API」这类同一产品的不同写法。
 * 「Qwen」vs「Google AI Mode」这种不相干的组合必须判为不匹配：
 * 宁可这一页退回启发式内容，也不能把别人家的产品介绍挂到它头上。
 */
export function namesMatch(a?: string, b?: string): boolean {
  const na = normalizeProductName(a);
  const nb = normalizeProductName(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  const short = na.length <= nb.length ? na : nb;
  const long = na.length <= nb.length ? nb : na;
  return long.startsWith(short) && long.length - short.length <= 8;
}

export function getGeneratedContentById(id: string): any | null {
  return (generatedContentMap as Record<string, any>)[id] ?? null;
}

/** 供诊断脚本使用：内容条数与唯一名称数 */
export const generatedContentStats = {
  entries: Object.keys(generatedContentMap).length,
  uniqueNames: byName.size,
};
