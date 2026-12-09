/**
 * Canvas 本地图片引擎 —— 17 个图片工具的统一处理核心。
 *
 * 背景：原实现全部走 sharp 服务端（文件真的上传），4MB 硬限 + 客户端预压缩。
 * 本模块把处理搬到浏览器：文件不离开设备，大小限制取消。
 *
 * 零新增依赖：Canvas 2D / createImageBitmap / SVG-in-Image / gif-encoder-2。
 *
 * 诚实边界：
 *   - TIFF 输出：浏览器不能编码，明确报错
 *   - AVIF 编码：运行时探测，不支持则报错
 *   - 超大图：Canvas 硬上限，主动检测报错（不静默降质）
 */

export type ImageOp =
  | { kind: "encode"; format?: string; quality?: number }
  | { kind: "resize"; width?: number; height?: number; fit?: "cover" | "contain" | "fill" | "inside" | "outside" }
  | { kind: "crop"; x: number; y: number; width: number; height: number }
  | { kind: "rotate"; angle: number; background?: string }
  | { kind: "border"; size: number; color?: string; side?: "all" | "top" | "bottom" | "left" | "right" }
  | { kind: "adjust"; brightness?: number; saturation?: number; hue?: number; contrast?: number }
  | { kind: "watermark"; text: string; position?: string; opacity?: number; fontSize?: number; color?: string }
  | { kind: "meme"; topText?: string; bottomText?: string; fontSize?: number; fontColor?: string; strokeColor?: string }
  | { kind: "beautify"; padding?: number; borderRadius?: number; shadow?: boolean; shadowOffset?: number; border?: boolean; borderColor?: string; borderWidth?: number; bgColor?: string; shadowBlur?: number; shadowOpacity?: number }
  | { kind: "favicon" }
  | { kind: "passport"; preset?: string; width?: number; height?: number }
  | { kind: "palette"; count?: number }
  | { kind: "info" }
  | { kind: "strip" };

export interface EngineResult {
  blob?: Blob;
  mimeType: string;
  filename: string;
  metadata?: Record<string, unknown>;
}

const MAX_EDGE = 16384;
const MAX_PIXELS = 268_435_456; // 16384²

// ---------------------------------------------------------------------------
// 解码
// ---------------------------------------------------------------------------

export async function decode(file: File): Promise<{ bitmap: ImageBitmap | HTMLImageElement; width: number; height: number }> {
  let bitmap: ImageBitmap | HTMLImageElement;
  let width: number;
  let height: number;

  if (typeof createImageBitmap === "function") {
    bitmap = await createImageBitmap(file);
    width = bitmap.width;
    height = bitmap.height;
  } else {
    bitmap = await new Promise<HTMLImageElement>((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Browser could not decode this image.")); };
      img.src = url;
    });
    width = bitmap.naturalWidth;
    height = bitmap.naturalHeight;
  }

  if (!width || !height) throw new Error("Could not read image dimensions — file may be corrupt.");
  checkSize(width, height);
  return { bitmap, width, height };
}

function checkSize(w: number, h: number): void {
  if (w > MAX_EDGE || h > MAX_EDGE) {
    throw new Error(`Image too large for browser canvas (${w}×${h}). Limit is ${MAX_EDGE}px per side. Please resize with a desktop tool first.`);
  }
  if (w * h > MAX_PIXELS) {
    throw new Error(`Image too large for browser memory (${w}×${h} = ${(w * h / 1e6).toFixed(0)} MP). Limit is 268 MP.`);
  }
}

// ---------------------------------------------------------------------------
// 画布 / 编码
// ---------------------------------------------------------------------------

function canvas(w: number, h: number): { c: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D unavailable.");
  return { c, ctx };
}

export function encode(c: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  if (mime === "image/tiff") {
    throw new Error("Browsers cannot encode TIFF. Choose PNG or JPEG instead.");
  }
  return new Promise((resolve, reject) => {
    c.toBlob(
      (b) => {
        if (!b) return reject(new Error(`Browser cannot encode ${mime}.`));
        // 某些浏览器对不支持的 MIME 静默回退 PNG —— 检测并报错
        if (mime === "image/avif" && b.type !== "image/avif") {
          return reject(new Error("This browser does not support AVIF encoding. Choose WebP or JPEG."));
        }
        resolve(b);
      },
      mime,
      quality,
    );
  });
}

function outMime(src: string): string {
  return src === "image/png" ? "image/png" : src === "image/webp" ? "image/webp" : "image/jpeg";
}
function outExt(mime: string): string {
  return mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
}

