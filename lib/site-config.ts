import { prisma } from "./db";
import { readEnv } from "./runtime-env";

/**
 * 运行时站点配置（2027-01-02）
 *
 * 背景：Cloudflare Pages 的环境变量只能从面板改（当前 API token 对 Pages 项目无权限），
 * 而仓库是公开的，不能把 Resend API key 之类的机密写进代码。所以做一个 DB 里的
 * 小键值表 `site_config`（CREATE TABLE IF NOT EXISTS 自建，可写），
 * 由受 CRON_SECRET 保护的管理接口 `/api/admin/config` 写入（GitHub Actions 调它）。
 *
 * 读取优先级：site_config 表（统一配置面，/api/admin/config 写） > Workers 环境绑定（readEnv） > 默认值。
 * 注意：环境绑定里残留建站模板的 MAIL_FROM（"SaaS Starter App <onboarding@resend.dev>"）改不掉
 * （CF API token 对 Pages 项目环境变量无权限），所以 DB 配置优先，且对 @resend.dev 的模板发件人做兜底忽略。
 * 模块级缓存 60 秒，避免每次发信都打一次库。
 *
 * 已知键：
 *   resend_api_key      —— Resend 发信密钥（re_...）
 *   mail_from           —— 发件人（"Craftisle <hello@craftisle.com>"）
 *   dir_min_score       —— 目录自动收录的 IndexGuard 分数下限，默认 65（grade B）
 *   dir_recheck_days    —— 收录后复验周期（天），默认 30
 *   dir_warn_drop       —— 复验掉分预警阈值（分数跌幅），默认 12
 */
export const SITE_CONFIG_KEYS = [
  "resend_api_key",
  "mail_from",
  "dir_min_score",
  "dir_recheck_days",
  "dir_warn_drop",
] as const;
export type SiteConfigKey = (typeof SITE_CONFIG_KEYS)[number];

let ensured = false;
const cache = new Map<string, { v: string; exp: number }>();
const TTL_MS = 60_000;

export async function ensureSiteConfigTable(): Promise<void> {
  if (ensured) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS site_config (
      key        text PRIMARY KEY,
      value      text NOT NULL DEFAULT '',
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  ensured = true;
}

/** 读一个配置；表不存在或查询失败都退回到 fallback，不抛错（发信等主链路不能被配置层拖死）。 */
export async function getSiteConfig(key: SiteConfigKey | string, fallback = ""): Promise<string> {
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit.v || fallback;
  try {
    await ensureSiteConfigTable();
    const rows = await prisma.$queryRawUnsafe<Array<{ value: string }>>(
      `SELECT value FROM site_config WHERE key = $1 LIMIT 1`,
      key,
    );
    const v = rows?.[0]?.value ?? "";
    cache.set(key, { v, exp: Date.now() + TTL_MS });
    return v || fallback;
  } catch {
    return fallback;
  }
}

export async function setSiteConfig(key: string, value: string): Promise<void> {
  await ensureSiteConfigTable();
  await prisma.$executeRawUnsafe(
    `INSERT INTO site_config (key, value, updated_at) VALUES ($1, $2, now())
     ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = now()`,
    key,
    value,
  );
  cache.delete(key);
}

export async function getSiteConfigNumber(key: SiteConfigKey | string, fallback: number): Promise<number> {
  const raw = await getSiteConfig(key, "");
  const n = Number(raw);
  return Number.isFinite(n) && raw !== "" ? n : fallback;
}

const DEFAULT_MAIL_FROM = "Craftisle <hello@craftisle.com>";

/**
 * 读发信配置：site_config 表优先，其次环境绑定，最后默认值。
 * 环境里的 MAIL_FROM 可能是建站模板残留的 onboarding@resend.dev（只能发给账号自己），统一忽略。
 */
export async function getMailConfig(): Promise<{ key: string; from: string }> {
  const key = (await getSiteConfig("resend_api_key", "")) || readEnv("RESEND_API_KEY") || "";
  let from =
    (await getSiteConfig("mail_from", "")) ||
    readEnv("MAIL_FROM") ||
    readEnv("EMAIL_FROM") ||
    DEFAULT_MAIL_FROM;
  if (/@resend\.dev/i.test(from) || !/@/.test(from)) from = DEFAULT_MAIL_FROM;
  return { key, from };
}
