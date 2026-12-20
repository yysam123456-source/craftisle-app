/**
 * ffmpeg.wasm 引擎 —— 全格式音视频转换（GPL-2.0-or-later，用户已授权接受）。
 *
 * 技术事实（已实测/查证 2026-12-09）：
 *   - @ffmpeg/core 单线程版**不需要** COOP/COEP，广告零影响
 *   - wasm 原始 30.7MB，brotli 后 6.9MB
 *   - 只有 @ffmpeg/core-mt 多线程版才需要 SharedArrayBuffer
 *   - 性能：比原生慢 10-100 倍（价值在格式覆盖，不在速度）
 *
 * 懒加载：只有真正用到该格式的用户才付 6.9MB 下载成本。
 */
import type { EngineId } from "@/lib/capabilities/types";

export interface ConvertInput {
  file: File;
  toMime: string;
  onProgress?: (pct: number) => void;
}

let ffmpegInstance: any = null;
let loadPromise: Promise<any> | null = null;

const WASM_BASE = "/wasm/ffmpeg";

async function loadFFmpeg(onProgress?: (pct: number) => void) {
  if (ffmpegInstance) return ffmpegInstance;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    onProgress?.(1);
    const [{ FFmpeg }, { toBlobURL }] = await Promise.all([
      import("@ffmpeg/ffmpeg"),
      import("@ffmpeg/util"),
    ]);
    const ffmpeg = new FFmpeg();
    ffmpeg.on("progress", ({ progress }: { progress: number }) => {
      onProgress?.(Math.max(0, Math.min(100, Math.round(progress * 100))));
    });

    onProgress?.(5);
    // 同源加载，无需 blob URL 转换（toBlobURL 是为跨 CDN 场景设计的）
    await ffmpeg.load({
      coreURL: `${WASM_BASE}/ffmpeg-core.js`,
      wasmURL: `${WASM_BASE}/ffmpeg-core.wasm`,
    });
    onProgress?.(100);
    ffmpegInstance = ffmpeg;
    return ffmpeg;
  })();

  try {
    return await loadPromise;
  } catch (err) {
    loadPromise = null; // 允许重试
    throw err;
  }
}

/** 目标 MIME → ffmpeg 输出扩展名 + 编码参数 */
function mimeToArgs(mime: string): { ext: string; args: string[] } {
  const map: Record<string, { ext: string; args: string[] }> = {
    "video/mp4": { ext: "mp4", args: ["-c:v", "libx264", "-c:a", "aac", "-movflags", "+faststart"] },
    "video/webm": { ext: "webm", args: ["-c:v", "libvpx-vp9", "-c:a", "libopus"] },
    "video/x-matroska": { ext: "mkv", args: ["-c:v", "libx264", "-c:a", "aac"] },
    "video/x-msvideo": { ext: "avi", args: ["-c:v", "mpeg4", "-c:a", "libmp3lame"] },
    "video/quicktime": { ext: "mov", args: ["-c:v", "libx264", "-c:a", "aac"] },
    "video/mpeg": { ext: "mpeg", args: ["-c:v", "mpeg2video", "-c:a", "mp2"] },
    "video/x-flv": { ext: "flv", args: ["-c:v", "libx264", "-c:a", "aac"] },
    "video/3gpp": { ext: "3gp", args: ["-c:v", "libx264", "-c:a", "aac"] },
    "video/ogg": { ext: "ogv", args: ["-c:v", "libtheora", "-c:a", "libvorbis"] },
    "video/x-ms-wmv": { ext: "wmv", args: ["-c:v", "wmv2", "-c:a", "wmav2"] },
    "audio/mpeg": { ext: "mp3", args: ["-vn", "-c:a", "libmp3lame", "-b:a", "192k"] },
    "audio/wav": { ext: "wav", args: ["-vn", "-c:a", "pcm_s16le"] },
    "audio/flac": { ext: "flac", args: ["-vn", "-c:a", "flac"] },
    "audio/ogg": { ext: "ogg", args: ["-vn", "-c:a", "libvorbis"] },
    "audio/mp4": { ext: "m4a", args: ["-vn", "-c:a", "aac", "-b:a", "192k"] },
    "audio/aac": { ext: "aac", args: ["-vn", "-c:a", "aac"] },
    "audio/x-ms-wma": { ext: "wma", args: ["-vn", "-c:a", "wmav2"] },
    "audio/x-aiff": { ext: "aiff", args: ["-vn", "-c:a", "pcm_s16be"] },
    "audio/opus": { ext: "opus", args: ["-vn", "-c:a", "libopus"] },
    "image/tiff": { ext: "tiff", args: ["-frames:v", "1"] },
    "image/bmp": { ext: "bmp", args: ["-frames:v", "1"] },
    "image/x-icon": { ext: "ico", args: ["-frames:v", "1"] },
    "image/jpeg": { ext: "jpg", args: ["-frames:v", "1", "-q:v", "2"] },
    "image/png": { ext: "png", args: ["-frames:v", "1"] },
    "image/webp": { ext: "webp", args: ["-frames:v", "1"] },
    "image/avif": { ext: "avif", args: ["-frames:v", "1"] },
  };
  return map[mime] ?? { ext: "mp4", args: [] };
}

