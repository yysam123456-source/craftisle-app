import { toolStyleOf } from "@/lib/tool-style";

/**
 * 站点统一的工具图标。
 *
 * 背景：`toolMeta.icon` 是 emoji（600 条数据都是），而 `/tools` 列表页在 2026-12-27
 * 已切到 lucide + 分类色系（见 `lib/tool-style.ts`）。两套体系并存的结果是
 * 「列表里是彩色图标、点进去是 emoji」，同一个工具在两个页面长得不一样。
 *
 * 这里把 lucide 那套抽成单一入口：任何展示工具的地方都渲染本组件，不再直接
 * 输出 `meta.icon`。emoji 字段仍保留在数据里（结构化数据、分享文案可能用到），
 * 但不再出现在界面上。
 *
 * 两种形态：
 * - `badge`（默认）：渐变底 + 白色图标，用于卡片、页头、列表行首
 * - `plain`：仅图标，用分类主色描线，用于正文内的行内标记
 */

type ToolIconSize = "xs" | "sm" | "md" | "lg";

const BOX: Record<ToolIconSize, string> = {
  xs: "h-7 w-7 rounded-md",
  sm: "h-9 w-9 rounded-lg",
  md: "h-11 w-11 rounded-xl",
  lg: "h-14 w-14 rounded-2xl",
};

const GLYPH: Record<ToolIconSize, number> = { xs: 14, sm: 16, md: 20, lg: 26 };

export function ToolIcon({
  toolId,
  category,
  size = "md",
  variant = "badge",
  className = "",
}: {
  toolId: string;
  /** 工具所属分类（`toolMeta[id].category` 的 label）。省略时落到兜底色系。 */
  category?: string;
  size?: ToolIconSize;
  variant?: "badge" | "plain";
  className?: string;
}) {
  const { from, to, icon: Glyph } = toolStyleOf(toolId, category);

  if (variant === "plain") {
    return (
      <Glyph
        size={GLYPH[size]}
        strokeWidth={2}
        className={`inline-block shrink-0 ${className}`}
        style={{ color: from }}
        aria-hidden
      />
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center text-white shadow-sm ${BOX[size]} ${className}`}
      style={{ backgroundImage: `linear-gradient(135deg, ${from}, ${to})` }}
      aria-hidden
    >
      <Glyph size={GLYPH[size]} strokeWidth={2} />
    </span>
  );
}
