'use client';

import { useEffect, useRef, useState } from 'react';
import { ADSENSE_CLIENT_ID, ADSENSE_LIVE, isAdsenseEnabled } from '@/lib/config/ads';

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
 */
const ADS_CONFIGURED = !/X{4,}/.test(ADSENSE_CLIENT_ID);

export function AdSlot({ slotId, size = 'responsive', className = '', label }: AdSlotProps) {
  const adRef = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [filled, setFilled] = useState(false);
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
   * 🔴 2026-12-30：广告位不再无条件占高，未填充就是 0 高度。
   *
   * 此前只要 client id 配置了就渲染 h-[90px] 容器，而 enabled 要等远程配置
   * （craftisle-configs 当前 adsense=false）→ 容器永远是一块 90px 死白。
   * 首页 hero 下方、目录页顶/底那几块“大片空白”就是它。
   *
   * 现在：容器默认 display:none，只有 AdSense 在 ins 上写了
   * data-ad-status="filled" 才展开；unfilled / 未请求 → 保持 0 高度。
   * 广告位都在首屏视口之外，展开时不会计入视口内 CLS。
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

  // 审核期总开关关着 / client id 未配置：整块不渲染，不留空白
  if (!ADS_CONFIGURED || !ADSENSE_LIVE) return null;

  return (
    <div
      ref={adRef}
      className={`overflow-hidden ${className}`}
      data-ad-label={label}
      style={filled ? undefined : { display: 'none' }}
    >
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