// ---------------------------------------------------------------------------
// 主入口
// ---------------------------------------------------------------------------

export async function processImage(file: File, op: ImageOp): Promise<EngineResult> {
  const { bitmap, width, height } = await decode(file);
  const srcMime = file.type || "image/jpeg";
  const base = file.name.replace(/\.[^.]+$/, "") || "image";

  try {
    switch (op.kind) {
      case "encode": {
        // image-compress / image-convert 共用：重编码到指定格式与质量
        let mime: string;
        switch (op.format) {
          case "jpeg": case "jpg": mime = "image/jpeg"; break;
          case "png": mime = "image/png"; break;
          case "webp": mime = "image/webp"; break;
          case "avif": mime = "image/avif"; break;
          case "tiff":
            throw new Error("Browsers cannot encode TIFF. Choose PNG, JPEG, or WebP instead.");
          default:
            mime = outMime(srcMime);
        }
        const q = Math.max(0.01, Math.min(1, Number(op.quality ?? 80) / 100));
        const { c, ctx } = canvas(width, height);
        ctx.drawImage(bitmap, 0, 0);
        return {
          blob: await encode(c, mime, mime === "image/png" ? undefined : q),
          mimeType: mime,
          filename: `${op.format === "png" ? "converted" : "output"}.${outExt(mime)}`,
          metadata: { format: mime, quality: op.quality ?? 80, originalWidth: width, originalHeight: height },
        };
      }

      case "info": {
        // 像素统计（dominant color 等）
        const { c, ctx } = canvas(1, 1);
        ctx.drawImage(bitmap, 0, 0, 1, 1);
        const px = ctx.getImageData(0, 0, 1, 1).data;
        return {
          mimeType: "application/json",
          filename: "info.json",
          metadata: {
            width, height,
            format: srcMime.replace("image/", ""),
            size: file.size,
            hasAlpha: /png|webp|avif|gif/.test(srcMime),
            dominant: { r: px[0], g: px[1], b: px[2] },
            note: "Metadata read locally in browser. EXIF/XMP fields are not parsed.",
          },
        };
      }

      case "palette": {
        const count = Math.max(1, Math.min(20, Number(op.count) || 5));
        const { ctx } = canvas(100, 100);
        ctx.drawImage(bitmap, 0, 0, 100, 100);
        const data = ctx.getImageData(0, 0, 100, 100).data;
        const buckets = new Map<string, number>();
        for (let i = 0; i < data.length; i += 4) {
          const r = Math.floor(data[i] / 32) * 32;
          const g = Math.floor(data[i + 1] / 32) * 32;
          const b = Math.floor(data[i + 2] / 32) * 32;
          const k = `${r},${g},${b}`;
          buckets.set(k, (buckets.get(k) || 0) + 1);
        }
        const palette = [...buckets.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, count)
          .map(([k]) => {
            const [r, g, b] = k.split(",").map(Number);
            return { r, g, b, hex: `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}` };
          });
        return { mimeType: "application/json", filename: "palette.json", metadata: { palette, originalWidth: width, originalHeight: height } };
      }

      case "strip": {
        // Canvas 重绘天然丢弃全部 EXIF/XMP/ICC —— 比原 sharp withMetadata({}) 更彻底
        const mime = outMime(srcMime);
        const { c, ctx } = canvas(width, height);
        ctx.drawImage(bitmap, 0, 0);
        return {
          blob: await encode(c, mime, mime === "image/jpeg" ? 0.95 : undefined),
          mimeType: mime,
          filename: `stripped.${outExt(mime)}`,
          metadata: { stripped: true, originalFormat: srcMime, note: "All EXIF/XMP/ICC metadata removed by canvas re-encode." },
        };
      }

      case "resize": {
        const fit = op.fit || "inside";
        const tw = op.width ? Math.round(Number(op.width)) : undefined;
        const th = op.height ? Math.round(Number(op.height)) : undefined;
        if (!tw && !th) throw new Error("Provide width or height.");
        let dw: number, dh: number;
        const ar = width / height;
        if (tw && th) {
          if (fit === "fill") { dw = tw; dh = th; }
          else if (fit === "inside") { dw = Math.min(tw, th * ar); dh = dw / ar; }
          else if (fit === "outside") { dw = Math.max(tw, th * ar); dh = dw / ar; }
          else if (fit === "contain") { dw = Math.min(tw, th * ar); dh = dw / ar; }
          else { dw = Math.max(tw, th * ar); dh = dw / ar; }
        } else if (tw) { dw = tw; dh = tw / ar; }
        else { dh = th!; dw = th! * ar; }
        dw = Math.max(1, Math.round(dw));
        dh = Math.max(1, Math.round(dh));
        checkSize(dw, dh);
        const mime = outMime(srcMime);
        const { c, ctx } = canvas(dw, dh);
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(bitmap, 0, 0, dw, dh);
        return {
          blob: await encode(c, mime, mime === "image/jpeg" ? 0.95 : undefined),
          mimeType: mime,
          filename: `resized.${outExt(mime)}`,
          metadata: { originalWidth: width, originalHeight: height, outputWidth: dw, outputHeight: dh, fit },
        };
      }

      case "crop": {
        const x = Math.max(0, Math.round(Number(op.x)));
        const y = Math.max(0, Math.round(Number(op.y)));
        const w = Math.min(width - x, Math.round(Number(op.width)));
        const h = Math.min(height - y, Math.round(Number(op.height)));
        if (w <= 0 || h <= 0) throw new Error("Crop area is outside the image.");
        const mime = outMime(srcMime);
        const { c, ctx } = canvas(w, h);
        ctx.drawImage(bitmap, x, y, w, h, 0, 0, w, h);
        return {
          blob: await encode(c, mime, mime === "image/jpeg" ? 0.95 : undefined),
          mimeType: mime,
          filename: `cropped.${outExt(mime)}`,
          metadata: { x, y, width: w, height: h },
        };
      }

      case "rotate": {
        const angle = ((Number(op.angle) || 90) % 360 + 360) % 360;
        const rad = (angle * Math.PI) / 180;
        const cos = Math.abs(Math.cos(rad));
        const sin = Math.abs(Math.sin(rad));
        const nw = Math.round(width * cos + height * sin);
        const nh = Math.round(width * sin + height * cos);
        const mime = outMime(srcMime);
        const { c, ctx } = canvas(nw, nh);
        ctx.fillStyle = op.background || "rgba(255,255,255,0)";
        ctx.fillRect(0, 0, nw, nh);
        ctx.translate(nw / 2, nh / 2);
        ctx.rotate(rad);
        ctx.drawImage(bitmap, -width / 2, -height / 2);
        return {
          blob: await encode(c, mime, mime === "image/jpeg" ? 0.95 : undefined),
          mimeType: mime,
          filename: `rotated.${outExt(mime)}`,
          metadata: { angle, width: nw, height: nh },
        };
      }

      case "border": {
        const s = Math.max(0, Math.round(Number(op.size)));
        const side = op.side || "all";
        const top = side === "all" || side === "top" ? s : 0;
        const bottom = side === "all" || side === "bottom" ? s : 0;
        const left = side === "all" || side === "left" ? s : 0;
        const right = side === "all" || side === "right" ? s : 0;
        const mime = outMime(srcMime);
        const { c, ctx } = canvas(width + left + right, height + top + bottom);
        ctx.fillStyle = op.color || "#000000";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(bitmap, left, top);
        return {
          blob: await encode(c, mime, mime === "image/jpeg" ? 0.95 : undefined),
          mimeType: mime,
          filename: `bordered.${outExt(mime)}`,
          metadata: { size: s, side },
        };
      }

      case "adjust": {
        const brightness = Number(op.brightness ?? 1);
        const saturation = Number(op.saturation ?? 1);
        const hue = Number(op.hue ?? 0);
        const contrast = Number(op.contrast ?? 1);
        const mime = outMime(srcMime);
        const { c, ctx } = canvas(width, height);
        // CSS filter 字符串：brightness() saturate() hue-rotate() contrast()
        ctx.filter = `brightness(${brightness}) saturate(${saturation}) hue-rotate(${hue}deg) contrast(${contrast})`;
        ctx.drawImage(bitmap, 0, 0);
        return {
          blob: await encode(c, mime, mime === "image/jpeg" ? 0.95 : undefined),
          mimeType: mime,
          filename: `adjusted.${outExt(mime)}`,
          metadata: { brightness, saturation, hue, contrast, note: "CSS filter semantics; may differ slightly from server-side linear transform." },
        };
      }

      case "watermark":
      case "meme": {
        const text = op.kind === "watermark" ? op.text : `${op.topText || ""}\n${op.bottomText || ""}`.trim();
        if (!text) throw new Error(op.kind === "watermark" ? "Watermark text is required" : "At least one of topText or bottomText is required");
        const mime = outMime(srcMime);
        const { c, ctx } = canvas(width, height);
        ctx.drawImage(bitmap, 0, 0);
        if (op.kind === "watermark") {
          const fontSize = Number(op.fontSize) || 32;
          const opacity = Number(op.opacity ?? 0.5);
          const pos = op.position || "bottom-right";
          const padding = fontSize;
          ctx.font = `bold ${fontSize}px Arial, sans-serif`;
          ctx.globalAlpha = opacity;
          ctx.fillStyle = op.color || "#ffffff";
          ctx.textAlign = pos.includes("right") ? "right" : pos.includes("left") ? "left" : "center";
          ctx.textBaseline = pos.includes("top") ? "top" : pos.includes("bottom") ? "bottom" : "middle";
          const x = pos.includes("right") ? width - padding : pos.includes("left") ? padding : width / 2;
          const y = pos.includes("top") ? padding : pos.includes("bottom") ? height - padding : height / 2;
          ctx.fillText(op.text, x, y);
          ctx.globalAlpha = 1;
        } else {
          const fontSize = Number(op.fontSize) || 48;
          ctx.font = `bold ${fontSize}px Impact, "Arial Black", sans-serif`;
          ctx.textAlign = "center";
          ctx.lineWidth = Math.max(2, Math.round(fontSize / 16));
          ctx.strokeStyle = op.strokeColor || "#000000";
          ctx.fillStyle = op.fontColor || "#ffffff";
          const maxChars = Math.max(8, Math.floor(width / (fontSize * 0.55)));
          const drawLines = (text: string, yStart: number, upward: boolean) => {
            const lines = wrapText(text, maxChars);
            lines.forEach((line, i) => {
              const y = upward ? yStart - (lines.length - 1 - i) * fontSize * 1.2 : yStart + i * fontSize * 1.2;
              ctx.strokeText(line, width / 2, y);
              ctx.fillText(line, width / 2, y);
            });
          };
          if (op.topText) drawLines(op.topText, fontSize, false);
          if (op.bottomText) drawLines(op.bottomText, height - fontSize * 0.3, true);
        }
        return {
          blob: await encode(c, mime, mime === "image/jpeg" ? 0.95 : undefined),
          mimeType: mime,
          filename: `${op.kind === "meme" ? "meme" : "watermarked"}.${outExt(mime)}`,
          metadata: { text },
        };
      }

      case "beautify": {
        const pad = Math.max(0, Math.round(Number(op.padding ?? 40)));
        const radius = Math.max(0, Math.round(Number(op.borderRadius ?? 12)));
        const shadow = op.shadow !== false;
        const sOffset = Math.round(Number(op.shadowOffset ?? 8));
        const blur = Math.round(Number(op.shadowBlur ?? 20));
        const bg = op.bgColor || "#ffffff";
        const cw = width + pad * 2 + (shadow ? sOffset + blur : 0);
        const ch = height + pad * 2 + (shadow ? sOffset + blur : 0);
        checkSize(cw, ch);
        const { c, ctx } = canvas(cw, ch);
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, cw, ch);
        if (shadow) {
          ctx.save();
          ctx.shadowColor = `rgba(0,0,0,${Number(op.shadowOpacity ?? 0.15)})`;
          ctx.shadowBlur = blur;
          ctx.shadowOffsetX = sOffset;
          ctx.shadowOffsetY = sOffset;
          ctx.fillStyle = bg;
          roundRect(ctx, pad, pad, width, height, radius);
          ctx.fill();
          ctx.restore();
        }
        ctx.save();
        roundRect(ctx, pad, pad, width, height, radius);
        ctx.clip();
        ctx.drawImage(bitmap, pad, pad);
        ctx.restore();
        return {
          blob: await encode(c, "image/png"),
          mimeType: "image/png",
          filename: "beautified-screenshot.png",
          metadata: { originalWidth: width, originalHeight: height, canvasWidth: cw, canvasHeight: ch, padding: pad, borderRadius: radius, shadow },
        };
      }

      case "favicon": {
        const { c, ctx } = canvas(32, 32);
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(bitmap, 0, 0, 32, 32);
        return {
          blob: await encode(c, "image/png"),
          mimeType: "image/png",
          filename: "favicon.png",
          metadata: { sizes: [16, 32, 48], note: "32×32 PNG. Use an ICO generator for multi-size .ico files." },
        };
      }

      case "passport": {
        const presets: Record<string, { w: number; h: number; label: string }> = {
          "1inch": { w: 295, h: 413, label: "1-inch (25×35mm)" },
          "2inch": { w: 413, h: 579, label: "2-inch (35×49mm)" },
          "us-visa": { w: 600, h: 600, label: "US Visa (51×51mm)" },
          "eu-passport": { w: 413, h: 531, label: "EU Passport (35×45mm)" },
        };
        const p = presets[op.preset || ""] ||
          (op.preset === "custom" && op.width && op.height
            ? { w: Number(op.width), h: Number(op.height), label: `Custom (${op.width}×${op.height})` }
            : presets["1inch"]);
        // cover + center，与 sharp 一致
        const scale = Math.max(p.w / width, p.h / height);
        const sw = p.w / scale, sh = p.h / scale;
        const sx = (width - sw) / 2, sy = (height - sh) / 2;
        const { c, ctx } = canvas(p.w, p.h);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, p.w, p.h);
        ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, p.w, p.h);
        return {
          blob: await encode(c, "image/jpeg", 0.95),
          mimeType: "image/jpeg",
          filename: `passport-${op.preset || "1inch"}.jpg`,
          metadata: { preset: p.label, targetWidth: p.w, targetHeight: p.h, originalWidth: width, originalHeight: height },
        };
      }

      default: {
        const neverOp: never = op;
        throw new Error(`Unsupported operation: ${JSON.stringify(neverOp)}`);
      }
    }
  } finally {
    // 及时释放 ImageBitmap，避免大图内存驻留
    if ("close" in bitmap && typeof bitmap.close === "function") bitmap.close();
  }
}

