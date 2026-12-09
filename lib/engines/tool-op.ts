/**
 * toolId → Canvas ImageOp 映射。
 *
 * 把 UI 层的 params（来自 components/tools/settings/*）翻译成引擎操作。
 * 集中在一处，避免 17 个工具各自散落翻译逻辑。
 */
import type { ImageOp } from "./canvas";

export function toolParamsToOp(toolId: string, params: Record<string, unknown>): ImageOp {
  const n = (k: string, fallback = 0) => Number(params[k] ?? fallback);
  const s = (k: string, fallback = "") => String(params[k] ?? fallback);

  switch (toolId) {
    case "image-resize":
      return { kind: "resize", width: n("width") || undefined, height: n("height") || undefined, fit: (params.fit as "cover" | "contain" | "fill" | "inside" | "outside") || "inside" };
    case "image-crop":
      return { kind: "crop", x: n("x"), y: n("y"), width: n("width"), height: n("height") };
    case "image-rotate":
      return { kind: "rotate", angle: n("angle", 90), background: params.background ? s("background") : undefined };
    case "image-border":
      return { kind: "border", size: n("size", 10), color: s("color", "#000000"), side: (params.side as "all" | "top" | "bottom" | "left" | "right") || "all" };
    case "image-color-adjust":
      return { kind: "adjust", brightness: n("brightness", 1), saturation: n("saturation", 1), hue: n("hue", 0), contrast: n("contrast", 1) };
    case "image-watermark":
      return { kind: "watermark", text: s("text"), position: s("position", "bottom-right"), opacity: n("opacity", 0.5), fontSize: n("fontSize", 32), color: s("color", "#ffffff") };
    case "image-generate-memes":
      return { kind: "meme", topText: params.topText ? s("topText") : undefined, bottomText: params.bottomText ? s("bottomText") : undefined, fontSize: n("fontSize", 48), fontColor: s("fontColor", "#ffffff"), strokeColor: s("strokeColor", "#000000") };
    case "image-beautify-screenshots":
      return {
        kind: "beautify",
        padding: n("padding", 40), borderRadius: n("borderRadius", 12),
        shadow: params.shadow !== false, shadowOffset: n("shadowOffset", 8),
        border: params.border !== false, borderColor: s("borderColor", "#e5e7eb"), borderWidth: n("borderWidth", 1),
        bgColor: s("bgColor", "#ffffff"), shadowBlur: n("shadowBlur", 20), shadowOpacity: n("shadowOpacity", 0.15),
      };
    case "image-favicon":
      return { kind: "favicon" };
    case "image-passport-photo":
      return { kind: "passport", preset: s("preset", "1inch"), width: n("width") || undefined, height: n("height") || undefined };
    case "image-color-palette":
      return { kind: "palette", count: n("count", 5) };
    case "image-info":
      return { kind: "info" };
    case "image-strip-metadata":
      return { kind: "strip" };
    case "image-compress":
      return { kind: "encode", format: params.format ? s("format") : undefined, quality: n("quality", 80) };
    case "image-convert":
      return { kind: "encode", format: s("format", "webp"), quality: 95 };
    default:
      throw new Error(`No local engine mapping for tool: ${toolId}`);
  }
}
