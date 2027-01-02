import type { Metadata, Viewport } from "next";
import "@/styles/globals.css";
import { fontGeist, fontHeading, fontSans, fontUrban } from "@/assets/fonts";

import { SessionProvider } from "next-auth/react";
import { ThemeProvider } from "next-themes";

import { cn } from "@/lib/utils";
import { Toaster } from "@/components/ui/sonner";
import { Analytics } from "@/components/analytics";
import { WebVitalsReporter } from "@/components/analytics/web-vitals-reporter";
import { AiReferralReporter } from "@/components/analytics/ai-referral-reporter";
import CookieConsent from "@/components/cookie-consent";
import ModalProvider from "@/components/modals/providers";
import { ServiceWorkerRegistration } from "@/components/sw-registration";
import { AdLoader } from "@/components/AdLoader";
import { AdSenseLoader } from "@/components/AdSenseLoader";
import { FileStoreProvider } from "@/lib/file-store/context";
import { GlobalPasteHandler } from "@/lib/file-store/global-paste";
import { CommandPalette } from "@/components/command-palette";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export const metadata: Metadata = {
  title: {
    default: "Craftisle — Free Online Tools & Software Directory",
    template: "%s | Craftisle",
  },
  description: "Craftisle is your ultimate island for creative tools and free software directory. 100+ free online tools, no signup required.",
  icons: {
    icon: [
      { url: "/favicon.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.png",
    apple: "/apple-touch-icon.png",
  },
  // ── GEO: E-E-A-T 信号 ─────────────────────────────────────────
  authors: [{ name: "Craftisle Team", url: "https://craftisle.com/about" }],
  creator: "Craftisle Team",
  publisher: "Craftisle",
  metadataBase: new URL("https://craftisle.com"),
  // 2026-12-21 GSC 修复：这里原本写死 alternates.canonical = 首页。
  // Next 的 metadata 会被子路由**继承**，导致任何没自带 canonical 的页面
  // （实测 /guides、/compare）对外输出「canonical = 首页」，被 GSC 判成
  // 「重复网页，Google 选择的规范网页与用户指定的不同」。
  // 首页自己的 canonical 已移到 app/(marketing)/page.tsx 的 generateMetadata。
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://craftisle.com",
    siteName: "Craftisle",
    title: "Craftisle — Free Online Tools & Software Directory",
    description: "Craftisle is your ultimate island for creative tools and free software directory. 100+ free online tools.",
    images: ["https://craftisle.com/og-image.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Craftisle — Free Online Tools & Software Directory",
    description: "Craftisle is your ultimate island for creative tools and free software directory.",
    images: ["https://craftisle.com/og-image.png"],
    creator: "@craftisle",
  },
};

interface RootLayoutProps {
  children: React.ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* PWA manifest */}
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#6366f1" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        {/* Preconnect critical domains for performance */}
        {/* 2026-12-29：删掉 fonts.googleapis.com / fonts.gstatic.com 两条 preconnect。
            字体全部走 assets/fonts 的 next/font/local（自托管），全站没有任何
            Google Fonts 请求，这两条只会让浏览器在首屏白建两个 TLS 连接。 */}
        {/* 2026-12-29 二次清理：站点未配置 GA4（NEXT_PUBLIC_GA_MEASUREMENT_ID 为空），
            广告 client id 仍是占位符 ca-pub-XXXXXXXXXX，实测首页 HTML 里
            gtag( / googletagmanager / google-analytics 请求均为 0，三条 preconnect
            纯属移动端首屏白建 3 次 DNS+TCP+TLS，直接与主资源抢带宽。
            只保留真正会被请求的 API 域。 */}
        {/* B10（2027-01-03）：移除历史遗留 API 域名的两条死 preconnect / dns-prefetch（无服务、全站无请求）。 */}
        <link rel="alternate" type="application/rss+xml" title="Craftisle Blog RSS" href="/feed.xml" />
        {/* Google Search Console site verification — replace with your actual verification code */}
        {process.env.NEXT_PUBLIC_GSC_VERIFICATION && (
          <meta name="google-site-verification" content={process.env.NEXT_PUBLIC_GSC_VERIFICATION} />
        )}
        {/* Google AdSense：站点验证 meta + 广告脚本静态注入。
            AdSense 审核要求 adbygoogle.js 出现在每个页面 head 中，且爬虫必须能读到；
            动态注入（AdSenseLoader）在审核期不够稳，这里改成静态输出。
            publisher ID 见 public/ads.txt（pub-7190208279679974）。 */}
        {/* Monetag site verification（仅站点校验标记，不加载任何脚本；广告开关一律走中心配置 ads-config.json） */}
        <meta name="monetag" content="95c89403a193eef38bbc05e97d7c067c" />
        <meta name="google-adsense-account" content="ca-pub-7190208279679974" />
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7190208279679974"
          crossOrigin="anonymous"
        />
      </head>
      <body
        className={cn(
          "min-h-screen bg-background font-sans antialiased",
          fontSans.variable,
          fontUrban.variable,
          fontHeading.variable,
          fontGeist.variable,
        )}
      >
        <SessionProvider>
          <ThemeProvider
            attribute="class"
            defaultTheme="light"
            enableSystem={false}
            disableTransitionOnChange
          >
            <FileStoreProvider>
              <GlobalPasteHandler />
              <ModalProvider>{children}</ModalProvider>
              {/* ⌘K：任何页面都能用一句话找到工具（数据在首次打开时才拉） */}
              <CommandPalette />
            </FileStoreProvider>
            <Analytics />
            <WebVitalsReporter />
            <AiReferralReporter />
            <Toaster richColors closeButton />
            {/* Dynamic ad loading via centralized config */}
            <AdLoader />
            <AdSenseLoader />
          </ThemeProvider>
        </SessionProvider>
        <CookieConsent />
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
