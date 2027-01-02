'use client';

import { useEffect, useState } from 'react';
import { isMonetagEnabled } from '@/lib/config/ads';

/** 空闲时段再挂第三方脚本，避免与首屏 hydration 抢主线程 */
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
 * Client component that dynamically loads Monetag Vignette Banner
 * based on centralized config (craftisle-configs).
 */
export function AdLoader() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    let alive = true;
    isMonetagEnabled().then((v) => {
      if (alive) setEnabled(v);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    // COOP/COEP 隔离页：跨域广告脚本会被 COEP 拦截
    if (typeof window !== 'undefined' && window.location.pathname === '/tools/universal-converter') return;
    if (!enabled || typeof window === 'undefined') return;
    // 2026-12-29：改到空闲时段挂载，理由同 AdSenseLoader
    return whenIdle(() => {
      if (document.getElementById('monetag-vignette')) return;
      const script = document.createElement('script');
      script.id = 'monetag-vignette';
      script.src = '/monetag-vignette.js';
      script.async = true;
      document.body.appendChild(script);
    });
  }, [enabled]);

  return null;
}
