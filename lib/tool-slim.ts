/**
 * Slim, client-safe projections of `toolMeta`.
 *
 * Why this file exists (architecture doc §2.9): `lib/tools.ts` carries ~500 KB
 * of prose (description + howToUse + useCases + faq for 190+ tools) and is
 * indexed at runtime (`toolMeta[id]`), so webpack cannot tree-shake it. Every
 * `"use client"` module that imported it shipped the whole record in the
 * shared client chunk (`.next/static/chunks/2920-*.js`, 445 KB / 128 KB gzip),
 * and every tool page downloaded all 190 tools' FAQ text.
 *
 * Rule from here on: client components receive a *slim* projection built on
 * the server, or they do not get tool metadata at all. Type-only imports of
 * the interfaces below stay free because they are erased at compile time.
 */

import { toolMeta } from "./tools";
import { mergeRelatedTools } from "./related-tools";

/** The subset of a tool record that a client list/card actually renders. */
export interface SlimTool {
  title: string;
  desc: string;
  icon: string;
  badge?: string;
  category: string;
  stars?: number;
  external?: boolean;
  /** Present only for tools that link out to another origin. */
  url?: string;
  /**
   * 前 3 个 SEO 关键词，用空格拼接 —— 只为意图匹配提供词面。
   *
   * 用 3 个而不是全部（通常 5–15 个）：这一字段会随 597 条工具进入共享客户端
   * chunk，取 3 个约 +50 KB 原始体积，换来的是一大批「关键词里才有的说法」
   * （如 "heic to jpg"、"pixelate"）能在站内搜索命中。
   *
   * 必须与 `scripts/build-tool-index.mjs`（⌘K 面板的数据源）保持同一个数字，
   * 否则会出现「面板搜得到、进 /tools 搜不到」。
   */
  kw?: string;
}

/** Card payload for the related-tools grid. */
export interface RelatedToolCard {
  id: string;
  title: string;
  desc: string;
  icon: string;
  /** 分类 label —— 供 ToolIcon 取色系（emoji 已不再用于界面）。 */
  category: string;
}

/** Project one tool id into a SlimTool (undefined when the id is unknown). */
export function slimTool(id: string): SlimTool | undefined {
  const meta = toolMeta[id];
  if (!meta) return undefined;
  return {
    title: meta.title,
    desc: meta.desc,
    icon: meta.icon,
    badge: meta.badge,
    category: meta.category,
    stars: meta.stars,
    external: meta.external,
    url: meta.url,
    kw: (meta.seoKeywords ?? []).slice(0, 3).join(" ") || undefined,
  };
}

/** Build a `{ id: SlimTool }` map for the given ids (unknown ids are skipped). */
export function buildSlimTools(ids: string[]): Record<string, SlimTool> {
  const out: Record<string, SlimTool> = {};
  for (const id of ids) {
    const slim = slimTool(id);
    if (slim) out[id] = slim;
  }
  return out;
}

/** Build a `{ id: title }` map — enough for "is this slug real?" checks. */
export function buildToolTitles(ids: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const id of ids) {
    const meta = toolMeta[id];
    if (meta) out[id] = meta.title;
  }
  return out;
}

/**
 * Resolve the related-tools grid on the server: meta.relatedTools first, then
 * the same-category fallback, de-duplicated and capped at 8.
 */
export function relatedToolCards(toolId: string, limit = 8): RelatedToolCard[] {
  const meta = toolMeta[toolId];
  const ids = mergeRelatedTools(toolId, meta?.relatedTools, limit);
  const cards: RelatedToolCard[] = [];
  for (const id of ids) {
    const entry = toolMeta[id];
    if (!entry) continue;
    cards.push({ id, title: entry.title, desc: entry.desc, icon: entry.icon, category: entry.category });
  }
  return cards;
}
