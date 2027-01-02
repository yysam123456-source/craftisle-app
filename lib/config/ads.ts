/**
 * 广告开关中心（多站点共用一份配置）
 * ================================================================
 *
 * 设计目标：所有站点的广告开关只在**一个地方**改，代码里不再出现
 * 「某个站点专用的硬编码开关」。改开关 = 改配置文件，不改代码、不重新部署。
 *
 * 配置来源优先级（前者失败自动降级到后者，全部失败 → 全关）：
 *   1. 中心仓库 raw.githubusercontent（改动 ~5 分钟生效，主用）
 *   2. 中心仓库 jsDelivr CDN（可用性兜底，注意其自身缓存较久）
 *   3. 站点同源的 /ads-config.json（构建时快照，最后防线）
 *   4. 代码内 ADS_FAILSAFE（全关）
 *
 * 关键约定：**fail-closed**。
 * 2026-12-30 的事故根因就是兜底写成 fail-open（拉不到就 ADS_ENABLED=true），
 * 网络一抖动就把 Monetag 插页脚本挂上去，全屏覆盖层吃掉面包屑/导航点击。
 * 这里任何一层取不到配置，结果都是「广告全关」，绝不因为取不到而被动开启。
 *
 * 站点匹配优先级：本地调试 override > killSwitch > sites 精确 host
 *   > sites 去 www > sites 通配（*.example.com）> defaults > ADS_FAILSAFE
 */

/** AdSense 发布商 ID（站点默认值；可在配置里按站点用 adsenseClientId 覆写） */
export const ADSENSE_CLIENT_ID = 'ca-pub-7190208279679974';

/** Monetag 区域 ID 与本地插页脚本路径（保留导出，供配置扩展用） */
export const MONETAG_ZONE_ID = '11117037';
export const MONETAG_SCRIPT_URL = '/monetag-vignette.js';

/** 单个站点的广告策略 */
export interface AdsSiteConfig {
  /** Monetag 插页广告（vignette，会注入全屏层，慎开） */
  monetag?: boolean;
  /** AdSense 广告位是否上屏 */
  adsense?: boolean;
  /** 是否加载 AdSense SDK（审核期需 true，配合 adsense=false 只加载不上位） */
  adsenseLoader?: boolean;
  /** 该站点使用的 AdSense 发布商 ID（多站点多帐号时用） */
  adsenseClientId?: string;
  note?: string;
}

/** 中心配置文件结构（version 2；同时兼容 version 1 的顶层字段） */
export interface AdsCenterConfig {
  version?: number;
  updatedAt?: string;
  /** 一键全站关：true 时所有站点所有广告位立即关闭（优先级最高） */
  killSwitch?: boolean;
  /** 未命中任何站点规则时的默认策略 */
  defaults?: AdsSiteConfig;
  /** 按 hostname 配置，支持精确、去 www、通配 *.domain */
  sites?: Record<string, AdsSiteConfig>;
  /** —— 以下为 version 1 兼容字段 —— */
  enabled?: boolean;
  monetag?: boolean;
  adsense?: boolean;
  note?: string;
}

export type AdsSource =
  | 'center-raw'
  | 'center-cdn'
  | 'same-origin'
  | 'override'
  | 'failsafe';

export interface AdsState {
  host: string;
  monetag: boolean;
  adsense: boolean;
  adsenseLoader: boolean;
  adsenseClientId: string;
  /** 命中的 site 规则键，便于排错（null = 走 defaults） */
  matchedSite: string | null;
  /** 是否处于全局 killSwitch */
  killSwitch: boolean;
  /** 这份配置是从哪一层取到的 */
  source: AdsSource;
  updatedAt?: string;
}

/** 取不到任何配置时的兜底：全关（fail-closed） */
export const ADS_FAILSAFE: AdsState = {
  host: '',
  monetag: false,
  adsense: false,
  adsenseLoader: false,
  adsenseClientId: ADSENSE_CLIENT_ID,
  matchedSite: null,
  killSwitch: true,
  source: 'failsafe',
};

