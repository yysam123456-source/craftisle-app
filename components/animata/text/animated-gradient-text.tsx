import { cn } from "@/lib/utils";

export default function AnimatedGradientText({
  className,
  children,
}: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    // 2026-12-28：由 <div> 改为 <span>。该组件被嵌在 <h1> 内，div 属 flow content，
    // 放在 h1 里是非法嵌套，浏览器会自行修正 DOM，并把首屏最大文本块的绘制推迟
    // （首页移动端 LCP 9.4s 的可疑成因之一）。span + inline-block 语义合法、渲染一致。
    <span
      className={cn(
        "inline-block bg-size animate-bg-position bg-linear-to-r from-blue-600 from-30% via-violet-600 via-50% to-cyan-500 to-80% bg-size-[200%_auto] bg-clip-text text-transparent",
        className,
      )}
    >
      {children}
    </span>
  );
}
