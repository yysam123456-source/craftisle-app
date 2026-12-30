/**
 * Ad configuration module for craftisle-app
 *
 * Supports both Monetag (vignette banner) and AdSense (inline ads).
 * Centralized control via craftisle-configs repo.
 */

// Hardcoded fallback (used when remote config is unavailable)
export const ADS_ENABLED = true;

/**
 * 🔴 2026-12-30 硬开关一：Monetag 插页广告（vignette）彻底关闭。
 *
 * Monetag vignette 是第三方插页脚本（n6wxm.com/vignette.min.js），会注入全屏
 * 覆盖层。craftisle-configs 远程配置 2026-12-29 已全站关闭，但 resolveAdsConfig
 * 的兜底是 ADS_ENABLED(true)：GitHub raw 抖动或超时就会回退成 true 并把脚本挂上，
 * 实测表现就是“顶部面包屑、导航链接点了没反应”（覆盖层吃掉点击）。
 * 这里与远程配置解耦，先硬关死；AdSense 审核期也不该出现与 AdSense 政策冲突的插页广告。
 */
export const MONETAG_HARD_OFF = true;

/**
 * 🔴 2026-12-30 硬开关二：AdSense 广告位是否上屏。
 *
 * 审核通过前保持 false。原因：远程配置 adsense=false → AdSlot 的 enabled 恒为
 * false，但容器仍然按 90px 渲染，于是首页 hero 下方、目录页顶/底留下大片死白。
 * 关掉后广告位整块不渲染（SDK 仍由 AdSenseLoader 加载，不影响审核检测）。
 * 审核通过后把这里改成 true，广告位自动回来（未填充时依然零高度）。
 */
export const ADSENSE_LIVE = false;

// Monetag config
export const MONETAG_ZONE_ID = '11117037';
export const MONETAG_SCRIPT_URL = '/monetag-vignette.js';

// AdSense config (inline ads)
export const ADSENSE_CLIENT_ID = 'ca-pub-7190208279679974'; // AdSense publisher ID, 2026-12-29 注册

// Set to true to fetch ad config from central URL
export const USE_REMOTE_CONFIG = true;

// Central config URL - all projects read from this same file
export const ADS_REMOTE_URL =
  'https://raw.githubusercontent.com/yysam123456-source/craftisle-configs/main/configs/ads-config.json';

const REMOTE_CACHE_TTL = 300_000; // 5 minutes
const REMOTE_CACHE_KEY = 'ads_remote_config_v1';

let remoteCache: { monetag: boolean; adsense: boolean; fetchedAt: number } | null = null;

export interface AdsRemoteConfig {
  enabled: boolean;
  monetag?: boolean;
  adsense?: boolean;
  updatedAt: string;
  note?: string;
}

/**
 * 远程广告配置只取一次。
 *
 * 2026-12-29：此前 isMonetagEnabled / isAdsenseEnabled 各自 `fetch(?_t=now)`，
 * 每次页面加载都会打 3~4 个带时间戳的请求（时间戳让浏览器与 CDN 缓存全部失效），
 * 一旦 GitHub raw 抖动就会在控制台留一片 CORS/超时错误。现在：
 *   1. 同一个 tick 内的并发调用共享一个 in-flight Promise；
 *   2. 结果写 sessionStorage，5 分钟内跨页面导航/刷新都不再请求；
 *   3. 去掉 `_t=` 与 `cache:'no-store'`，让 CDN 的 5 分钟缓存生效。
 */
function readSessionCache(): AdsRemoteConfig | null {
  try {
    const raw = sessionStorage.getItem(REMOTE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { cfg: AdsRemoteConfig; at: number };
    if (!parsed?.cfg || Date.now() - parsed.at > REMOTE_CACHE_TTL) return null;
    return parsed.cfg;
  } catch {
    return null;
  }
}

function writeSessionCache(cfg: AdsRemoteConfig): void {
  try {
    sessionStorage.setItem(REMOTE_CACHE_KEY, JSON.stringify({ cfg, at: Date.now() }));
  } catch {
    /* 隐私模式下 sessionStorage 会抛错，忽略即可 */
  }
}

let inFlight: Promise<AdsRemoteConfig | null> | null = null;

async function fetchRemoteConfig(): Promise<AdsRemoteConfig | null> {
  if (!USE_REMOTE_CONFIG || !ADS_REMOTE_URL) return null;
  if (inFlight) return inFlight;

  inFlight = (async () => {
    const cached = readSessionCache();
    if (cached) return cached;
    try {
      const res = await fetch(ADS_REMOTE_URL, {
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) return null;
      const cfg = (await res.json()) as AdsRemoteConfig;
      writeSessionCache(cfg);
      return cfg;
    } catch {
      return null; // 网络被拦/超时：按“取不到”处理，走各函数的兜底值
    } finally {
      inFlight = null;
    }
  })();

  return inFlight;
}

async function resolveAdsConfig(): Promise<{ monetag: boolean; adsense: boolean }> {
  const now = Date.now();
  if (remoteCache && now - remoteCache.fetchedAt < REMOTE_CACHE_TTL) {
    return { monetag: remoteCache.monetag, adsense: remoteCache.adsense };
  }
  const cfg = await fetchRemoteConfig();
  if (cfg) {
    const resolved = {
      monetag: Boolean(cfg.enabled) && cfg.monetag !== false,
      adsense: Boolean(cfg.enabled) && cfg.adsense !== false,
    };
    remoteCache = { ...resolved, fetchedAt: now };
    return resolved;
  }
  return remoteCache
    ? { monetag: remoteCache.monetag, adsense: remoteCache.adsense }
    : { monetag: ADS_ENABLED, adsense: false };
}

/** Check if Monetag ads are enabled (vignette banner) */
export async function isMonetagEnabled(): Promise<boolean> {
  if (MONETAG_HARD_OFF) return false;
  if (typeof window === 'undefined') return ADS_ENABLED;

  const override = localStorage.getItem('ads_override');
  if (override === 'true') return true;
  if (override === 'false') return false;

  return (await resolveAdsConfig()).monetag;
}

/**
 * Check if AdSense ads are enabled (inline ads).
 * 审核期约定：remote config 取不到时按关闭处理，不渲染广告位。
 */
export async function isAdsenseEnabled(): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  const override = localStorage.getItem('ads_override');
  if (override === 'true') return true;
  if (override === 'false') return false;

  return (await resolveAdsConfig()).adsense;
}

/**
 * Synchronous version - returns hardcoded value immediately.
 * Use in places where you can't await (but still wrap in useEffect).
 */
export function isMonetagEnabledSync(): boolean {
  if (MONETAG_HARD_OFF) return false;
  if (typeof window === 'undefined') return ADS_ENABLED;
  const override = localStorage.getItem('ads_override');
  if (override === 'true') return true;
  if (override === 'false') return false;
  return ADS_ENABLED;
}

export function isAdsenseEnabledSync(): boolean {
  // 审核期默认不渲染：remote config 取不到时按关闭处理
  if (typeof window === 'undefined') return false;
  const override = localStorage.getItem('ads_override');
  if (override === 'true') return true;
  if (override === 'false') return false;
  return false;
}
