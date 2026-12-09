'use client';

import { useEffect, useState } from 'react';
import { isAdsenseEnabled } from '@/lib/config/ads';

const ADSENSE_CLIENT_ID = 'ca-pub-XXXXXXXXXX'; // Replace with actual client ID

/**
 * Client component that dynamically loads Google AdSense script
 * based on centralized config (craftisle-configs).
 */
export function AdSenseLoader() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    isAdsenseEnabled().then(setEnabled);
  }, []);

  useEffect(() => {
    // COOP/COEP 隔离页：跨域广告脚本会被 COEP 拦截，且他本身也不该出现在工具操作页
    if (typeof window !== 'undefined' && window.location.pathname === '/tools/universal-converter') return;
    if (enabled && typeof window !== 'undefined' && !document.querySelector('script[src*="adsbygoogle"]')) {
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT_ID}`;
      script.crossOrigin = 'anonymous';
      document.head.appendChild(script);
    }
  }, [enabled]);

  return null;
}
