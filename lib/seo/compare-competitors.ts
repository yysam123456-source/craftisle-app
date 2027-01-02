/**
 * 竞品对比页（/compare/<slug>）数据源（2027-01-01 从页面里抽出，供页面与 sitemap 共用）
 *
 * 每条：竞品名 / 官网 / 站内可替代的真实工具 id 列表 / 一句话差异。
 * 注意：tools 里的 id 必须真实存在于 data/tools.json（页面用 toolMeta 过滤，不存在的会被丢掉）。
 */
export interface CompetitorEntry {
  name: string;
  url: string;
  tools: string[];
  description: string;
}

export const COMPETITOR_MAP: Record<string, CompetitorEntry> = {
  "smallpdf": {
    name: "Smallpdf",
    url: "https://smallpdf.com",
    tools: ["compress-pdf", "pdf-merge", "image-to-pdf", "pdf-crop", "pdf-image-extractor", "pdf-text-extractor"],
    description: "Smallpdf is a popular PDF tool suite with Freemium model and file size limits on free tier.",
  },
  "ilovepdf": {
    name: "iLovePDF",
    url: "https://www.ilovepdf.com",
    tools: ["compress-pdf", "pdf-merge", "pdf-crop", "image-to-pdf", "extract-pdf-tables", "pdf-metadata-remover"],
    description: "iLovePDF offers PDF tools with a clean interface, but requires signup for batch processing.",
  },
  "jsonformatter": {
    name: "JSONFormatter.org",
    url: "https://jsonformatter.org",
    tools: ["json-formatter", "json-minify", "json-repair", "json-comparison", "json-schema-validator", "json-to-xml"],
    description: "JSONFormatter.org is a dedicated JSON tool, but shows ads and has no related dev tools.",
  },
  "regex101": {
    name: "Regex101",
    url: "https://regex101.com",
    tools: ["regex", "regex-vis"],
    description: "Regex101 is a powerful regex tester, but requires account to save patterns.",
  },
  "qrcode-generator": {
    name: "QR Code Generator (the-qrcode-generator.com)",
    url: "https://www.the-qrcode-generator.com",
    tools: ["qrcode", "qr-scanner"],
    description: "Many QR code sites add watermarks or limit customization. Craftisle offers full customization free.",
  },
  "base64encode": {
    name: "Base64Encode.org",
    url: "https://base64encode.org",
    tools: ["base64", "image-base64"],
    description: "Base64Encode.org is simple but has no file upload support. Craftisle supports drag-and-drop files.",
  },
  "tinypng": {
    name: "TinyPNG",
    url: "https://tinypng.com",
    tools: ["image-compress", "image-convert", "batch-image-converter"],
    description: "TinyPNG shrinks PNG and JPEG files well, but caps free compression at 20 files per batch and has no converter or resizer in the same place.",
  },
  "cloudconvert": {
    name: "CloudConvert",
    url: "https://cloudconvert.com",
    tools: ["batch-image-converter", "image-convert", "heic-to-jpg", "pdf-merge"],
    description: "CloudConvert handles hundreds of formats but meters free conversions per day and uploads every file to its servers.",
  },
  "zamzar": {
    name: "Zamzar",
    url: "https://www.zamzar.com",
    tools: ["image-convert", "heic-to-png", "csv-to-json", "json-to-xml"],
    description: "Zamzar is an email-and-upload converter: free jobs are limited, queued, and files leave your machine.",
  },
  "codebeautify": {
    name: "CodeBeautify",
    url: "https://codebeautify.org",
    tools: ["json-formatter", "html-formatter", "css-minifier", "xml-beautifier", "sql-formatter"],
    description: "CodeBeautify covers many formatters but each page is loaded with ads and there is no shared formatting history.",
  },
  "crontab-guru": {
    name: "Crontab.guru",
    url: "https://crontab.guru",
    tools: ["cron", "cron-parser"],
    description: "Crontab.guru explains a schedule in plain English; Craftisle also lets you build one, preview next runs and convert to other schedulers.",
  },
  "jwt-io": {
    name: "JWT.io",
    url: "https://jwt.io",
    tools: ["jwt", "jwt-generator"],
    description: "JWT.io decodes and verifies tokens but does not generate signed test tokens with custom claims.",
  },
  "favicon-io": {
    name: "Favicon.io",
    url: "https://favicon.io",
    tools: ["image-favicon", "svg-optimizer"],
    description: "Favicon.io generates icon packs and a manifest; Craftisle builds the same favicon set from any PNG or SVG and optimises the SVG first.",
  },
  "svgomg": {
    name: "SVGOMG",
    url: "https://jakearchibald.github.io/svgomg/",
    tools: ["svg-optimizer", "svg-to-png-converter"],
    description: "SVGOMG is a great single-purpose SVG optimiser; Craftisle adds PNG export and a visual editor in the same tab.",
  },
  "diffchecker": {
    name: "Diffchecker",
    url: "https://www.diffchecker.com",
    tools: ["diff", "text-compare", "json-comparison"],
    description: "Diffchecker limits free text diffs and pushes files to the cloud; Craftisle diffs text, JSON and PDFs locally in the browser.",
  },
  "dillinger": {
    name: "Dillinger",
    url: "https://dillinger.io",
    tools: ["markdown", "html-formatter"],
    description: "Dillinger is a Markdown editor tied to cloud storage accounts; Craftisle's Markdown editor renders live without an account.",
  },
  "heictojpg": {
    name: "HEICtoJPG",
    url: "https://heictojpg.com",
    tools: ["heic-to-jpg", "heic-to-png", "image-compress"],
    description: "HEICtoJPG converts iPhone photos by uploading them and limits free batch size; Craftisle converts HEIC locally and can compress afterwards.",
  },
  "qrcode-monkey": {
    name: "QRCode Monkey",
    url: "https://www.qrcode-monkey.com",
    tools: ["qrcode", "qr-scanner"],
    description: "QRCode Monkey offers styled QR codes with tracking redirects; Craftisle generates plain, non-expiring codes and can scan one back.",
  },
  "regexr": {
    name: "RegExr",
    url: "https://regexr.com",
    tools: ["regex", "regex-vis"],
    description: "RegExr is an interactive regex tester; Craftisle adds a visual diagram of the expression and a step-by-step matcher.",
  },
  "wordcounttool": {
    name: "WordCounter",
    url: "https://wordcounter.net",
    tools: ["text-formatter", "case-converter", "word-cloud-generator", "text-replacer"],
    description: "WordCounter counts words and keywords; Craftisle adds formatting, case conversion and a shareable word cloud from the same text.",
  },
};
