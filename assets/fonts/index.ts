import localFont from "next/font/local";

// 2026-12-29：Inter 从整包 TTF 换成 latin 子集 WOFF2。
// 原 Inter-Regular.ttf / Inter-Bold.ttf 是完整 Unicode 字符集（310KB / 316KB），
// 经 CF brotli 后仍各 155KB / 144KB，合计 299KB —— 首页 <link rel="preload" as="font">
// 会强制下载，是移动端 1.4MB 资源总量里的单项最大头（PSI 移动端 LCP 10.1s 的带宽竞争主因）。
// WOFF2 是内建 brotli 的字体容器，再叠加 latin 子集后 23.7KB / 24.4KB，合计 48KB，省 251KB。
// 本站正文是英文（中文页走系统字体），latin 子集覆盖足够。
export const fontSans = localFont({
  src: [
    {
      path: "./Inter-Regular-latin.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./Inter-Bold-latin.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-sans",
  fallback: ["system-ui", "arial"],
  display: "swap",
  preload: true,
});

// Urbanist 替换为本地 Cal Sans（几何无衬线，风格接近）
// 2026-12-29：preload: false —— 全站只有 hero-landing（已无引用）、pricing-cards、
// sign-in-modal 三处用到，首屏根本不需要，没必要在 <head> 里和 Inter 抢带宽。
export const fontUrban = localFont({
  src: "./CalSans-SemiBold.woff2",
  variable: "--font-urban",
  fallback: ["system-ui", "arial"],
  display: "swap",
  preload: false,
});

// Space Grotesk 替代方案：Cal Sans（几何无衬线，风格接近）
// preload 保持 true：全站 11 处 font-heading（卡片标题、bento 网格），首屏可见
export const fontHeading = localFont({
  src: "./CalSans-SemiBold.woff2",
  variable: "--font-heading",
  fallback: ["system-ui", "arial"],
  display: "swap",
  preload: true,
});

// 2026-12-29：preload: false —— Geist 只被 powered.tsx 的 "Powered by" 小标签用到
// （位于首页首屏以下的 FeaturedSites 区块），56.8KB 不该进首屏 preload 队列。
export const fontGeist = localFont({
  src: "./GeistVF.woff2",
  variable: "--font-geist",
  fallback: ["system-ui", "arial"],
  display: "swap",
  preload: false,
});
