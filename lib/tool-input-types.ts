/**
 * 输入类型分类 —— JellyKit「Works with X」chips 的 Craftisle 版本。
 *
 * 设计原则：不做 176 条手工标注数据（易腐化），而是按
 *   ① slug 显式规则（高置信）→ ② toolMeta.category（兜底）
 * 推断。新增工具只要 slug 或 category 合理，自动获得标签。
 *
 * 用途：
 *   - /tools 的 Works-with chips 跨分类筛选
 *   - Universal Drop 的文件 → 工具推荐
 */

export const INPUT_TYPES = [
  "Image",
  "PDF",
  "CSV",
  "JSON",
  "Text",
  "Video",
  "Audio",
  "HTML",
  "SVG",
  "Data",
] as const;

export type InputType = (typeof INPUT_TYPES)[number];

/** 一组「识别到的输入类型 → 推荐工具 slug」，用于 Universal Drop。 */
export const RECOMMENDED_BY_TYPE: Record<InputType, string[]> = {
  Image: [
    "image-resize",
    "image-compress",
    "image-convert",
    "remove-bg",
    "image-crop",
    "image-rotate",
    "image-upscale",
    "image-watermark",
    "image-to-pdf",
    "heic-to-jpg",
    "image-base64",
  ],
  PDF: [
    "pdf-workbench",
    "pdf-tools",
    "pdf-merge",
    "pdf-image-extractor",
    "image-to-pdf",
    "pdf-text-extractor",
    "pdf-to-grayscale",
    "pdf-crop",
    "pdf-metadata-remover",
    "pdf-bookmark-editor",
  ],
  CSV: ["csv-json", "csv-to-tsv", "csv-to-xml", "find-incomplete-csv", "transpose-csv"],
  JSON: ["json-formatter", "json-minify", "json-validator", "json-comparison", "json-to-csv"],
  Text: ["text-formatter", "case-converter", "remove-duplicate-lines", "text-replacer", "string-statistic"],
  Video: ["video-studio", "video-compress", "create-gif"],
  Audio: ["audio-studio", "tts"],
  HTML: ["html-formatter", "html-escape", "html-visual-editor"],
  SVG: ["svg-editor", "png-to-svg"],
  Data: ["file-toolbox", "csv-json", "json-to-csv", "yaml-formatter", "xml-beautifier"],
};

/** slug 前缀/包含匹配 → 输入类型。顺序即优先级。 */
const SLUG_RULES: { re: RegExp; type: InputType }[] = [
  { re: /pdf/, type: "PDF" },
  { re: /csv|tsv/, type: "CSV" },
  { re: /json/, type: "JSON" },
  { re: /image|photo|png|jpg|jpeg|webp|gif|avif|screenshot|favicon|passport|id-photo|ascii-art|pixel/, type: "Image" },
  { re: /svg/, type: "SVG" },
  { re: /video|gif/, type: "Video" },
  { re: /audio|tts|music|sound/, type: "Audio" },
  { re: /html|xml|yaml|markdown/, type: "HTML" },
  { re: /text|string|line|word|case|slug|rot13|unicode|morse|palindrome|quote|lorem|censor|diff/, type: "Text" },
  { re: /base64|base32|base36|base58|radix|hash|uuid|nanoid|ulid|otp|jwt|hmac|bcrypt|aes|regex|cron|ip-|byte-converter|unit-converter|percentage|sum|arithmetic|number/, type: "Data" },
];

const CATEGORY_RULES: Record<string, InputType> = {
  "Image": "Image",
  "JSON Tools": "JSON",
  "Text Tools": "Text",
  "Formatters": "Text",
  "Converters": "Data",
  "Encryption & Hashing": "Data",
  "Developer Tools": "Data",
  "Generators": "Data",
  "Time Tools": "Data",
  "Network Tools": "Data",
  "Utilities": "Data",
};

/** 取一个工具的输入类型标签（最多 2 个，避免 chips 爆炸）。 */
export function getInputTypes(toolId: string, category: string): InputType[] {
  const out: InputType[] = [];
  const push = (t: InputType) => {
    if (!out.includes(t)) out.push(t);
  };

  for (const rule of SLUG_RULES) {
    if (rule.re.test(toolId)) push(rule.type);
    if (out.length >= 2) return out;
  }
  const fallback = CATEGORY_RULES[category];
  if (fallback) push(fallback);
  // 仅在完全没有信号时才兜底 Text —— 否则图片/JSON 工具会被错误归到 Text，
  // Works-with chips 的计数会失真。
  if (out.length === 0) push("Text");
  return out.slice(0, 2);
}

