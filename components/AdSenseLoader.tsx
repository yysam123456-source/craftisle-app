'use client';

import { useEffect } from 'react';
import { getAdsState } from '@/lib/config/ads';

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
 * 加载 Google AdSense SDK。
 *
 * 🔴 2026-12-30 改版：加载与否由广告开关中心的 adsenseLoader 决定
 * （默认 true，因为 AdSense 审核要求页面能抓到 adsbygoogle.js；
 *   配合 adsense=false 就是「只加载、不上位」的安全审阅态）。
 *   全局 killSwitch=true 时连 SDK 也不加载。
 * 与是否展示广告位（adsense）彻底解耦：加载脚本本身不产生广告请求。
 */
export function AdSenseLoader() {
  useEffect(() => {
    let alive = true;
    let cleanup: (() => void) | undefined;

    getAdsState().then((state) => {
      if (!alive || !state.adsenseLoader) return;
      if (!state.adsenseClientId || /X{4,}/.test(state.adsenseClientId)) return;
      // COOP/COEP 隔离页：跨域广告脚本会被 COEP 拦截，且它不该出现在工具操作页
      if (window.location.pathname === '/tools/universal-converter') return;

      cleanup = whenIdle(() => {
        if (document.querySelector('script[src*="adsbygoogle"]')) return;
        const script = document.createElement('script');
        script.async = true;
        script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${state.adsenseClientId}`;
        script.crossOrigin = 'anonymous';
        document.head.appendChild(script);
      });
    });

    return () => {
      alive = false;
      cleanup?.();
    };
  }, []);

  return null;
}
