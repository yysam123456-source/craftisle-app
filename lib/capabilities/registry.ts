/**
 * 能力边注册表 —— 每条边 = 一条已在仓库中验证过的本地转换链。
 *
 * 2026-12-09：按用户授权，加入 ffmpeg.wasm（GPL，已接受）与
 * LibreOffice wasm（MPL-2.0）覆盖 100+ 音视频 / 15+ 文档格式。
 */
import type { CapabilityEdge } from "./types";

export const EDGES: CapabilityEdge[] = [
  // ─── 图片：Canvas 原生，零成本 ───────────────────────────────────
  {
    id: "canvas-raster",
    from: "image/*",
    // 浏览器 Canvas 无法直接解码 HEIC/TIFF —— 必须先经专用引擎转换
    exclude: ["image/heic", "image/heif", "image/tiff"],
    to: ["image/jpeg", "image/png", "image/webp", "image/avif"],
    engine: "canvas",
    tools: ["image-convert", "image-compress", "batch-image"],
    limits: {
      maxPixels: 268_435_456,
      browsers: ["Chrome", "Firefox", "Edge", "Safari"],
      qualityNote: "AVIF encoding requires browser support; detected at runtime.",
    },
  },
  {
    id: "canvas-to-pdf",
    from: "image/*",
    exclude: ["image/heic", "image/heif", "image/tiff"],
    to: ["application/pdf"],
    engine: "canvas",
    tools: ["image-to-pdf"],
  },
  {
    id: "canvas-gif",
    from: "image/*",
    exclude: ["image/heic", "image/heif", "image/tiff"],
    to: ["image/gif"],
    engine: "gif-encoder",
    tools: ["create-gif"],
    limits: { qualityNote: "GIF frames are scaled to ≤480px." },
  },
  {
    id: "pdf-to-image",
    from: "application/pdf",
    to: ["image/png", "image/jpeg"],
    engine: "pdfjs",
    tools: ["pdf-image-extractor", "pdf-workbench"],
  },
  {
    id: "heic-to-raster",
    from: "image/heic",
    to: ["image/jpeg", "image/png"],
    engine: "heic2any",
    tools: ["heic-to-jpg", "heic-to-png"],
    limits: { downloadBytes: 1_300_000, qualityNote: "HEIC decoding is a lossy approximation." },
  },
  {
    id: "heic-to-pdf-chain",
    from: "image/heic",
    to: ["image/jpeg"],
    engine: "heic2any",
    internal: true,
  },
  {
    id: "raster-to-pdf-chain",
    from: "image/jpeg",
    to: ["application/pdf"],
    engine: "canvas",
    internal: true,
  },

  // ─── 音视频：mediabunny（WebCodecs，零下载） ─────────────────────
  {
    id: "mediabunny-video",
    from: "video/*",
    to: ["video/mp4", "video/webm", "video/x-matroska", "video/quicktime"],
    engine: "mediabunny",
    tools: ["video-studio", "video-compress"],
    limits: { browsers: ["Chrome", "Edge", "Firefox"], qualityNote: "WebCodecs support varies by browser; Safari is partial." },
  },
  {
    id: "mediabunny-audio",
    from: "audio/*",
    to: ["audio/wav", "audio/flac", "audio/ogg", "audio/mp4"],
    engine: "mediabunny",
    tools: ["audio-studio"],
    limits: { browsers: ["Chrome", "Edge", "Firefox"] },
  },
  {
    id: "gif-to-video-chain",
    from: "image/gif",
    to: ["video/mp4"],
    engine: "ffmpeg-wasm",
    tools: ["create-gif"],
  },

  // ─── ffmpeg.wasm：全格式音视频（GPL-2.0，用户已授权） ────────────
  {
    id: "ffmpeg-av",
    from: "video/*",
    to: [
      "video/mp4", "video/webm", "video/x-matroska", "video/x-msvideo",
      "video/quicktime", "video/mpeg", "video/x-flv", "video/3gpp",
      "video/ogg", "video/x-ms-wmv",
    ],
    engine: "ffmpeg-wasm",
    tools: ["universal-converter"],
    limits: {
      downloadBytes: 7_240_000, // brotli 6.9MB
      qualityNote: "Single-thread wasm — transcode may be slow. Codec support depends on ffmpeg build.",
    },
  },
  {
    id: "ffmpeg-audio",
    from: "audio/*",
    to: [
      "audio/mpeg", "audio/wav", "audio/flac", "audio/ogg", "audio/mp4",
      "audio/aac", "audio/x-ms-wma", "audio/x-aiff", "audio/opus",
    ],
    engine: "ffmpeg-wasm",
    tools: ["universal-converter"],
    limits: {
      downloadBytes: 7_240_000,
      qualityNote: "Single-thread wasm. GPL-2.0 licensed engine.",
    },
  },
  {
    id: "ffmpeg-video-to-audio",
    from: "video/*",
    to: ["audio/mpeg", "audio/wav", "audio/flac", "audio/mp4"],
    engine: "ffmpeg-wasm",
    tools: ["universal-converter"],
    limits: { downloadBytes: 7_240_000 },
  },
  {
    id: "ffmpeg-image",
    from: "image/*",
    to: ["image/tiff", "image/bmp", "image/x-icon", "image/avif", "image/jpeg", "image/png", "image/webp"],
    engine: "ffmpeg-wasm",
    tools: ["universal-converter"],
    limits: {
      downloadBytes: 7_240_000,
      qualityNote: "Use only for formats Canvas cannot encode (TIFF/BMP/ICO).",
    },
  },

  // ─── LibreOffice wasm：文档格式互转（MPL-2.0） ───────────────────
  {
    id: "libreoffice-doc-to-pdf",
    from: "document/*",
    to: ["application/pdf"],
    engine: "libreoffice-wasm",
    tools: ["universal-converter"],
    limits: {
      downloadBytes: 253_000_000, // 242MB unpacked
      browsers: ["Chrome", "Edge", "Firefox"],
      qualityNote: "First load downloads ~240MB of WASM. Requires COOP/COEP headers. CJK fonts are not bundled — Chinese/Japanese/Korean text may be missing.",
    },
  },
  {
    id: "libreoffice-office",
    from: "document/*",
    to: [
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "application/vnd.ms-powerpoint",
      "application/vnd.oasis.opendocument.text",
      "application/vnd.oasis.opendocument.spreadsheet",
      "application/vnd.oasis.opendocument.presentation",
      "text/plain", "text/html", "text/csv", "application/rtf",
    ],
    engine: "libreoffice-wasm",
    tools: ["universal-converter"],
    limits: {
      downloadBytes: 253_000_000,
      qualityNote: "PDF → Office formats are not supported (PDF imports as Draw).",
    },
  },
  {
    id: "libreoffice-doc-to-image",
    from: "document/*",
    to: ["image/png", "image/jpeg", "image/svg+xml"],
    engine: "libreoffice-wasm",
    tools: ["universal-converter"],
    limits: { downloadBytes: 253_000_000 },
  },
  {
    id: "libreoffice-epub",
    from: "application/epub+zip",
    to: ["application/pdf", "text/html", "text/plain"],
    engine: "libreoffice-wasm",
    tools: ["universal-converter"],
    limits: { downloadBytes: 253_000_000 },
  },
];

/** 按 MIME 大类取所有相关边 */
export function edgesFor(from: string): CapabilityEdge[] {
  const major = from.split("/")[0];
  return EDGES.filter((e) => {
    if (e.exclude?.some((x) => x === from)) return false;
    if (e.from === from) return true;
    if (e.from === "*/*" || e.from === `${major}/*`) return true;
    // document/* 是虚拟大类
    if (e.from === "document/*" && isDocument(from)) return true;
    return false;
  });
}

export function isDocument(mime: string): boolean {
  return /^(application\/(msword|vnd\.|pdf|rtf)|text\/(plain|html|csv))/.test(mime) ||
    mime === "application/epub+zip";
}

/** 该 MIME 所有可达目标（去重） */
export function targetsFor(from: string): string[] {
  const out = new Set<string>();
  edgesFor(from).forEach((e) => e.to.forEach((t) => out.add(t)));
  return [...out];
}
