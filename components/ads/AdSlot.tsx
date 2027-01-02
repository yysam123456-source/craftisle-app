'use client';

import { useEffect, useRef, useState } from 'react';
import { getAdsState } from '@/lib/config/ads';

export type AdSlotSize =
  | 'leaderboard'    // 728x90 - banner
  | 'rectangle'      // 336x280 - in-content
  | 'halfpage'       // 300x600 - sidebar
  | 'responsive';    // auto

interface AdSlotProps {
  slotId: string;
  size?: AdSlotSize;
  className?: string;
  label?: string;
}

const sizeConfig: Record<AdSlotSize, { width: number | string; height: number | string; className: string }> = {
  leaderboard:  { width: 728,  height: 90,  className: 'max-w-[728px] w-full h-[90px]' },
  rectangle:    { width: 336,  height: 280, className: 'max-w-[336px] w-full h-auto aspect-[336/280]' },
  halfpage:     { width: 300,  height: 600, className: 'max-w-[300px] w-full h-auto aspect-[300/600]' },
  responsive:   { width: '100%', height: 90, className: 'w-full min-h-[90px]' },
};

/**
 * AdSense 广告位。
 *
 * 🔴 2026-12-30 改版：开关不再来自任何硬编码常量，统一由广告开关中心
 * （lib/config/ads.ts → getAdsState()）按 hostname 解析：
 *   - adsense=false  → 整块不渲染（零高度，不产生任何空白）
 *   - adsense=true   → 渲染容器，但只有 AdSense 回填 data-ad-status="filled"
 *                      才展开；unfilled 保持 0 高度，避免"配了位子却空着"
 *   - 配置取不到     → fail-closed，等同 false
 * 所以广告位在任何情况下都不会自己留下 90px 死白。
 */
export function AdSlot({ slotId, size = 'responsive', className = '', label }: AdSlotProps) {
  const adRef = useRef<HTMLDivElement>(null);
  const [clientId, setClientId] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [filled, setFilled] = useState(false);
  const config = sizeConfig[size];

  useEffect(() => {
    let alive = true;
    getAdsState().then((state) => {
      if (!alive) return;
      setClientId(state.adsenseClientId);
      setEnabled(state.adsense);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;
    try {
      // @ts-ignore
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch (e) {
      // AdSense not loaded yet — ok
    }
  }, [enabled]);

  /**
   * 只有 ins 上出现 data-ad-status="filled" 才展开容器。
   * 广告位都在首屏视口之外，展开不计入视口内 CLS。
   */
  useEffect(() => {
    const root = adRef.current;
    if (!root) return;
    const ins = root.querySelector('ins.adsbygoogle');
    if (!ins) return;
    const sync = () => setFilled(ins.getAttribute('data-ad-status') === 'filled');
    const mo = new MutationObserver(sync);
    mo.observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
    sync();
    return () => mo.disconnect();
  }, [enabled]);

  // 配置未就绪 / 该站点未开广告位：不渲染容器，零高度
  if (!clientId || !enabled) return null;

  return (
    <div
      ref={adRef}
      className={`overflow-hidden ${className}`}
      data-ad-label={label}
      style={filled ? undefined : { display: 'none' }}
    >
      <div className={config.className}>
        <ins
          className="adsbygoogle"
          style={{ display: 'block' }}
          data-ad-client={clientId}
          data-ad-slot={slotId}
          data-ad-format={size === 'responsive' ? 'auto' : undefined}
          data-full-width-responsive={size === 'responsive' ? 'true' : undefined}
        />
      </div>
    </div>
  );
}