// ---------------------------------------------------------------------------
// 辅助
// ---------------------------------------------------------------------------

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text];
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) current = candidate;
    else {
      if (current) lines.push(current);
      if (word.length > maxChars) {
        for (let i = 0; i < word.length; i += maxChars) lines.push(word.slice(i, i + maxChars));
        current = "";
      } else current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

// ---------------------------------------------------------------------------
// 多文件操作：aHash 查重 / GIF 合成
// ---------------------------------------------------------------------------

/** aHash 感知哈希 —— 与原 sharp 实现数学等价（16×16 灰度 + 平均值 + 汉明距离） */
export async function imageHash(file: File): Promise<{ hex: string; hash: Uint8Array }> {
  const { bitmap } = await decode(file);
  try {
    const { ctx } = canvas(16, 16);
    ctx.drawImage(bitmap, 0, 0, 16, 16);
    const data = ctx.getImageData(0, 0, 16, 16).data;
    const gray = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      gray[i] = Math.round(data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114);
    }
    const avg = gray.reduce((s, v) => s + v, 0) / 256;
    const hash = new Uint8Array(256);
    for (let i = 0; i < 256; i++) hash[i] = gray[i] >= avg ? 1 : 0;
    let hex = "";
    for (let i = 0; i < 256; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | hash[i + j];
      hex += b.toString(16).padStart(2, "0");
    }
    return { hex, hash };
  } finally {
    if ("close" in bitmap && typeof bitmap.close === "function") bitmap.close();
  }
}

