/**
 * 输入类型反查索引 —— 「凡是声明支持某类输入的工具，都能被拖拽入口找到」。
 *
 * 为什么单独一个文件：
 *  - `RECOMMENDED_BY_TYPE` 是**精选**（每类 5 个，人工排过序），590+ 个工具里
 *    绝大多数不可能进这份名单；
 *  - `getInputTypes(slug, category)` 已经能按 slug 规则推断「这个工具吃什么」，
 *    把它反过来查就是一份完整的、随工具增长自动更新的清单；
 *  - 它会 import `toolMeta`，属于**只允许服务端**的模块（见 tool-slim.ts §2.9）。
 *    客户端组件通过 props 拿到结果，不直接 import 这里。
 */
import { toolMeta } from "./tools";
import { getInputTypes, INPUT_TYPES, type InputType } from "./tool-input-types";

/** 每类最多给多少个「更多可用工具」——面板是提示，不是目录。 */
const CAP = 24;

export type InputTypeIndex = Partial<Record<InputType, string[]>>;

export function buildInputTypeIndex(ids?: string[]): InputTypeIndex {
  const all = ids ?? Object.keys(toolMeta);
  const buckets: Record<string, { id: string; stars: number }[]> = {};

  for (const id of all) {
    const meta = toolMeta[id];
    if (!meta) continue;
    for (const type of getInputTypes(id, meta.category)) {
      (buckets[type] ??= []).push({ id, stars: meta.stars ?? 0 });
    }
  }

  const out: InputTypeIndex = {};
  for (const type of INPUT_TYPES) {
    out[type] = (buckets[type] ?? [])
      .sort((a, b) => b.stars - a.stars || a.id.localeCompare(b.id))
      .slice(0, CAP)
      .map((entry) => entry.id);
  }
  return out;
}
