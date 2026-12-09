/**
 * LibreOffice wasm 引擎 —— 15+ 文档格式互转（MPL-2.0）。
 *
 * 技术事实（已核实 2026-12-09）：
 *   - @matbee/libreoffice-converter 2.7.2，MPL-2.0
 *   - WASM 资产 237MB（soffice.wasm 141MB + soffice.data 96MB）
 *   - 需要 SharedArrayBuffer → COOP/COEP headers
 *   - 浏览器首次启动约 80 秒（官方类型注释原文）
 *   - PDF → Office 不支持（PDF 被导入为 Draw）
 *
 * 设计：只在 /tools/universal-converter 路由启用 COOP/COEP，
 * 且该页面不加载广告（避免广告脚本被 COEP 拦截）。
 * 引擎懒加载 —— 只有真正用文档转换的用户付这 237MB 成本。
 */
import type { OutputFormat } from "@matbee/libreoffice-converter/browser";

export interface DocConvertInput {
  file: File;
  toMime: string;
  onProgress?: (pct: number, phase: string) => void;
}

let converterInstance: any = null;
let initPromise: Promise<any> | null = null;

const WASM_BASE = "/wasm/libreoffice/";

/** 目标 MIME → LibreOffice OutputFormat */
function mimeToFormat(mime: string): OutputFormat | null {
  const map: Record<string, OutputFormat> = {
    "application/pdf": "pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
    "application/msword": "doc",
    "application/vnd.oasis.opendocument.text": "odt",
    "application/rtf": "rtf",
    "text/plain": "txt",
    "text/html": "html",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
    "application/vnd.ms-excel": "xls",
    "application/vnd.oasis.opendocument.spreadsheet": "ods",
    "text/csv": "csv",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
    "application/vnd.ms-powerpoint": "ppt",
    "application/vnd.oasis.opendocument.presentation": "odp",
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/svg+xml": "svg",
  };
  return map[mime] ?? null;
}

function extFromMime(mime: string): string {
  return mime.split("/")[1].replace("vnd.openxmlformats-officedocument.", "").replace("vnd.oasis.opendocument.", "") || "out";
}

async function getConverter(onProgress?: (pct: number, phase: string) => void) {
  if (converterInstance) return converterInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    // 前置检查：SharedArrayBuffer 必须可用（COOP/COEP 生效）
    if (typeof SharedArrayBuffer === "undefined") {
      throw new Error(
        "Document conversion needs SharedArrayBuffer, which requires COOP/COEP headers. " +
        "This page should be served with those headers — if you see this, the deployment config is missing.",
      );
    }

    onProgress?.(1, "loading-engine");
    const { WorkerBrowserConverter, createWasmPaths } = await import("@matbee/libreoffice-converter/browser");

    const paths = createWasmPaths(WASM_BASE);
    const converter = new WorkerBrowserConverter({
      ...paths,
      browserWorkerJs: `${WASM_BASE}browser.worker.global.js`,
      onProgress: (info: { percent?: number; message?: string; phase?: string }) => {
        onProgress?.(Math.max(0, Math.min(100, info.percent ?? 0)), info.phase || info.message || "initializing");
      },
    });

    onProgress?.(2, "initializing");
    await converter.initialize();
    converterInstance = converter;
    onProgress?.(100, "ready");
    return converter;
  })();

  try {
    return await initPromise;
  } catch (err) {
    initPromise = null;
    throw err;
  }
}

/** 执行文档转换 —— 全部在本地 wasm 内，文件不上传 */
export async function libreofficeConvert({ file, toMime, onProgress }: DocConvertInput): Promise<{ blob: Blob; filename: string; note?: string }> {
  const format = mimeToFormat(toMime);
  if (!format) throw new Error(`Unsupported output format: ${toMime}`);

  const srcExt = file.name.split(".").pop()?.toLowerCase() || "";
  if (srcExt === "pdf" && !["pdf", "png", "jpg", "svg", "html", "txt"].includes(format)) {
    throw new Error("PDF cannot be converted to Office formats — LibreOffice imports PDF as Draw documents.");
  }

  const converter = await getConverter(onProgress);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const result = await converter.convert(bytes, { outputFormat: format }, file.name);

  const mime = result.mimeType || toMime;
  return {
    blob: new Blob([result.data as BlobPart], { type: mime }),
    filename: `${file.name.replace(/\.[^.]+$/, "")}.${extFromMime(toMime)}`,
    note: "Rendered locally with LibreOffice WASM. Complex layouts may differ from Microsoft Office.",
  };
}