const CONFIG_PATHS = ['configs/ads-config.json'];
const CENTER_REPO = 'yysam123456-source/craftisle-configs';

/** 取配置的地址链，按优先级排列 */
const CONFIG_ENDPOINTS: Array<{ url: string; source: AdsSource }> = [
  ...CONFIG_PATHS.map((p) => ({
    url: `https://raw.githubusercontent.com/${CENTER_REPO}/main/${p}`,
    source: 'center-raw' as AdsSource,
  })),
  ...CONFIG_PATHS.map((p) => ({
    url: `https://cdn.jsdelivr.net/gh/${CENTER_REPO}@main/${p}`,
    source: 'center-cdn' as AdsSource,
  })),
  { url: '/ads-config.json', source: 'same-origin' as AdsSource },
];

const FETCH_TIMEOUT_MS = 1800;
const CACHE_TTL_MS = 120_000;
const CACHE_KEY = 'ads_center_state_v2';
const OVERRIDE_KEY = 'ads_override';

/**
 * 本地调试开关：localStorage['ads_override'] = 'true' | 'false'
 * 只影响当前浏览器，用于临时验证广告位/脚本，不影响线上其它访客。
 */
function readOverride(): boolean | null {
  try {
    const v = localStorage.getItem(OVERRIDE_KEY);
    if (v === 'true') return true;
    if (v === 'false') return false;
  } catch {
    /* 隐私模式下 localStorage 抛错，忽略 */
  }
  return null;
}

function isConfiguredClientId(id: string): boolean {
  return Boolean(id) && !/X{4,}/.test(id);
}

/** 站点匹配：精确 → 去 www → 通配（从最长后缀开始） */
function matchSite(
  sites: Record<string, AdsSiteConfig> | undefined,
  host: string,
): { key: string; cfg: AdsSiteConfig } | null {
  if (!sites) return null;
  const lower = host.toLowerCase();
  const bare = lower.replace(/^www\./, '');

  if (sites[lower]) return { key: lower, cfg: sites[lower] };
  if (sites[bare]) return { key: bare, cfg: sites[bare] };

  const parts = bare.split('.');
  for (let i = 1; i < parts.length; i++) {
    const wildcard = `*.${parts.slice(i).join('.')}`;
    if (sites[wildcard]) return { key: wildcard, cfg: sites[wildcard] };
  }
  return null;
}

/** 把中心配置 + hostname 解析成最终生效状态 */
function buildState(
  cfg: AdsCenterConfig,
  host: string,
  source: AdsSource,
): AdsState {
  const isV2 = typeof cfg.version === 'number' && cfg.version >= 2;

  // v1 语义：顶层 enabled=false 等价于全局关闭
  const v1Killed = !isV2 && cfg.enabled === false;
  const killed = cfg.killSwitch === true || v1Killed;

  const defaults: AdsSiteConfig = isV2
    ? cfg.defaults ?? {}
    : { monetag: cfg.monetag, adsense: cfg.adsense };

  const hit = matchSite(cfg.sites, host);
  const site: AdsSiteConfig = hit?.cfg ?? {};

  const pick = (key: keyof AdsSiteConfig): unknown =>
    site[key] !== undefined ? site[key] : defaults[key];

  const monetag = pick('monetag');
  const adsense = pick('adsense');
  const adsenseLoaderRaw = pick('adsenseLoader');
  const clientRaw = pick('adsenseClientId');

  const clientId =
    typeof clientRaw === 'string' && isConfiguredClientId(clientRaw)
      ? clientRaw
      : ADSENSE_CLIENT_ID;

  return {
    host,
    // killSwitch 一票否决：任何站点级 true 都不抵消
    monetag: killed ? false : Boolean(monetag),
    adsense: killed ? false : Boolean(adsense),
    // SDK 加载默认开（审核期要有 adsbygoogle.js），但 killSwitch 下关闭
    adsenseLoader: killed
      ? false
      : adsenseLoaderRaw === undefined
        ? true
        : Boolean(adsenseLoaderRaw),
    adsenseClientId: clientId,
    matchedSite: hit?.key ?? null,
    killSwitch: killed,
    source,
    updatedAt: cfg.updatedAt,
  };
}

