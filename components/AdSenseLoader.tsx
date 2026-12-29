'use client';

import { useEffect, useState } from 'react';
import { ADSENSE_CLIENT_ID, isAdsenseEnabled } from '@/lib/config/ads';

/**
 * client id 未配置时不要加载 AdSense 脚本：跨域请求 + 解析一个用不上的
 * 400KB 级脚本，只会吃主线程（RUM INP p75 = 480ms）。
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
 * Client component that dynamically loads Google AdSense script
 * based on centralized config (craftisle-configs).
 */
export function AdSenseLoader() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (!ADS_CONFIGURED) return;
    let alive = true;
    isAdsenseEnabled().then((v) => {
      if (alive) setEnabled(v);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    // COOP/COEP 隔离页：跨域广告脚本会被 COEP 拦截，且他本身也不该出现在工具操作页
    if (typeof window !== 'undefined' && window.location.pathname === '/tools/universal-converter') return;
    if (!enabled || typeof window === 'undefined') return;
    // 2026-12-29：原来在 hydration 后立刻 append，和首屏 hydration 抢主线程。
    // 挪到空闲时段，脚本晚 1 秒对收入无影响，对 INP 差别明显。
    return whenIdle(() => {
      if (document.querySelector('script[src*="adsbygoogle"]')) return;
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT_ID}`;
      script.crossOrigin = 'anonymous';
      document.head.appendChild(script);
    });
  }, [enabled]);

  return null;
}
