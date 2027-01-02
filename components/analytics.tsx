"use client"

import Script from "next/script"
import { useEffect, useState } from "react"
import { trackEvent } from "@/lib/ga-events"

const CONSENT_KEY = "craftisle-cookie-consent"

function hasConsent(): boolean {
  if (typeof window === "undefined") return false
  return localStorage.getItem(CONSENT_KEY) === "accepted"
}

export function Analytics() {
  const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID
  const [consented, setConsented] = useState(false)

  useEffect(() => {
    // Check existing consent
    if (hasConsent()) {
      setConsented(true)
      return
    }
    // Listen for consent event from CookieConsent
    function onAccept() {
      setConsented(true)
    }
    window.addEventListener("cookie-consent-accepted", onAccept)
    return () => window.removeEventListener("cookie-consent-accepted", onAccept)
  }, [])

  // 2027-01-01：GA4 关键事件此前为 0（property 侧没有可标记的行为）。
  // 这里统一补三类真实行为事件，一处监听全站生效，不用逐工具埋点：
  //   file_download —— <a download> 或 blob: 下载（PDF 导出、图片导出、文本下载）
  //   outbound_click —— 指向站外域名的点击（含目录站外链）
  //   contact_click —— mailto: 联系邮箱
  // 仅在本站同意 cookie 后（gtag 已加载）上报，未同意时 trackEvent 自动 no-op。
  useEffect(() => {
    if (!consented) return
    function onClick(e: MouseEvent) {
      const el = e.target as Element | null
      const a = el?.closest?.("a") as HTMLAnchorElement | null
      if (!a) return
      const href = a.getAttribute("href") || ""
      if (!href) return
      if (a.hasAttribute("download") || href.startsWith("blob:")) {
        trackEvent("file_download", {
          file_name: a.getAttribute("download") || a.textContent?.trim().slice(0, 80) || "download",
          link_url: href.startsWith("blob:") ? "blob" : href,
        })
        return
      }
      if (href.startsWith("mailto:")) {
        trackEvent("contact_click", { link_url: href })
        return
      }
      if (/^https?:\/\//.test(href)) {
        try {
          const host = new URL(href).hostname.replace(/^www\./, "")
          if (!host.endsWith("craftisle.com")) {
            trackEvent("outbound_click", { link_url: href, link_domain: host })
          }
        } catch {
          /* ignore malformed URLs */
        }
      }
    }
    document.addEventListener("click", onClick, true)
    return () => document.removeEventListener("click", onClick, true)
  }, [consented])

  return (
    <>
      {/* GA4: only load after consent */}
      {gaId && consented && (
        <>
          <Script
            strategy="afterInteractive"
            src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
          />
          <Script
            id="google-analytics"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                gtag('js', new Date());
                gtag('config', '${gaId}', {
                  page_path: window.location.pathname,
                  anonymize_ip: true,
                });
              `,
            }}
          />
        </>
      )}
      {/* 2026-12-29：站内自建统计改为 lazyOnload。
          原 afterInteractive 会在 hydration 完成立刻拉第三方脚本，与首屏交互抢主线程
          （RUM INP p75 480ms 的可疑成因之一）；lazyOnload 等到浏览器空闲再拉，
          埋点本身是异步上报，晚几百毫秒不影响统计口径。 */}
      <Script
        id="craftisle-first-party"
        strategy="lazyOnload"
        src="https://mw.craftisle.com/t.js"
      />
      {/*
        2026-12-29 移除 @vercel/analytics：站点已整体迁到 Cloudflare Pages，
        它的脚本请求 /_vercel/insights/script.js 在本域恒 404（MIME 为 text/html
        被浏览器拒绝执行），既拿不到数据又给每个页面留一条控制台报错。
        站内统计已由下方 mw.craftisle.com/t.js 承担，GA4 走上面的 consent 分支。
      */}
    </>
  )
}
