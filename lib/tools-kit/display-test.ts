/**
 * Display and GPU test helpers — the pure half of the device-testing tools.
 *
 * Everything here is deterministic and testable: colour steps for a stuck-pixel
 * sweep, gradient stop lists for a banding check, and formatting of the WebGL
 * strings a browser exposes. The components only paint and read.
 */

export interface ColourStep {
  /** Stable id used as a React key and in the test assertions. */
  id: string;
  /** What the step is for, shown while it fills the screen. */
  label: string;
  /** CSS colour painted full-bleed. */
  hex: string;
}

/**
 * The sweep order matters: dark, light, then the three primaries and their
 * complements. A subpixel that is stuck on or off shows against at least one
 * of these, and pure black/white expose backlight bleed and uniformity.
 */
export const COLOUR_STEPS: readonly ColourStep[] = [
  { id: "black", label: "黑 — 查看亮点与漏光", hex: "#000000" },
  { id: "white", label: "白 — 查看暗点与色斑", hex: "#ffffff" },
  { id: "red", label: "红 — 查红色子像素", hex: "#ff0000" },
  { id: "green", label: "绿 — 查绿色子像素", hex: "#00ff00" },
  { id: "blue", label: "蓝 — 查蓝色子像素", hex: "#0000ff" },
  { id: "cyan", label: "青 — 查红通道缺失", hex: "#00ffff" },
  { id: "magenta", label: "品红 — 查绿通道缺失", hex: "#ff00ff" },
  { id: "yellow", label: "黄 — 查蓝通道缺失", hex: "#ffff00" },
  { id: "gray50", label: "中灰 — 查色温与均匀度", hex: "#808080" },
  { id: "gray25", label: "深灰 — 查暗部均匀度", hex: "#404040" },
];

export function stepAt(index: number): ColourStep {
  const n = COLOUR_STEPS.length;
  const i = ((index % n) + n) % n;
  return COLOUR_STEPS[i];
}

export function nextStepIndex(index: number): number {
  return (index + 1) % COLOUR_STEPS.length;
}

/** `rgb(1, 2, 3)` for a `#rrggbb` string; used by the gradient sampler. */
export function parseHex(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) throw new Error(`not a hex colour: ${hex}`);
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

export function toHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return "#" + [r, g, b].map((v) => clamp(v).toString(16).padStart(2, "0")).join("");
}

/** Linear interpolation between two colours at `t` in 0..1. */
export function mixHex(from: string, to: string, t: number): string {
  const a = parseHex(from);
  const b = parseHex(to);
  const k = Math.max(0, Math.min(1, t));
  return toHex(a.r + (b.r - a.r) * k, a.g + (b.g - a.g) * k, a.b + (b.b - a.b) * k);
}

/**
 * Evenly spaced stops between two colours, inclusive of both ends. A banding
 * check reads this list: the shorter the list, the more visible the steps.
 */
export function gradientStops(from: string, to: string, steps: number): string[] {
  const n = Math.max(2, Math.min(64, Math.round(steps)));
  const out: string[] = [];
  for (let i = 0; i < n; i += 1) out.push(mixHex(from, to, i / (n - 1)));
  return out;
}

/**
 * The largest step in a stop list, in 8-bit levels per channel. This is the
 * number that predicts banding: below 2 the steps are hard to see, above 8 the
 * gradient reads as stripes on a normal monitor.
 */
export function maxChannelJump(stops: readonly string[]): number {
  let worst = 0;
  for (let i = 1; i < stops.length; i += 1) {
    const a = parseHex(stops[i - 1]);
    const b = parseHex(stops[i]);
    worst = Math.max(worst, Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b));
  }
  return worst;
}

export function gradeBanding(jump: number): { grade: "smooth" | "slight" | "visible"; note: string } {
  if (jump <= 2) return { grade: "smooth", note: "步长 ≤ 2 级，正常显示器上看不出分层。" };
  if (jump <= 8) return { grade: "slight", note: "步长 3–8 级，暗部可能隐约可见分层。" };
  return { grade: "visible", note: "步长 > 8 级，会出现明显色带，建议增加级数。" };
}

export interface GlSnapshot {
  vendor: string | null;
  renderer: string | null;
  unmaskedVendor: string | null;
  unmaskedRenderer: string | null;
  /** Values of the limits worth quoting in a bug report. */
  limits: Record<string, number | string | null>;
  extensionsUnavailable?: boolean;
}

const GL_NAME = (value: number | null): string => (value === null ? "不可用" : String(value));

/**
 * A plain-text report. Kept separate from the component so the wording is
 * stable enough for a user to paste into a ticket unchanged.
 */
export function formatGlReport(snap: GlSnapshot): string {
  const limits = Object.entries(snap.limits)
    .map(([k, v]) => `${k}: ${GL_NAME(v as number | null)}`)
    .join("\n");
  const renderer = snap.unmaskedRenderer ?? snap.renderer ?? "不可用";
  const vendor = snap.unmaskedVendor ?? snap.vendor ?? "不可用";
  return [
    `GPU 厂商: ${vendor}`,
    `GPU 型号: ${renderer}`,
    `（浏览器屏蔽型号时上面两行会是通用名，下面是原始值）`,
    `GL_VENDOR: ${snap.vendor ?? "不可用"}`,
    `GL_RENDERER: ${snap.renderer ?? "不可用"}`,
    `WEBGL_debug_renderer_info: ${snap.extensionsUnavailable ? "被浏览器禁用" : "可读"}`,
    "",
    limits,
  ].join("\n");
}

/**
 * Rough hardware tier from limits, not from the name: the name is exactly the
 * field browsers spoof, the numbers are not.
 */
export function inferTier(limits: Record<string, number | string | null>): {
  tier: "low" | "mid" | "high" | "unknown";
  reason: string;
} {
  const tex = limits.MAX_TEXTURE_SIZE;
  const vert = limits.MAX_VERTEX_ATTRIBS;
  const vary = limits.MAX_VARYING_VECTORS;
  if (typeof tex !== "number") return { tier: "unknown", reason: "读不到 MAX_TEXTURE_SIZE。" };
  if (tex >= 16384 && typeof vary === "number" && vary >= 30) {
    return { tier: "high", reason: `纹理 ${tex}px、varying ${String(vary)} 组，属于独显或新一代集显。` };
  }
  if (tex >= 8192) {
    return { tier: "mid", reason: `纹理 ${tex}px、属性 ${String(vert ?? "?")} 个，常见于近年集显。` };
  }
  return { tier: "low", reason: `纹理上限仅 ${tex}px，多为老旧或受限的驱动。` };
}
