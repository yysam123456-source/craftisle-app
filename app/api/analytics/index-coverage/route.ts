/**
 * GET /api/analytics/index-coverage?limit=25
 *
 * 🔴 2026-11-04 新增：索引覆盖率分母。
 *
 * 存在的理由：北极星只有「有曝光页面数」，没有「已提交 / 已索引 / 已抓未索引」
 * 分母 ⇒ 分不清「没被抓」和「被抓了没排名」。prompt-hub 5,031 页 0 曝光的内链
 * 断裂是靠读代码才定位的，不是监控发现的 —— 这正是分母缺失的代价。
 *
 * 数据源：Google Search Console URL Inspection API（官方，webmasters.readonly scope），
 *   属性用 `sc-domain:craftisle.com`（域名属性，与 gsc-client.ts 一致）。
 *   官方配额：每属性 2,000 次/天、600 次/分钟 ⇒ 端点默认只抽样 20 条、硬上限 50。
 *
 * 🔴 判据边界（必须诚实）：
 *   · URL Inspection 返回的是「Google 已索引版本的当前状态」，不是实时测试；
 *     官方明确 "you cannot test the indexability of a live URL" through the API。
 *   · 它不预测排名、不代表流量，也不构成因果结论。
 *   · 抽样 ≠ 全站覆盖率，只是按页型分层的**分层抽样估计**，报告里必须写明样本量。
 *
 * 鉴权：需要 CRON_SECRET（?secret= 或 x-cron-secret），避免公开端点被刷爆配额。
 * 未配置 GSC 凭证时返回明确「未配置」，不静默返回空数组伪装成「没有未索引页」。
 */

import { NextResponse } from "../../../../lib/api-compat";
import { getAccessToken, getGscStatus } from "../../../../lib/seo/gsc-client";

// 🔴 2026-11-10：GSC 单条 URL Inspection 实测 ≈9s，串行 13 条即超过 Vercel 函数执行时长，
// 端点表现是 HTTP 000 / TLS 断连，而不是 JSON 错误。显式放宽到 60s，并由下方有界并发
// 把墙钟时间压到 <60s。「接口 200」不等于生效，必须读回真实样本量。
export const maxDuration = 60;

const SITE_URL = "sc-domain:craftisle.com";
// 🔴 2026-11-05 修正：URL Inspection API 在 **/v1/urlInspection**（不是 webmasters/v3 —
// 那是 Search Analytics 的域）。曾误用 webmasters/v3 导致每个抽样 URL 都返回 HTTP 404。
const INSPECT_ENDPOINT =
  "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect";