async function fetchConfig(url: string): Promise<AdsCenterConfig | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      cache: 'no-cache',
    });
    if (!res.ok) return null;
    const json = (await res.json()) as AdsCenterConfig;
    if (!json || typeof json !== 'object') return null;
    return json;
  } catch {
    return null;
  }
}

function readCachedState(host: string): AdsState | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { state: AdsState; at: number };
    if (!parsed?.state || parsed.state.host !== host) return null;
    if (Date.now() - parsed.at > CACHE_TTL_MS) return null;
    return parsed.state;
  } catch {
    return null;
  }
}

function writeCachedState(state: AdsState): void {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ state, at: Date.now() }));
  } catch {
    /* ignore */
  }
}

let inFlight: Promise<AdsState> | null = null;

/**
 * 取当前站点生效的广告状态。所有广告组件都从这里读，不各自判断。
 * 同一次页面加载内并发调用共享一个 Promise；结果写 sessionStorage 缓存 2 分钟。
 */
export async function getAdsState(): Promise<AdsState> {
  if (typeof window === 'undefined') return ADS_FAILSAFE;

  const host = window.location.hostname;
  const override = readOverride();

  const cached = readCachedState(host);
  let baseState: AdsState;
  if (cached) {
    baseState = cached;
  } else if (inFlight) {
    baseState = await inFlight;
  } else {
    inFlight = (async () => {
      for (const endpoint of CONFIG_ENDPOINTS) {
        const cfg = await fetchConfig(endpoint.url);
        if (cfg) {
          const state = buildState(cfg, host, endpoint.source);
          writeCachedState(state);
          return state;
        }
      }
      // 整条链路都取不到：全关，并把兜底结果也缓存住，避免每个组件都重试
      const failsafe: AdsState = { ...ADS_FAILSAFE, host };
      writeCachedState(failsafe);
      return failsafe;
    })();
    try {
      baseState = await inFlight;
    } finally {
      inFlight = null;
    }
  }

  const state: AdsState =
    override === null
      ? baseState
      : {
          ...baseState,
          monetag: override,
          adsense: override,
          source: 'override',
        };

  // 线上排错入口：控制台输入 __craftisleAds 即可看到当前站点生效了什么、配置从哪来
  try {
    (window as unknown as { __craftisleAds?: AdsState }).__craftisleAds = state;
  } catch {
    /* ignore */
  }

  return state;
}

/** Monetag 插页广告是否开启 */
export async function isMonetagEnabled(): Promise<boolean> {
  return (await getAdsState()).monetag;
}

/** AdSense 广告位是否上屏 */
export async function isAdsenseEnabled(): Promise<boolean> {
  return (await getAdsState()).adsense;
}

/** 是否加载 AdSense SDK（与是否上广告位解耦：审核期要 true + adsense false） */
export async function isAdsenseLoaderEnabled(): Promise<boolean> {
  return (await getAdsState()).adsenseLoader;
}

/**
 * 同步版本：只返回「当前已知」的值，未解析完成时一律 false。
 * 广告位渲染请优先用 getAdsState()，避免首屏出现 90px 死白。
 */
export function isMonetagEnabledSync(): boolean {
  if (typeof window === 'undefined') return false;
  const st = (window as unknown as { __craftisleAds?: AdsState }).__craftisleAds;
  return st ? st.monetag : false;
}

export function isAdsenseEnabledSync(): boolean {
  if (typeof window === 'undefined') return false;
  const st = (window as unknown as { __craftisleAds?: AdsState }).__craftisleAds;
  return st ? st.adsense : false;
}
