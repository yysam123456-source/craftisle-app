import { cn } from "@/lib/utils";

/**
 * 渐变流动文字
 *
 * 2026-12-29：修线上「首页 H1 中间整块文字隐形」。
 * 旧实现用 bg-linear-to-r / bg-size / bg-size-[200%_auto] / animate-bg-position ——
 * 全是 Tailwind v4 的写法，而本项目是 Tailwind v3.4.6：这些类在 v3 里不存在，
 * 于是「没有背景图 + text-transparent」= 文字被裁成完全透明，只剩占位空白。
 * 现改为：Tailwind v3 稳定类（bg-clip-text + text-transparent）负责裁剪，
 * 渐变与动画走内联 style，不再依赖构建期类名是否被正确生成；
 * keyframes 见 styles/globals.css 的 craftisle-bg-slide。
 */
export default function AnimatedGradientText({
  className,
  children,
}: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    // 2026-12-28：由 <div> 改为 <span>。该组件被嵌在 <h1> 内，div 属 flow content，
    // 放在 h1 里是非法嵌套，浏览器会自行修正 DOM，并把首屏最大文本块的绘制推迟
    // （首页移动端 LCP 9.4s 的可疑成因之一）。span + inline-block 语义合法、渲染一致。
    <span
      className={cn("inline-block bg-clip-text text-transparent", className)}
      style={{
        backgroundImage:
          "linear-gradient(90deg,#2563eb 0%,#2563eb 30%,#7c3aed 50%,#06b6d4 80%,#06b6d4 100%)",
        backgroundSize: "200% auto",
        backgroundPosition: "0% 50%",
        animation: "craftisle-bg-slide 6s ease-in-out infinite alternate",
        WebkitBackgroundClip: "text",
      }}
    >
      {children}
    </span>
  );
}