/** 按页型分层抽样：每类取固定几条，避免样本全落在同一页簇。 */
const SAMPLE_URLS: Array<{ group: string; url: string }> = [
  { group: "home", url: "https://craftisle.com/" },
  { group: "tools-hub", url: "https://craftisle.com/tools" },
  { group: "tools", url: "https://craftisle.com/tools/image-compress" },
  // 🔴 2026-11-05 修正：此前 hardcoded /tools/png-to-jpg 与 /tools/background-remover，
  // 但二者均不在 toolMeta（非真实工具页，线上 404）。这会让抽样把「404」误报成「unknown」，
  // 污染 passRatio。改为只抽样真实存在的工具页。
  { group: "tools", url: "https://craftisle.com/tools/image-convert" },
  { group: "tools", url: "https://craftisle.com/tools/image-resize" },
  { group: "alternatives", url: "https://craftisle.com/directory/alternatives/asana" },
  { group: "alternatives", url: "https://craftisle.com/directory/alternatives/plausible-analytics" },
  { group: "landing", url: "https://craftisle.com/l/intellij-alternative" },
  { group: "landing", url: "https://craftisle.com/l/compress-pdf" },
  { group: "pair", url: "https://craftisle.com/c/png-to-jpg" },
  { group: "pair", url: "https://craftisle.com/c/png-to-pdf" },
  { group: "blog", url: "https://craftisle.com/blog" },
  { group: "directory", url: "https://craftisle.com/directory" },
  // 🔴 2026-11-10 站群版：SITE_URL 是 sc-domain:craftisle.com（domain property，本可查子域），
  // 但旧抽样清单 13 条全部是主站，子站索引状态从未被测量。补 7 个监控内子站首页
  // + imgprompt / pdf 各 1 条内页，全部线上实测 HTTP 200（draw 用 /en，根路径返 307）。
  // 只加常量，不改查询逻辑；默认 limit 20 -> 25，硬上限 50 与 2000/天配额不变。
  { group: "subsite-games", url: "https://game.craftisle.com/" },
  { group: "subsite-pdf", url: "https://pdf.craftisle.com/" },
  { group: "subsite-whiteboard", url: "https://draw.craftisle.com/en" },
  { group: "subsite-resume", url: "https://resume.craftisle.com/" },
  { group: "subsite-fxlab", url: "https://fxlab.craftisle.com/" },
  { group: "subsite-viewer", url: "https://viewer.craftisle.com/" },
  { group: "subsite-imgprompt", url: "https://imgprompt.craftisle.com/" },
  { group: "subsite-imgprompt-inner", url: "https://imgprompt.craftisle.com/category/other/" },
  { group: "subsite-pdf-inner", url: "https://pdf.craftisle.com/en/tools/" },
];

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const secret = process.env.CRON_SECRET || "";
  const given = searchParams.get("secret") || request.headers.get("x-cron-secret") || "";
  if (!secret || given !== secret) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const limit = Math.min(Math.max(parseInt(searchParams.get("limit") || "25") || 25, 1), 50);
  const status = getGscStatus();
  if (!status.configured) {
    return NextResponse.json({
      ok: false,
      error: "GSC_SERVICE_ACCOUNT_* 未配置 —— 无法查询索引状态。这是「没凭证」，不是「全部已索引」。",
      configured: false,
    }, { status: 503 });
  }

  const targets = SAMPLE_URLS.slice(0, limit);
  const results: Array<Record<string, unknown>> = [];
  let token: string;
  try {
    token = await getAccessToken();
  } catch (e) {
    return NextResponse.json({
      ok: false,
      error: `GSC 鉴权失败：${e instanceof Error ? e.message : String(e)}`,
    }, { status: 502 });
  }

  const inspectOne = async (t: (typeof SAMPLE_URLS)[number]): Promise<Record<string, unknown>> => {
    try {
      const res = await fetch(INSPECT_ENDPOINT, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ inspectionUrl: t.url, siteUrl: SITE_URL }),
        signal: AbortSignal.timeout(12_000),
      });
      if (!res.ok) {
        // 单条失败必须显式返回，不能静默跳过 —— 否则样本量会悄悄缩水
        return { group: t.group, url: t.url, error: `HTTP ${res.status}`, verdict: "ERROR" };
      }
      const data = await res.json() as {
        inspectionResult?: {
          indexStatusResult?: {
            verdict?: string;
            coverageState?: string;
            robotsTxtState?: string;
            indexingState?: string;
            lastCrawlTime?: string;
            googleCanonical?: string;
            pageFetchState?: string;
          };
        };
      };
      const idx = data.inspectionResult?.indexStatusResult ?? {};
      return {
        group: t.group,
        url: t.url,
        verdict: idx.verdict ?? "UNKNOWN",
        coverageState: idx.coverageState ?? null,
        robotsTxtState: idx.robotsTxtState ?? null,
        indexingState: idx.indexingState ?? null,
        lastCrawlTime: idx.lastCrawlTime ?? null,
        googleCanonical: idx.googleCanonical ?? null,
        pageFetchState: idx.pageFetchState ?? null,
      };
    } catch (e) {
      return {
        group: t.group,
        url: t.url,
        verdict: "ERROR",
        error: e instanceof Error ? e.message : String(e),
      };
    }
  };

  // 🔴 2026-11-10 根因修复：串行 N 条 × ≈9s 会超过 Vercel 函数执行时长，
  // 表现为端点 HTTP 000 / TLS 断连（实测 limit=1 用时 9s / limit=13、14 均 50s 无响应）。
  // 有界并发 6 把 22 条压到 4 批 × ≈9s ≈ 36s < maxDuration 60s；Promise.all 保序，
  // 结果顺序与抽样清单一致。并发 6 远低于官方 600 次/分钟配额；单条 12s 超时仍显式记 ERROR。
  const CONCURRENCY = 6;
  for (let i = 0; i < targets.length; i += CONCURRENCY) {
    const batch = targets.slice(i, i + CONCURRENCY);
    const settled = await Promise.all(batch.map(inspectOne));
    results.push(...settled);
  }

  const withVerdict = results.filter((r) => r.verdict && r.verdict !== "ERROR" && r.verdict !== "UNKNOWN");
  const indexed = withVerdict.filter((r) => r.verdict === "PASS");
  const summary = {
    sampled: results.length,
    answered: withVerdict.length,
    errors: results.length - withVerdict.length,
    pass: indexed.length,
    notPass: withVerdict.length - indexed.length,
    /** 分层抽样估计，不是全站覆盖率 */
    sampledPassRatio: withVerdict.length ? Number((indexed.length / withVerdict.length).toFixed(3)) : null,
  };

  return NextResponse.json({
    ok: true,
    generatedAt: new Date().toISOString(),
    siteUrl: SITE_URL,
    method: "GSC URL Inspection API (layered sample, NOT live indexability test)",
    caveat: "抽样估计，不预测排名/流量；URL Inspection 只读 Google 已索引版本的状态",
    summary,
    results,
  });
}
