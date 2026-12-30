'use client';

import { useEffect } from 'react';
import { ADSENSE_CLIENT_ID } from '@/lib/config/ads';

/**
 * client id 未配置时不要加载 AdSense 脚本。
 */
const ADS_CONFIGURED = !/X{4,}/.test(ADSENSE_CLIENT_ID);

/** 统一走空闲时段，避免与首屏 hydration 抢主线程 */
function whenIdle(fn: () => void): () => void {
  const w = window as any;
  if (typeof w.requestIdleCallback === 'function') {
    const id = w.requestIdleCallback(fn, { timeout: 3000 });
    return () => w.cancelIdleCallback?.(id);
  }
  const t = setTimeout(fn, 1200);
  return () => clearTimeout(t);
}

/**
 * Client component that dynamically loads Google AdSense script.
 *
 * 🔴 2026-12-30：审核期也必须加载 SDK。
 * 远程配置（craftisle-configs）当前是全站关闭，此前这里用 isAdsenseEnabled()
 * 做门控 → enabled 恒为 false → 页面里根本没有 adsbygoogle.js，AdSense 审核
 * 抓不到代码会判定“未在网站上放置广告代码”。现在改为无条件加载 SDK、
 * 但**不 push 任何广告位**：广告位由 ADSENSE_LIVE 单独门控，
 * 加载脚本本身不产生广告请求，也不影响 INP（仍在 idle 阶段挂载）。
 */
export function AdSenseLoader() {
  useEffect(() => {
    if (!ADS_CONFIGURED || typeof window === 'undefined') return;
    // COOP/COEP 隔离页：跨域广告脚本会被 COEP 拦截，且它不该出现在工具操作页
    if (window.location.pathname === '/tools/universal-converter') return;
    return whenIdle(() => {
      if (document.querySelector('script[src*="adsbygoogle"]')) return;
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT_ID}`;
      script.crossOrigin = 'anonymous';
      document.head.appendChild(script);
    });
  }, []);

  return null;
}
