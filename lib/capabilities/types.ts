/**
 * 能力图类型 —— 声明式描述「什么格式能变成什么」。
 *
 * 替代 lib/tool-input-types.ts 中手写的 RECOMMENDED_BY_TYPE。
 * 格式一多也不崩：新增能力 = 加一条边，不改架构。
 */

export type EngineId =
  | "canvas"
  | "heic2any"
  | "mediabunny"
  | "pdfjs"
  | "pdf-lib"
  | "gif-encoder"
  | "sharp-node"      // 已废弃，仅历史兼容
  | "libreoffice-wasm"
  | "ffmpeg-wasm"
  // 2026-12-23：数据 / 矢量 / 字幕 / 字体 / OCR 这一类「纯浏览器解析」的边，
  // 引擎各不相同但没有 wasm 下载成本，统一收在这里而不是继续挤用 canvas。
  | "papaparse"       // CSV 解析
  | "native-json"     // JSON / JSONL，结构化在内存里
  | "js-yaml"         // YAML
  | "domparser"       // XML
  | "native-text"     // 纯文本类互相转换（字幕 SRT/VTT/ASS）
  | "potrace-wasm"    // 位图描摹成 SVG
  | "wawoff2"         // TTF/OTF ↔ WOFF2
  | "tesseract";      // 图片文字识别

export interface CapabilityLimits {
  /** 仅这些浏览器支持，如 ['Chrome','Firefox'] 表示 Safari 不支持 */
  browsers?: string[];
  /** 质量/行为降级说明（UI 自动展示） */
  qualityNote?: string;
  /** 输入上限 */
  maxBytes?: number;
  maxPixels?: number;
  /** 引擎首次下载成本（字节），0 = 无 */
  downloadBytes?: number;
}

export interface CapabilityEdge {
  id: string;
  /** 源 MIME，精确匹配或 '*' 通配（如 'image/*'） */
  from: string;
  /** 排除的源 MIME —— 通配边必须声明浏览器无法直接处理的格式 */
  exclude?: string[];
  /** 目标 MIME 列表 */
  to: string[];
  engine: EngineId;
  /** 可达工具 slug（用于「下一步」面板） */
  tools?: string[];
  limits?: CapabilityLimits;
  /** 多跳链路时：这条边是中间步骤，不直接暴露给用户 */
  internal?: boolean;
}

export interface PlannedStep {
  edge: CapabilityEdge;
  from: string;
  to: string;
}

export interface ConversionPlan {
  from: string;
  to: string;
  steps: PlannedStep[];
  /** 总下载成本 */
  totalDownload: number;
  /** 所有步骤的诚实边界说明 */
  notes: string[];
  /** 是否所有步骤都能在当前浏览器执行 */
  supported: boolean;
}