/**
 * 扩展名 → 输入类型。面板、拖拽落区、分类页横幅共用这一份映射：
 * 三处各写一份必然漂移（此前面板与拖拽就各有一份）。
 */
export const EXTENSION_TYPES: Record<string, InputType> = {
  jpg: "Image", jpeg: "Image", png: "Image", webp: "Image", avif: "Image",
  heic: "Image", heif: "Image", bmp: "Image", tif: "Image", tiff: "Image",
  ico: "Image",
  svg: "SVG",
  pdf: "PDF",
  csv: "CSV", tsv: "CSV",
  json: "JSON", jsonl: "JSON",
  txt: "Text", md: "Text", log: "Text",
  mp4: "Video", mov: "Video", webm: "Video", mkv: "Video", avi: "Video",
  mp3: "Audio", wav: "Audio", m4a: "Audio", ogg: "Audio", flac: "Audio",
  html: "HTML", htm: "HTML", xml: "HTML", yaml: "HTML", yml: "HTML",
};

/** 手里这些文件分别是什么输入类型（去重，按首次出现排序）。 */
export function inputKindsOf(files: { name: string }[]): InputType[] {
  const kinds: InputType[] = [];
  for (const file of files) {
    const ext = file.name.toLowerCase().split(".").pop() ?? "";
    // A .gif is both: image tools open it, GIF-specific tools (encoder, →webp) are
    // tagged Video because their output is motion. Both are true for the user.
    const found: InputType[] = ext === "gif" ? ["Image", "Video"] : EXTENSION_TYPES[ext] ? [EXTENSION_TYPES[ext]] : [];
    for (const kind of found) if (!kinds.includes(kind)) kinds.push(kind);
  }
  return kinds;
}

/** 浏览器 File → 输入类型。魔数优先，MIME 次之，扩展名兜底。 */
export async function detectInputType(file: File): Promise<InputType | null> {
  const name = file.name.toLowerCase();
  const mime = (file.type || "").toLowerCase();

  try {
    const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    // PDF: %PDF-
    if (head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46) return "PDF";
    // PNG
    if (head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47) return "Image";
    // JPEG
    if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "Image";
    // GIF
    if (head[0] === 0x47 && head[1] === 0x49 && head[2] === 0x46) return "Image";
    // RIFF container: distinguish WAVE (audio) from WEBP (image) at bytes 8-11.
    if (head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46) {
      const riff = new Uint8Array(await file.slice(8, 12).arrayBuffer());
      if (riff[0] === 0x57 && riff[1] === 0x41 && riff[2] === 0x56 && riff[3] === 0x45) return "Audio";
      if (riff[0] === 0x57 && riff[1] === 0x45 && riff[2] === 0x42 && riff[3] === 0x50) return "Image";
    }
    // MP3: ID3 tag or MPEG frame sync
    if (head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) return "Audio";
    if (head[0] === 0xff && (head[1] & 0xe0) === 0xe0) return "Audio";
    // OGG
    if (head[0] === 0x4f && head[1] === 0x67 && head[2] === 0x67 && head[3] === 0x53) return "Audio";
    // ZIP-based office formats (docx/pptx/xlsx) → 视为 Data
    if (head[0] === 0x50 && head[1] === 0x4b) return "Data";
  } catch {
    // 读取失败走 MIME/扩展名兜底
  }

  if (mime.startsWith("image/")) return "Image";
  if (mime === "application/pdf") return "PDF";
  if (mime.startsWith("video/")) return "Video";
  if (mime.startsWith("audio/")) return "Audio";
  if (mime.includes("json")) return "JSON";
  if (mime.includes("csv") || name.endsWith(".csv") || name.endsWith(".tsv")) return "CSV";

  if (name.endsWith(".svg")) return "SVG";
  if (name.endsWith(".json")) return "JSON";
  if (name.endsWith(".csv") || name.endsWith(".tsv")) return "CSV";
  if (/\.(txt|md|log|xml|yaml|yml|html|htm)$/.test(name)) return "Text";
  return null;
}