function inputName(file: File): string {
  const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
  return `input.${ext}`;
}

/** 执行转换 —— 全部在浏览器内，文件不上传 */
export async function ffmpegConvert({ file, toMime, onProgress }: ConvertInput): Promise<{ blob: Blob; filename: string }> {
  const ffmpeg = await loadFFmpeg(onProgress);
  const { fetchFile } = await import("@ffmpeg/util");
  const { ext, args } = mimeToArgs(toMime);
  const inName = inputName(file);
  const outName = `output.${ext}`;

  try {
    await ffmpeg.writeFile(inName, await fetchFile(file));
    onProgress?.(10);
    const code = await ffmpeg.exec(["-i", inName, ...args, outName]);
    if (code !== 0 && code !== undefined) {
      throw new Error(`ffmpeg exited with code ${code}. The codec may not be available in this browser build.`);
    }
    const data = await ffmpeg.readFile(outName);
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer);
    return {
      blob: new Blob([bytes as BlobPart], { type: toMime }),
      filename: `${file.name.replace(/\.[^.]+$/, "")}.${ext}`,
    };
  } finally {
    // 清理虚拟文件系统，避免大文件驻留内存
    try { await ffmpeg.deleteFile(inName); } catch { /* ignore */ }
    try { await ffmpeg.deleteFile(outName); } catch { /* ignore */ }
  }
}

export interface FfmpegRunInput {
  /** Written to the virtual FS as in0.<ext>, in1.<ext> … and passed as -i in order. */
  files: File[];
  /**
   * Extra files written verbatim before the run. `data` wins over `text`, which
   * is how the animated-WebP frame sequence gets its fr000.png … frames in
   * without going through `files` (that path auto-adds -i arguments).
   */
  extraInputs?: { name: string; text?: string; data?: Uint8Array }[];
  /** Everything between the -i arguments and the output file name. */
  args: string[];
  /** Name of the file ffmpeg writes, e.g. "out.webp". */
  outName: string;
  outMime: string;
  onProgress?: (pct: number) => void;
}

/**
 * Run an arbitrary ffmpeg command line (B3).
 *
 * Additive export: `ffmpegConvert` / `mimeToArgs` are untouched and keep serving
 * the universal converter. This one exists because the animated image tools need
 * codec and filter arguments (`libwebp_anim`, the palettegen/paletteuse chain,
 * concat demuxing) that the fixed MIME table cannot express.
 *
 * Shares the single `loadFFmpeg()` instance, so a page that already ran a
 * conversion does not download the 6.9 MB core again.
 */
export async function ffmpegRun(input: FfmpegRunInput): Promise<{ blob: Blob; filename: string }> {
  const ffmpeg = await loadFFmpeg(input.onProgress);
  const { fetchFile } = await import("@ffmpeg/util");
  const written: string[] = [];
  const handler = ({ progress }: { progress: number }) => {
    input.onProgress?.(Math.max(0, Math.min(100, Math.round(progress * 100))));
  };

  try {
    for (let index = 0; index < input.files.length; index += 1) {
      const file = input.files[index];
      const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
      const name = `in${index}.${ext}`;
      await ffmpeg.writeFile(name, await fetchFile(file));
      written.push(name);
    }
    for (const extra of input.extraInputs ?? []) {
      const bytes = extra.data ?? new TextEncoder().encode(extra.text ?? "");
      await ffmpeg.writeFile(extra.name, bytes);
      written.push(extra.name);
    }

    ffmpeg.on?.("progress", handler);
    const inputs = input.files.map((_, index) => {
      const ext = input.files[index].name.split(".").pop()?.toLowerCase() || "bin";
      return ["-i", `in${index}.${ext}`];
    }).flat();

    const code = await ffmpeg.exec([...inputs, ...input.args, input.outName]);
    if (code !== 0 && code !== undefined) {
      throw new Error(
        `ffmpeg exited with code ${code}. This build may not include the codec or filter the conversion needs.`
      );
    }

    const data = await ffmpeg.readFile(input.outName);
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer);
    if (bytes.length === 0) throw new Error("ffmpeg produced an empty file.");

    const base = input.files[0]?.name.replace(/\.[^.]+$/, "") || "output";
    return {
      blob: new Blob([bytes as BlobPart], { type: input.outMime }),
      filename: `${base}${input.outName.startsWith("out.") ? input.outName.slice(3) : `-${input.outName}`}`,
    };
  } finally {
    ffmpeg.off?.("progress", handler);
    for (const name of written) {
      try { await ffmpeg.deleteFile(name); } catch { /* ignore */ }
    }
    try { await ffmpeg.deleteFile(input.outName); } catch { /* ignore */ }
  }
}

export const ffmpegEngine: EngineId = "ffmpeg-wasm";
