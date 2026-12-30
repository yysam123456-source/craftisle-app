"use client";

import { AdSlot as AdSlotBase } from "./AdSlot";

/**
 * 旧版 AdSense 广告位（/directory/* 布局在用，属性名是 slot/format/fullWidth）。
 *
 * 🔴 2026-12-30：生产环境不再直接输出裸 <ins class="adsbygoogle">。
 * 那个写法绕过了广告开关中心，AdSense 未填充时它就是一个空块；directory 布局的
 * 顶部/底部两处因此长期留白。现在统一委托给 components/ads/AdSlot：
 * 同一个中心开关（按 hostname 解析）+ 同一套 data-ad-status="filled" 判定
 * （未填充零高度），配置取不到时 fail-closed 不渲染。
 */
type Format = "auto" | "rectangle" | "horizontal" | "vertical";

const SIZE_MAP: Record<Format, "responsive" | "rectangle" | "leaderboard" | "halfpage"> = {
  auto: "responsive",
  rectangle: "rectangle",
  horizontal: "leaderboard",
  vertical: "halfpage",
};

export default function AdSlot({
  slot,
  format = "auto",
  fullWidth = false,
}: {
  /** AdSense 广告单元 ID */
  slot: string;
  format?: Format;
  fullWidth?: boolean;
}) {
  if (process.env.NODE_ENV !== "production") {
    const dims: Record<Format, string> = {
      auto: "w-full h-24",
      rectangle: "w-72 h-60",
      horizontal: "w-full h-20",
      vertical: "w-40 h-96",
    };
    return (
      <div
        className={`border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center text-gray-400 text-xs ${dims[format] || dims.auto} ${fullWidth ? "w-full" : "mx-auto"}`}
      >
        <span>AdSense · {slot}</span>
      </div>
    );
  }

  return (
    <AdSlotBase
      slotId={slot}
      size={SIZE_MAP[format] || "responsive"}
      className={fullWidth ? "mx-auto" : ""}
      label={slot}
    />
  );
}
