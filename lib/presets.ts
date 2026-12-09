/**
 * 官方预设库 —— 每个预设是一个带 URL 参数的工具深链接。
 *
 * 对标 Filee 的「预设库」：套用别人分享的画质、尺寸、命名规则。
 * Web 端天然实现：URL 即预设，零后端、零存储、可分享、SEO 友好。
 */
export interface Preset {
  id: string;
  title: string;
  description: string;
  tool: string;
  params: Record<string, string | number>;
  category: "Social" | "Design" | "Photo" | "Web";
  tags: string[];
}

export const PRESETS: Preset[] = [
  // ── Social ────────────────────────────────────────────────────────
  {
    id: "wechat-cover",
    title: "WeChat Article Cover",
    description: "900×383px cover image for WeChat Official Account articles.",
    tool: "image-resize",
    params: { w: 900, h: 383, fit: "cover" },
    category: "Social",
    tags: ["wechat", "cover", "900x383"],
  },
  {
    id: "xiaohongshu-34",
    title: "Xiaohongshu 3:4 Post",
    description: "1080×1440px portrait post for Xiaohongshu (RED).",
    tool: "image-resize",
    params: { w: 1080, h: 1440, fit: "cover" },
    category: "Social",
    tags: ["xiaohongshu", "red", "portrait", "3:4"],
  },
  {
    id: "instagram-square",
    title: "Instagram Square",
    description: "1080×1080px square post, JPEG quality 85.",
    tool: "image-resize",
    params: { w: 1080, h: 1080, fit: "cover" },
    category: "Social",
    tags: ["instagram", "square", "1080x1080"],
  },
  {
    id: "twitter-card",
    title: "Twitter/X Card",
    description: "1200×675px link preview card (16:9).",
    tool: "image-resize",
    params: { w: 1200, h: 675, fit: "cover" },
    category: "Social",
    tags: ["twitter", "x", "card", "16:9"],
  },

  // ── Design ────────────────────────────────────────────────────────
  {
    id: "web-fast-webp",
    title: "WebImage — WebP q80",
    description: "Compress images to WebP at quality 80 — good balance for web.",
    tool: "image-compress",
    params: { fmt: "webp", q: 80 },
    category: "Design",
    tags: ["webp", "compression", "web"],
  },
  {
    id: "web-max-quality",
    title: "Archive — WebP q95",
    description: "Near-lossless WebP for archival use.",
    tool: "image-compress",
    params: { fmt: "webp", q: 95 },
    category: "Design",
    tags: ["webp", "archive", "quality"],
  },
  {
    id: "thumbnail-150",
    title: "Thumbnail 150×150",
    description: "Small square thumbnail for lists and avatars.",
    tool: "image-resize",
    params: { w: 150, h: 150, fit: "cover" },
    category: "Design",
    tags: ["thumbnail", "avatar", "150x150"],
  },

  // ── Photo ─────────────────────────────────────────────────────────
  {
    id: "passport-1inch",
    title: "1-Inch Photo (25×35mm)",
    description: "Standard 1-inch passport photo at 295×413px.",
    tool: "image-passport-photo",
    params: { preset: "1inch" },
    category: "Photo",
    tags: ["passport", "id-photo", "1inch"],
  },
  {
    id: "passport-2inch",
    title: "2-Inch Photo (35×49mm)",
    description: "Standard 2-inch photo at 413×579px.",
    tool: "image-passport-photo",
    params: { preset: "2inch" },
    category: "Photo",
    tags: ["passport", "id-photo", "2inch"],
  },
  {
    id: "us-visa-photo",
    title: "US Visa Photo (600×600)",
    description: "US visa photo规格 51×51mm at 600×600px.",
    tool: "image-passport-photo",
    params: { preset: "us-visa" },
    category: "Photo",
    tags: ["visa", "usa", "passport", "600x600"],
  },
  {
    id: "eu-passport-photo",
    title: "EU Passport Photo",
    description: "EU passport photo 35×45mm at 413×531px.",
    tool: "image-passport-photo",
    params: { preset: "eu-passport" },
    category: "Photo",
    tags: ["passport", "eu", "id-photo"],
  },

  // ── Web / Dev ─────────────────────────────────────────────────────
  {
    id: "favicon-32",
    title: "Favicon 32×32 PNG",
    description: "Standard 32×32 favicon from any image.",
    tool: "image-favicon",
    params: {},
    category: "Web",
    tags: ["favicon", "icon", "32x32"],
  },
  {
    id: "og-image",
    title: "Open Graph Image",
    description: "1200×630px social share preview image.",
    tool: "image-resize",
    params: { w: 1200, h: 630, fit: "cover" },
    category: "Web",
    tags: ["og", "opengraph", "social-share", "1200x630"],
  },
];

export function presetUrl(preset: Preset): string {
  const qs = new URLSearchParams();
  Object.entries(preset.params).forEach(([k, v]) => qs.set(k, String(v)));
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return `/tools/${preset.tool}${suffix}`;
}
