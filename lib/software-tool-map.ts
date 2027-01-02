/**
 * 软件目录 → Craftisle 在线工具映射（P0-7）。
 *
 * JellyKit 结构上做不到：它没有 16000 软件目录。
 * Craftisle 用户在目录里搜「Photoshop alternative」时，直接给出可立即使用的在线工具。
 *
 * 匹配按小写名称精确匹配 + 关键词兜底，避免误伤。
 */
import { toolMeta } from "./tools";

export interface SoftwareToolMatch {
  slug: string;
  title: string;
  desc: string;
  icon: string;
  /** 分类 label —— 供 ToolIcon 取色系。 */
  category: string;
}

/** 软件名（小写）→ 推荐的 Craftisle 工具 slug。 */
export const SOFTWARE_TO_TOOLS: Record<string, string[]> = {
  // 图片 / 设计
  photoshop: ["image-resize", "image-crop", "image-color-adjust", "remove-bg", "image-watermark"],
  "adobe photoshop": ["image-resize", "image-crop", "remove-bg", "image-color-adjust"],
  canva: ["image-beautify-screenshots", "image-favicon", "image-color-palette", "signature-maker"],
  "remove.bg": ["remove-bg", "image-create-transparent", "image-change-opacity"],
  lightroom: ["image-color-adjust", "image-resize", "image-compress"],
  snapseed: ["image-color-adjust", "image-crop", "image-resize"],
  figma: ["svg-editor", "image-favicon", "image-color-palette"],
  sketch: ["svg-editor", "image-favicon", "image-color-palette"],
  // PDF
  acrobat: ["pdf-workbench", "pdf-tools"],
  "adobe acrobat": ["pdf-workbench", "pdf-tools"],
  smallpdf: ["pdf-workbench", "pdf-tools"],
  ilovepdf: ["pdf-workbench", "pdf-tools"],
  pdf24: ["pdf-workbench", "pdf-tools"],
  // 数据 / 表格
  excel: ["csv-json", "csv-studio", "csv-to-tsv", "transpose-csv"],
  "microsoft excel": ["csv-json", "csv-studio", "csv-to-tsv"],
  numbers: ["csv-json", "csv-studio", "csv-to-tsv"],
  // 开发
  postman: ["curl-to-code", "http-status", "json-formatter", "jwt"],
  "json formatter": ["json-studio", "json-formatter", "json-minify", "json-validator"],
  "regex tester": ["regex", "regex-vis"],
  // 文本 / 办公
  "notepad++": ["text-formatter", "remove-duplicate-lines", "diff", "case-converter"],
  grammarly: ["text-formatter", "remove-duplicate-lines", "string-statistic"],
  // 转换
  "cloudconvert": ["image-convert", "csv-json", "json-to-csv", "base64"],
  "online-convert": ["image-convert", "csv-json", "json-to-csv"],
};

/** 关键词兜底：软件名包含这些词时推荐对应工具（优先级低于精确匹配）。 */
const KEYWORD_FALLBACK: { re: RegExp; tools: string[] }[] = [
  { re: /pdf/i, tools: ["pdf-workbench", "pdf-tools"] },
  { re: /image|photo|picture|editor/i, tools: ["image-resize", "image-compress", "image-crop"] },
  { re: /csv|spreadsheet|excel/i, tools: ["csv-studio", "csv-json", "csv-to-tsv"] },
  { re: /json/i, tools: ["json-studio", "json-formatter", "json-validator"] },
  { re: /regex|regular expression/i, tools: ["regex", "regex-vis"] },
  { re: /convert/i, tools: ["image-convert", "base64", "csv-json"] },
  { re: /hash|encrypt|crypto/i, tools: ["hash", "bcrypt", "aes-des"] },
];

/** 为软件名找 Craftisle 在线替代工具（最多 4 个）。 */
export function getToolMatches(softwareName: string): SoftwareToolMatch[] {
  const key = softwareName.toLowerCase().trim();
  let slugs: string[] | undefined = SOFTWARE_TO_TOOLS[key];
  if (!slugs) {
    const hit = KEYWORD_FALLBACK.find((f) => f.re.test(key));
    slugs = hit?.tools;
  }
  if (!slugs) return [];
  return slugs
    .filter((slug) => Boolean(toolMeta[slug]))
    .slice(0, 4)
    .map((slug) => ({
      slug,
      title: toolMeta[slug].title,
      desc: toolMeta[slug].desc,
      icon: toolMeta[slug].icon,
      category: toolMeta[slug].category,
    }));
}
