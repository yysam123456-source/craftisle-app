/**
 * 分类页人工编辑位 —— JellyKit「Featured 3 个」对齐。
 *
 * 设计原则：Featured 是编辑意志（保证新工具/主推工具曝光），
 * Popular 是数据（按 toolMeta.stars 自动排）。两者互不覆盖。
 * 只维护 Featured，Popular 由 stars 自动算。
 */
import { CATEGORIES } from "@/lib/tools";

export const FEATURED_BY_KEY: Record<string, string[]> = {
  [CATEGORIES.encryption]: ["hash", "jwt", "password-generator"],
  [CATEGORIES.formatter]: ["json-formatter", "html-formatter", "sql-formatter"],
  [CATEGORIES.converter]: ["csv-json", "base64", "image-convert"],
  [CATEGORIES.dev]: ["regex", "diff", "json-formatter", "base64"],
  [CATEGORIES.generator]: ["qrcode", "uuid", "lorem-ipsum"],
  [CATEGORIES.text]: ["text-formatter", "case-converter", "remove-duplicate-lines"],
  [CATEGORIES.json]: ["json-formatter", "json-validator", "json-comparison"],
  [CATEGORIES.time]: ["timezone-converter", "unix-to-date", "cron-parser"],
  [CATEGORIES.network]: ["ip-calc", "user-agent", "http-status"],
  [CATEGORIES.image]: ["image-resize", "image-compress", "image-convert"],
  [CATEGORIES.utility]: ["unit-converter", "color-picker", "color-contrast"],
  [CATEGORIES.other]: ["pdf-tools", "file-viewer", "text-translator"],
};

/** 取某分类的 Featured（过滤掉不存在或不属于该分类的 slug）。 */
export function getFeatured(
  category: string,
  isValid: (slug: string) => boolean,
): string[] {
  const ids = FEATURED_BY_KEY[category] || [];
  return ids.filter(isValid).slice(0, 3);
}
