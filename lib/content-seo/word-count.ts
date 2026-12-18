/**
 * 与 scripts/audit-word-count.mjs 完全同口径的可见正文字数统计（T1）。
 *
 * 口径：按 `\s+` 切分，只计含 [A-Za-z0-9] 的 token；对象/数组递归累加。
 * 这里刻意不数标题、slug、关键词、JSON-LD 与 metadata —— 它们是标签不是正文。
 */

import { THRESHOLDS, type ContentPageType } from "./config";

/** 单条 Gate 结果（供门禁脚本与页面服务共用）。 */
export interface GateResult {
  ok: boolean;
  id: string;
  type: ContentPageType;
  words: number;
  min: number;
}

/** 统计任意值的可见词数；非字符串（含 null/undefined）计 0。 */
export function countWords(value: unknown): number {
  if (value === null || value === undefined) return 0;
  if (Array.isArray(value)) return value.reduce<number>((sum, item) => sum + countWords(item), 0);
  if (typeof value === "object") {
    return Object.values(value as Record<string, unknown>).reduce<number>(
      (sum, item) => sum + countWords(item),
      0
    );
  }
  if (typeof value !== "string") return 0;
  return value.split(/\s+/).filter((word) => /[A-Za-z0-9]/.test(word)).length;
}

/**
 * 只统计指定字段（按给定顺序）里的可见词数。
 * 字段不存在时跳过而不是报错 —— 缺字段由各自的 schema 校验负责。
 */
export function countFields(
  entry: Record<string, unknown> | null | undefined,
  fields: readonly string[]
): number {
  if (!entry) return 0;
  let total = 0;
  for (const field of fields) {
    if (!(field in entry)) continue;
    total += countWords(entry[field]);
  }
  return total;
}

/** 指南可见正文 = intro + sections[].body + conclusion（与渲染区块一一对应）。 */
export function countGuideWords(content: unknown): number {
  if (!content || typeof content !== "object") return 0;
  const c = content as Record<string, unknown>;
  const sections = Array.isArray(c.sections)
    ? c.sections.map((section) =>
        section && typeof section === "object"
          ? (section as Record<string, unknown>).body
          : null
      )
    : [];
  return countFields(c, ["intro", "conclusion"]) + countWords(sections);
}

/** 编辑层独有正文 = sections[].body（不含从 JSON 运行时读取的数据字段）。 */
export function countEditorialWords(editorial: unknown): number {
  if (!editorial || typeof editorial !== "object") return 0;
  const sections = (editorial as Record<string, unknown>).sections;
  if (!Array.isArray(sections)) return 0;
  return sections.reduce<number>((sum, section) => {
    if (!section || typeof section !== "object") return sum;
    return sum + countWords((section as Record<string, unknown>).body);
  }, 0);
}

/** provider.notes 的字数；空 notes 为 0。 */
export function countNotesWords(notes: unknown): number {
  return countWords(notes);
}

/** 把词数与对应页面类型的门槛比较；门槛只从 config.THRESHOLDS 读取。 */
export function assertMin(id: string, type: ContentPageType, words: number): GateResult {
  const min = THRESHOLDS[type];
  return { ok: words >= min, id, type, words, min };
}