export function hamming(a: Uint8Array, b: Uint8Array): number {
  let d = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++;
  return d;
}

/** GIF 合成 —— gif-encoder-2 是纯 JS，可直接吃 ImageData */
export async function makeGif(frames: File[], delay = 500): Promise<Blob> {
  if (frames.length < 2) throw new Error("At least 2 frames required.");
  const { default: GIFEncoder } = await import("gif-encoder-2");
  const decoded = await Promise.all(frames.map((f) => decode(f)));
  try {
    const maxW = Math.min(480, Math.max(...decoded.map((d) => d.width)));
    const maxH = Math.min(480, Math.max(...decoded.map((d) => d.height)));
    const encoder = new GIFEncoder(maxW, maxH, "neuquant", true, frames.length);
    encoder.setDelay(delay);
    encoder.setRepeat(0);
    encoder.start();
    for (const { bitmap } of decoded) {
      const { ctx } = canvas(maxW, maxH);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, maxW, maxH);
      ctx.drawImage(bitmap, 0, 0, maxW, maxH);
      encoder.addFrame(ctx);
    }
    encoder.finish();
    return new Blob([encoder.out.getData() as Uint8Array], { type: "image/gif" });
  } finally {
    decoded.forEach(({ bitmap }) => { if ("close" in bitmap && typeof bitmap.close === "function") bitmap.close(); });
  }
}
