'use client';

import { useEffect, useRef, useState } from 'react';
import { ADSENSE_CLIENT_ID, isAdsenseEnabled } from '@/lib/config/ads';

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
 * client id 仍是 ca-pub-XXXXXXXXXX 占位符时，广告根本加载不出来。
 * 见下方 CLS 说明：这种状态下先占位再插入，只会留下 90px 空白并制造位移。
 */
const ADS_CONFIGURED = !/X{4,}/.test(ADSENSE_CLIENT_ID);

export function AdSlot({ slotId, size = 'responsive', className = '', label }: AdSlotProps) {
  const adRef = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);
  const config = sizeConfig[size];

  useEffect(() => {
    if (!ADS_CONFIGURED) return;
    let alive = true;
    // isAdsenseEnabled 失败时会回退到 ADS_ENABLED(true)，所以必须等它落定再定 enabled
    isAdsenseEnabled().then((v) => {
      if (alive) setEnabled(v);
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
   * 🔴 2026-12-29（CLS 修复）：
   * 这里原先是 `if (!enabled) return null` —— 首帧不占位，等 config fetch
   * 回来（带 3 秒超时，失败还会回退成 true）才插入 h-[90px] 广告位，
   * 首屏在有广告的页面整体下移一次。RUM CLS p75 = 0.186 的主因。
   *
   * 现在的两条路：
   *  - client id 未配置（当前状态）→ 整块不渲染，不留空白、不产生位移；
   *  - client id 已配置 → 容器从首帧起就按固定高度占位，内容异步填充不改布局。
   */
  if (!ADS_CONFIGURED) return null;

  return (
    <div ref={adRef} className={`overflow-hidden ${className}`} data-ad-label={label}>
      <div className={config.className} aria-hidden={!enabled}>
        {enabled && (
          <ins
            className="adsbygoogle"
            style={{ display: 'block' }}
            data-ad-client={ADSENSE_CLIENT_ID}
            data-ad-slot={slotId}
            data-ad-format={size === 'responsive' ? 'auto' : undefined}
            data-full-width-responsive={size === 'responsive' ? 'true' : undefined}
          />
        )}
      </div>
    </div>
  );
}
