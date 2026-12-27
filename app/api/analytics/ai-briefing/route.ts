/**
 * GET /api/analytics/ai-briefing
 * AI 自助简报 —— 一次拉全 SEO 自动化体系的完整状态,供 AI(会话/定时自动化)直接消费,
 * 避免拼 9 个分散接口。定位:数据全景 + 最关键可行动信号;深度差距分析另调
 * /api/analytics/topical-gaps。
 *
 * 内容:管道健康 / 本周总量+环比 / 8 子站 SiteMetric / 近失词(P4-10) / 低CTR词
 *       (相对基准曲线的错失点击) / 活跃告警 / 上升词 / 优化器与覆盖层状态。
 *
 * ?format=markdown → 返回 text/markdown 可直接阅读的简报(适合自动化 prompt 直接 fetch)。
 */

import { NextRequest, NextResponse, attachNextUrl } from "../../../../lib/api-compat";
import { PAGE_META_BASE } from "../../../../lib/seo/page-meta";
import { benchmarkCtr } from "../../../../lib/seo/topical-gaps";
import { PROTECTED_ROUTES } from "../../../../lib/seo/optimizer";
import { prisma } from "../../../../lib/db";
import { readEnv } from "../../../../lib/runtime-env";


export const dynamic = "force-dynamic";

/**
 * 🔴 2026-10-19（DEBT-26）：`weekStart` 只是**算出来的本周一**，不是「实际入库的快照日」。
 *
 * 两者混为一谈会制造两类假信号：
 *   ① `snapshotAt` 字段返回 weekStart（本周一），读的人会以为「10-19 的快照已入库」，
 *      实测 2026-10-19 线上 `top-queries` 的 `snapshots` 只到 10-12 ⇒ 10-19 快照**尚未入库**。
 *   ② 本周聚合查 `snapshotAt: weekStart`。GSC 拉取是每周一 UTC 05:10 由
 *      补偿调度触发，而本端点在周一白天被反复调用 ⇒ 本周快照很可能还没写进去，
 *      于是 `overall.impressions` 恒为 0、`lastWeek.impressions` 却是 551 ——
 *      **「本周比上周跌 100%」是假的**，那只是「本周还没数据」。
 *
 * 实测证据：2026-10-19（周一）线上 overall.impressions=0 / lastWeek=551，
 * 而 top-queries?snapshots 最新是 10-12。
 *
 * 修法：**读实际入库的最大 snapshotAt**，而不是算出来的本周一；
 * 若本周确实还没数据，overall 回退到最近可用快照，并在响应里明确标注
 * `usingLatestAvailableSnapshot` —— 让「无数据」和「暴跌」能被区分开。
 */
function getCalculatedWeekStart(): Date {
  const now = new Date();
  const weekday = now.getUTCDay();
  const d = new Date(now);
  d.setUTCDate(now.getUTCDate() - (weekday === 0 ? 6 : weekday - 1));
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

async function resolveActualSnapshot(calWeekStart: Date): Promise<{
  snapshotAt: Date;
  lastWeekStart: Date;
  isCurrentWeek: boolean;
}> {
  try {
    const latest = await prisma.searchQuery.findFirst({
      where: { country: "global", snapshotAt: { lte: calWeekStart } },
      orderBy: { snapshotAt: "desc" },
      select: { snapshotAt: true },
    });
    if (latest?.snapshotAt) {
      const snap = latest.snapshotAt;
      return {
        snapshotAt: snap,
        lastWeekStart: new Date(snap.getTime() - 7 * 24 * 60 * 60 * 1000),
        isCurrentWeek: snap.getTime() === calWeekStart.getTime(),
      };
    }
  } catch (e) {
    // 🔴 查不到就退回算出来的 calWeekStart，但要留痕（静默 fallback = 又一个假绿灯）
    console.error("[ai-briefing] 解析实际快照日失败，退回 calWeekStart：", e instanceof Error ? e.message : e);
  }
  return {
    snapshotAt: calWeekStart,
    lastWeekStart: new Date(calWeekStart.getTime() - 7 * 24 * 60 * 60 * 1000),
    isCurrentWeek: true,
  };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const wantMarkdown = searchParams.get("format") === "markdown";
    // 🔴 用「实际入库的最新快照」而非算出来的本周一（见 resolveActualSnapshot 注释）
    const { snapshotAt: weekStart, lastWeekStart, isCurrentWeek } =
      await resolveActualSnapshot(getCalculatedWeekStart());
    const now = new Date();

    // ── 陈旧自愈：不依赖 Vercel cron 是否派发 ──
    // Vercel cron delivery 是 best-effort：丢包时函数不执行且不产生任何日志（lastError 保持 null），
    // 2026-08 曾因此静默失效 12 天。故读取侧必须具备自我修复能力，调度只是优化而非唯一路径。
    // ?heal=1 时若数据陈旧(>2天)触发一次补拉；补拉发生在读取之前，后续查询自然拿到新数据。
    const wantHeal = searchParams.get("heal") === "1";
    let heal: { triggered: boolean; ok: boolean | null; status: number | null; note: string } = {
      triggered: false,
      ok: null,
      status: null,
      note: "未请求自愈(加 ?heal=1 启用)",
    };
    if (wantHeal) {
      let ageDays: number = Infinity;
      try {
        const pre = await prisma.pipelineStatus.findUnique({ where: { key: "gsc_pull" } });
        ageDays = pre?.lastSuccessAt
          ? (now.getTime() - new Date(pre.lastSuccessAt).getTime()) / 86400000
          : Infinity;
      } catch {
        // 查询失败按最坏情况处理，仍然尝试补拉
      }
      // 🔴 2026-11-02：原判据只看「上次拉取距今几天」，不看「本周快照是否真的入库」。
      //   实证：11-02（周一）早晨 heal 报「数据新鲜 0.5 天，跳过补拉」，但库里最新快照
      //   仍是 10-26 —— 因为周日拉过一次，ageDays 很小，于是本周快照永远缺，
      //   所有按快照算窗口的回读（DEBT-13）整体后移一周。
      //   修法：isCurrentWeek=false（库中最新快照 < 本周一）视同数据陈旧，必须补拉。
      //   补拉是 upsert（skipDuplicates），重复调用无副作用，失败则下次 heal 继续重试。
      //   判据：只有「本周快照真的在库里」才算新鲜，拉取时间是过程指标不是结果指标。
      if (ageDays > 2 || !isCurrentWeek) {
        heal.triggered = true;
        // 关键：直接同进程调用 cron handler，绝不走公网。
        // 2026-08-31 实测：服务端 fetch(`${origin}/api/cron/...`) 返回 HTTP 403 ——
        // 请求出公网后绕回 Cloudflare，被机器人防护拦截（服务端请求没有浏览器特征头）。
        // 这正是 Vercel Cron 静默失效 12 天的根因：cron 请求同样被 Cloudflare 403，
        // 到不了函数，于是不产生任何日志，lastError 保持 null。
        // 同进程调用可彻底绕开边缘层，且比一次 HTTP 往返更快。
        // 🔴 2026-12-24（迁移 Netlify 后）：不再用 `x-vercel-cron` 头做内部标记。
        //    该头过去由 Vercel 平台注入、外部伪造不了；Netlify 不剥离任何请求头，
        //    保留它等于给 /api/cron/* 开了一个「任何人都能伪造」的鉴权旁路。
        //    现改为内部调用直接带上 readEnv("CRON_SECRET") 查询参数，与外部调用同一鉴权路径。
        try {
          const { GET: pullGscData } = await import("../../cron/pull-gsc-data/route");
          const origin = new URL(request.url).origin;
          const inner = new Request(
            `${origin}/api/cron/pull-gsc-data?secret=${encodeURIComponent(readEnv("CRON_SECRET") || "")}`
          );
          const res = await pullGscData(inner as any);
          heal.status = res.status;
          heal.ok = res.ok;
          let detail = "";
          try {
            const body = await res.clone().json();
            if (body && typeof body === "object") {
              detail = ` queries=${body.queriesInserted ?? "?"} country=${body.countryRowsInserted ?? "?"} rankings=${body.rankingsUpdated ?? "?"}`;
              if (body.error) detail += ` error=${body.error}`;
            }
          } catch {
            // body 非 JSON，忽略
          }
          heal.note = res.ok
            ? `补拉成功(触发原因：${
                ageDays > 2
                  ? `数据陈旧 ${ageDays === Infinity ? "从未成功" : ageDays.toFixed(1) + " 天"}`
                  : "本周快照缺失"
              })${detail}`
            : `补拉失败 HTTP ${res.status}${detail}`;
        } catch (e: any) {
          heal.ok = false;
          heal.note = `补拉异常: ${e?.message || String(e)}`;
        }
      } else {
        heal.note = `数据新鲜(${ageDays.toFixed(1)} 天)，跳过补拉`;
      }
    }

    // ── 被 CF 拦死的其他 cron 补跑（同进程） ──
    // 背景：/api/cron/* 被 Cloudflare 机器人防护 403，pull-trends 与 auto-optimize
    // 在 vercel.json 里配了却从未真正执行（请求到不了函数）。与 GSC 补拉同理，
    // 在 heal 路径里按「到期」判断补跑，彻底绕开 CF。每个 job 独立 try/catch，互不影响。
    const catchup: Array<{ job: string; ok: boolean | null; note: string }> = [];
    if (wantHeal) {
      const origin = new URL(request.url).origin;

      // 1) 趋势补拉：最新 SearchTrend 早于 7 天（或从未有）时补跑 pull-trends
      try {
        const newest = await prisma.searchTrend.findFirst({ orderBy: { weekStart: "desc" } });
        const trendAgeDays = newest?.weekStart
          ? (now.getTime() - new Date(newest.weekStart).getTime()) / 86400000
          : Infinity;
        if (trendAgeDays > 7) {
          const { GET: pullTrends } = await import("../../cron/pull-trends/route");
          const res = await pullTrends(
            new Request(
              `${origin}/api/cron/pull-trends?secret=${encodeURIComponent(readEnv("CRON_SECRET") || "")}`
            ) as any
          );
          catchup.push({
            job: "pull-trends",
            ok: res.ok,
            note: res.ok
              ? `补跑成功(此前${trendAgeDays === Infinity ? "从未" : trendAgeDays.toFixed(1) + " 天"})`
              : `HTTP ${res.status}`,
          });
        }
      } catch (e: any) {
        catchup.push({ job: "pull-trends", ok: false, note: e?.message || String(e) });
      }

      // 2) 优化器落库：本应每周一 07:00 UTC 后跑一次 auto-optimize?apply=1（CF 拦死后从未跑）
      try {
        const target = new Date(now);
        const dow = now.getUTCDay(); // 0=Sun
        target.setUTCDate(now.getUTCDate() - (dow === 0 ? 6 : dow - 1));
        target.setUTCHours(7, 0, 0, 0);
        const st = await prisma.pipelineStatus.findUnique({ where: { key: "auto_optimize" } });
        const lastRun = st?.lastRunAt ? new Date(st.lastRunAt) : null;
        if (now >= target && (!lastRun || lastRun < target)) {
          const { GET: autoOptimize } = await import("../../cron/auto-optimize/route");
          const res = await autoOptimize(
            attachNextUrl(
              new NextRequest(
                `${origin}/api/cron/auto-optimize?apply=1&secret=${encodeURIComponent(readEnv("CRON_SECRET") || "")}`
              )
            )
          );
          catchup.push({
            job: "auto-optimize",
            ok: res.ok,
            note: res.ok ? "本周补跑成功" : `HTTP ${res.status}`,
          });
          if (res.ok) {
            await prisma.pipelineStatus.upsert({
              where: { key: "auto_optimize" },
              create: { key: "auto_optimize", lastRunAt: now, lastSuccessAt: now },
              update: { lastRunAt: now, lastSuccessAt: now },
            });
          }
        }
      } catch (e: any) {
        catchup.push({ job: "auto-optimize", ok: false, note: e?.message || String(e) });
      }
    }

    // ── 陈旧告警生命周期（读取侧）—— 必须放在 Promise.all 之前 ──
    // ① 告警不能只写在 cron job 内部：若 cron 不派发，job 内的告警永不执行。
    //    2026-08 静默失效 12 天正是这个循环依赖造成的（cron 被 Cloudflare 403 拦下）。
    // ② 必须早于 alertEvent.findMany，否则本次响应仍会返回「已经关闭」的告警。
    try {
      const ps = await prisma.pipelineStatus.findUnique({ where: { key: "gsc_pull" } });
      const ls = ps?.lastSuccessAt ? new Date(ps.lastSuccessAt) : null;
      const days = ls ? Math.max(0, Math.floor((now.getTime() - ls.getTime()) / 86400000)) : null;
      if (days === null || days > 2) {
        const msg = `GSC 数据已 ${days === null ? "从未" : days + " 天"}未成功拉取(lastSuccess=${ls ? ls.toISOString() : "无"})。`;
        const existing = await prisma.alertEvent.findFirst({
          where: { type: "pipeline_stale", query: "__pipeline__", resolved: false },
        });
        if (existing) {
          await prisma.alertEvent.update({
            where: { id: existing.id },
            data: { message: msg, severity: "critical", snapshotAt: weekStart },
          });
        } else {
          await prisma.alertEvent.create({
            data: { type: "pipeline_stale", query: "__pipeline__", severity: "critical", message: msg, snapshotAt: weekStart },
          });
        }
      } else {
        // 数据已恢复 → 自动关闭陈旧告警，避免历史告警永久挂在日常告警列表里
        await prisma.alertEvent.updateMany({
          where: { type: "pipeline_stale", query: "__pipeline__", resolved: false },
          data: { resolved: true },
        });
      }
    } catch (e) {
      console.warn("[ai-briefing] 陈旧告警生命周期处理失败:", e);
    }

    const [
      thisWeekAgg,
      lastWeekAgg,
      top3Count,
      pipeline,
      siteRecords,
      siteList,
      nearMissRows,
      top10Rows,
      activeAlerts,
      risingTrends,
    ] = await Promise.all([
      prisma.searchQuery.aggregate({
        where: { snapshotAt: weekStart, country: "global" },
        _sum: { clicks: true, impressions: true },
        _avg: { position: true, ctr: true },
        _count: true,
      }),
      prisma.searchQuery.aggregate({
        where: { snapshotAt: lastWeekStart, country: "global" },
        _sum: { clicks: true, impressions: true },
        _avg: { position: true, ctr: true },
      }),
      prisma.rankingSnapshot.count({ where: { snapshotAt: weekStart, position: { lte: 3 } } }),
      prisma.pipelineStatus.findUnique({ where: { key: "gsc_pull" } }),
      prisma.siteMetric.findMany({ where: { weekStart }, orderBy: { impressions: "desc" } }),
      prisma.site.findMany({ orderBy: { slug: "asc" } }),
      // 🔴 2026-11-27：near-miss（临门一脚）从 P4-10 放宽到 P4-30 + imp>=5。
      //   原 P4-10 门槛下本站长年为空（最优真实词 ~P11-20），等于监控形同虚设。
      //   P4-30 + imp>=5 才能覆盖「推一把进首页」的候选 window，同时滤掉低样本噪声。
      //   注意：position 只是 GSC 快照代理值，命中≠该词的家，选词仍需人工过样本。
      prisma.searchQuery.findMany({
        where: {
          snapshotAt: weekStart,
          country: "global",
          position: { gte: 4, lte: 30 },
          impressions: { gte: 5 },
        },
        orderBy: { impressions: "desc" },
        take: 20,
        select: { query: true, impressions: true, clicks: true, ctr: true, position: true },
      }),
      prisma.searchQuery.findMany({
        where: { snapshotAt: weekStart, country: "global", position: { lte: 10 }, impressions: { gte: 20 } },
        orderBy: { impressions: "desc" },
        take: 100,
        select: { query: true, impressions: true, clicks: true, ctr: true, position: true },
      }),
      prisma.alertEvent.findMany({
        where: { resolved: false },
        orderBy: { createdAt: "desc" },
        take: 12,
        select: { type: true, severity: true, query: true, message: true, createdAt: true },
      }),
      prisma.searchTrend.findMany({
        where: { weekStart, source: "gsc", growth: { gt: 0 } },
        orderBy: { growth: "desc" },
        take: 10,
        select: { query: true, count: true, previousCount: true, growth: true },
      }),
    ]);

    // ── 管道健康 ──
    const lastSuccessAt = pipeline?.lastSuccessAt ?? null;
    const lastError = pipeline?.lastError ?? null;
    // 注意：?heal=1 补拉成功后 lastSuccessAt 会略晚于本次请求的 now，差值可能为负 → 夹到 0
    const freshnessDays = lastSuccessAt
      ? Math.max(0, Math.floor((now.getTime() - new Date(lastSuccessAt).getTime()) / 86400000))
      : null;
    let pipelineHealth: "healthy" | "stale" | "error" = "healthy";
    if (lastError && (freshnessDays === null || freshnessDays > 8)) pipelineHealth = "error";
    else if (freshnessDays === null || freshnessDays > 8) pipelineHealth = "stale";

    // ── Cron 派发诊断 ──
    // pull-gsc-data 在鉴权通过后立即写 lastRunAt（route.ts 第 213 行），lastSuccessAt 仅在完整成功后写。
    // 因此两者差值可以区分两类完全不同的故障：
    //   gap≈0  → handler 最后一次运行就是最后一次成功 ⇒ 此后没有任何调用到达函数 ⇒ 调度派发/Cloudflare 拦截问题
    //   gap>0  → handler 运行过但没成功 ⇒ 代码或依赖问题（且 lastError 应为非 null，若为 null 说明失败路径漏记）
    const lastRunAt = pipeline?.lastRunAt ?? null;
    const runVsSuccessGapHours =
      lastRunAt && lastSuccessAt
        ? Math.round(((new Date(lastRunAt).getTime() - new Date(lastSuccessAt).getTime()) / 3600000) * 10) / 10
        : null;
    let cronDiagnosis: string;
    if (!lastRunAt) {
      cronDiagnosis = "lastRunAt 为空：handler 从未执行过（cron 与手动均未到达函数）";
    } else if (!lastSuccessAt) {
      cronDiagnosis = `handler 执行过(${new Date(lastRunAt).toISOString()})但从未成功`;
    } else if (runVsSuccessGapHours !== null && runVsSuccessGapHours > 0.5) {
      cronDiagnosis = `cron 已派发但执行失败：最近运行 ${new Date(lastRunAt).toISOString()} 比最后成功晚 ${runVsSuccessGapHours}h → 排查代码/依赖${lastError ? "" : "（注意 lastError 为 null，失败路径漏记了错误）"}`;
    } else {
      // ⚠️ 2026-12-24 更新：主站已从 Vercel 迁至 Netlify，Vercel 三项目已删除。
      // 现在**不存在平台自带的 cron**，所有周期任务统一由 GitHub Actions 驱动：
      //   · .github/workflows/seo-cron.yml  每日 UTC 05:10（门禁 + 拉数据 + 简报 + GEO 日审）
      //   · .github/workflows/sync-data.yml 每日 UTC 18:00
      //   · .github/workflows/generate-content.yml 每周日 UTC 19:00
      // 因此「长时间无运行」的正确排查方向是 GitHub Actions 的运行记录，
      // **不要再去 Vercel 项目 Crons 页签看**（项目已不存在），也不要怀疑 Cloudflare：
      // craftisle.com 的 DNS 已指向 Netlify 且不经过 CF 代理，CF 不在链路上。
      cronDiagnosis = `cron 未派发：最近运行(${new Date(lastRunAt).toISOString()})即最后成功。平台自带 cron 已随 Vercel 删除，周期任务现由 GitHub Actions 承担（seo-cron.yml 每日 UTC 05:10）⇒ 请查该仓库 Actions 页面的运行记录；若 workflow 被「60 天无提交自动停用」，点一次 Enable workflow 即可。`;
    }

    // 注：陈旧告警的生命周期处理已上移到 Promise.all 之前（见下方 heal 之后的告警块），
    // 否则 alertEvent.findMany 会先于「关闭告警」执行，导致本次响应仍返回已过期告警。

    // ── 总览 + 环比 ──
    const tw = {
      impressions: thisWeekAgg._sum.impressions ?? 0,
      clicks: thisWeekAgg._sum.clicks ?? 0,
      avgPosition: thisWeekAgg._avg.position ?? 0,
      avgCtr: thisWeekAgg._avg.ctr ?? 0,
      queryCount: thisWeekAgg._count,
    };
    const lw = {
      impressions: lastWeekAgg._sum.impressions ?? 0,
      clicks: lastWeekAgg._sum.clicks ?? 0,
      avgPosition: lastWeekAgg._avg.position ?? 0,
      avgCtr: lastWeekAgg._avg.ctr ?? 0,
    };
    const pct = (c: number, p: number) => (p > 0 ? Math.round(((c - p) / p) * 100) : 0);

    // ── 每子站(零曝光也全列出) ──
    const totalImpr = siteRecords.reduce((s, m) => s + m.impressions, 0);
    // 🔴 2026-11-03：页面级归因（PageMetric）—— 一次性取回，按 siteId 分组。
    //   SiteMetric.uniquePages 只给「有几个页有曝光」，这里补上「是哪几页」。
    //   没有它就无法定位「哪一页在涨/掉」，「有曝光的加量、没曝光的停用」无从执行。
    const topPagesBySite = new Map<
      string,
      Array<{ page: string; impressions: number; clicks: number; position: number; queryCount: number }>
    >();
    try {
      const pageRows = await prisma.pageMetric.findMany({
        where: { weekStart },
        orderBy: { impressions: "desc" },
        select: { siteId: true, page: true, impressions: true, clicks: true, position: true, queryCount: true },
      });
      for (const r of pageRows) {
        const arr = topPagesBySite.get(r.siteId) ?? [];
        if (arr.length >= 5) continue; // 每站只留前 5
        arr.push({
          page: r.page,
          impressions: r.impressions,
          clicks: r.clicks,
          position: Math.round(r.position * 10) / 10,
          queryCount: r.queryCount,
        });
        topPagesBySite.set(r.siteId, arr);
      }
    } catch {
      // 🔴 静默 catch 会把「PageMetric 还没数据」伪装成「各站无页面曝光」——
      //   显式标出来（下面的 pagesAttributionNote），别让报表读者误判。
    }
    const pagesAttributionNote = topPagesBySite.size
      ? undefined
      : "页面级归因（PageMetric）暂无数据 —— 需 cron 跑过一次 pull-gsc-data 才有。这是「还没数据」，不是「没有页面曝光」。";

    const sites = siteList.map((s) => {
      const m = siteRecords.find((r) => r.siteId === s.id);
      let topQueries: Array<{ query: string; impressions: number; clicks: number; position: number }> = [];
      let topQueriesParseOk = true;
      if (m?.topQueries) {
        try {
          topQueries = (JSON.parse(m.topQueries as string) || []).slice(0, 5);
        } catch (e) {
          // 🔴 DEBT-22：静默 catch 会把「JSON 写坏」伪装成「该子站无查询」。
          //   影响面是全部 8 个子站的展示数据，且无法从响应上区分。
          topQueriesParseOk = false;
          console.error(
            `[ai-briefing] 子站 ${s.slug} 的 topQueries JSON 解析失败：`,
            e instanceof Error ? e.message : String(e)
          );
        }
      }
      return {
        slug: s.slug,
        name: s.name,
        host: s.host,
        impressions: m?.impressions ?? 0,
        clicks: m?.clicks ?? 0,
        avgPosition: m ? Math.round(m.avgPosition * 10) / 10 : 0,
        avgCtr: m ? Math.round(m.avgCtr * 10000) / 100 : 0,
        queryCount: m?.queryCount ?? 0,
        uniquePages: m?.uniquePages ?? 0,
        share: totalImpr > 0 && m ? Math.round((m.impressions / totalImpr) * 1000) / 10 : 0,
        topQueries,
        topQueriesParseOk,
        // 🔴 2026-11-03：页面级归因（PageMetric）。
        //   SiteMetric.uniquePages 只给「有几个页有曝光」，这里补上「是哪几页」。
        //   没有它就无法定位「哪一页在涨/掉」，「有曝光的加量、没曝光的停用」无从执行。
        topPages: topPagesBySite.get(s.id) ?? [],
      };
    });

    // ── 低 CTR 词(P≤10 且曝光≥20,按「错失点击」= 曝光×(基准CTR−实际CTR) 降序) ──
    const lowCtrQueries = top10Rows
      .map((r) => {
        const bench = benchmarkCtr(r.position);
        const missed = Math.round(r.impressions * Math.max(0, bench - r.ctr));
        return {
          query: r.query,
          position: Math.round(r.position * 10) / 10,
          ctr: Math.round(r.ctr * 10000) / 100,
          benchmarkCtr: Math.round(bench * 10000) / 100,
          impressions: r.impressions,
          missedClicks: missed,
        };
      })
      .filter((r) => r.missedClicks > 0)
      .sort((a, b) => b.missedClicks - a.missedClicks)
      .slice(0, 10);

    // ── 优化器 / 覆盖层状态 ──
    let overrides: Array<{ route: string; title: string | null; description: string | null; provenance: string; lastOptimized: string | null }> = [];
    let overridesQueryOk = true;
    let overridesQueryError: string | null = null;
    try {
      const rows = await prisma.$queryRawUnsafe<Array<{
        route: string; title: string | null; description: string | null; provenance: string; last_optimized: Date | null;
      }>>(`SELECT route, title, description, provenance, last_optimized FROM page_meta_override`);
      overrides = rows.map((r) => ({
        route: r.route,
        title: r.title,
        description: r.description,
        provenance: r.provenance,
        lastOptimized: r.last_optimized ? new Date(r.last_optimized).toISOString() : null,
      }));
    } catch (e) {
      // 🔴 DEBT-14/22：原注释写「表尚未创建(惰性建表) = 覆盖层为空」——
      //   这**把推测当成了结论**。查询失败与表不存在必须能被区分，
      //   否则 overrideCount=0 无法自证，整条 auto-tune 闭环的成功判据失效
      //   （实测线上曾出现 overrideCount=0 且 health=healthy 同时成立）。
      overridesQueryOk = false;
      overridesQueryError = e instanceof Error ? e.message : String(e);
      console.error("[ai-briefing] page_meta_override 查询失败：", overridesQueryError);
    }

    const zeroImpressionSites = sites.filter((s) => s.impressions === 0).map((s) => s.slug);
    const briefing = {
      generatedAt: now.toISOString(),
      // 🔴 DEBT-26：`dataSnapshotAt` 是**实际入库的最新快照日**（可能落后于本周一），
      //   `usingLatestAvailableSnapshot=true` 表示本周快照还没写进来，
      //   此时 overall 的「本周 vs 上周」跌幅**不可当成暴跌来读**。
      dataSnapshotAt: weekStart.toISOString(),
      usingLatestAvailableSnapshot: !isCurrentWeek,
      weekStart: weekStart.toISOString(),
      pipeline: {
        health: pipelineHealth,
        lastSuccessAt: lastSuccessAt ? new Date(lastSuccessAt).toISOString() : null,
        lastRunAt: lastRunAt ? new Date(lastRunAt).toISOString() : null,
        runVsSuccessGapHours,
        cronDiagnosis,
        lastError,
        freshnessDays,
        lastQueryCount: pipeline?.lastQueryCount ?? null,
        gscConfigured: pipeline?.lastConfigured ?? null,
      },
      heal,
      catchup,
      overall: {
        ...tw,
        top3Count,
        changes: {
          impressionsPct: pct(tw.impressions, lw.impressions),
          clicksPct: pct(tw.clicks, lw.clicks),
          positionChange: Math.round((tw.avgPosition - lw.avgPosition) * 10) / 10,
        },
        lastWeek: lw,
      },
      sites,
      nearMissQueries: nearMissRows.map((r) => ({
        query: r.query,
        position: Math.round(r.position * 10) / 10,
        impressions: r.impressions,
        clicks: r.clicks,
      })),
      lowCtrQueries,
      activeAlerts: activeAlerts.map((a) => ({
        type: a.type,
        severity: a.severity,
        query: a.query,
        message: a.message,
        createdAt: a.createdAt.toISOString(),
      })),
      risingQueries: risingTrends.map((t) => ({
        query: t.query,
        count: t.count,
        previousCount: t.previousCount,
        growthPct: t.growth != null ? Math.round(t.growth * 100) : null,
      })),
      optimizer: {
        pageMetaBaseRoutes: Object.keys(PAGE_META_BASE),
        protectedRoutes: Array.from(PROTECTED_ROUTES),
        autoApplyCron: true, // vercel.json: /api/cron/auto-optimize?apply=1 每周一 07:00 UTC
        overrideCount: overrides.length,
        // 🔴 DEBT-22：这两个布尔位是「查询是否真的成功」的自证信号。
        //   overrideCount=0 且 overridesQueryOk=false ⇒ 是故障，不是「无覆盖」。
        overridesQueryOk,
        overridesQueryError,
        overrides,
      },
      focus: {
        zeroImpressionSites,
        biggestNearMiss: nearMissRows[0]
          ? { query: nearMissRows[0].query, position: Math.round(nearMissRows[0].position * 10) / 10, impressions: nearMissRows[0].impressions }
          : null,
        biggestCtrMiss: lowCtrQueries[0] ?? null,
      },
      // 🔴 2026-11-03：页面级归因自证位。空数组 + 有 note ⇒ 还没数据（不是「没页面曝光」）。
      pagesAttribution: {
        sitesWithData: topPagesBySite.size,
        note: pagesAttributionNote,
      },
      endpoints: {
        deepGapAnalysis: "/api/analytics/topical-gaps",
        perSiteDetail: "/api/analytics/network?site=<slug>",
        pageAttribution: "/api/analytics/pages?site=<slug>", // 🔴 2026-11-03 页面级归因
        manualApply: "/api/cron/auto-optimize?apply=1&secret=<CRON_SECRET>",
      },
    };

    if (wantMarkdown) {
      return new NextResponse(renderMarkdown(briefing), {
        headers: { "Content-Type": "text/markdown; charset=utf-8" },
      });
    }
    return NextResponse.json(briefing);
  } catch (error: any) {
    console.error("[AI Briefing] Error:", error);
    return NextResponse.json({ error: error?.message || String(error) }, { status: 500 });
  }
}

type Briefing = {
  generatedAt: string;
  dataSnapshotAt: string;
  usingLatestAvailableSnapshot: boolean;
  weekStart: string;
  pipeline: { health: string; lastSuccessAt: string | null; lastRunAt: string | null; runVsSuccessGapHours: number | null; cronDiagnosis: string; lastError: string | null; freshnessDays: number | null; lastQueryCount: number | null; gscConfigured: boolean | null };
  heal: { triggered: boolean; ok: boolean | null; status: number | null; note: string };
  catchup?: Array<{ job: string; ok: boolean | null; note: string }>;
  overall: { impressions: number; clicks: number; avgPosition: number; avgCtr: number; queryCount: number; top3Count: number; changes: { impressionsPct: number; clicksPct: number; positionChange: number }; lastWeek: { impressions: number; clicks: number } };
  sites: Array<{ slug: string; name: string; host: string; impressions: number; clicks: number; avgPosition: number; avgCtr: number; queryCount: number; uniquePages: number; share: number; topQueries: Array<{ query: string; impressions: number; clicks: number; position: number }>; topQueriesParseOk: boolean; topPages: Array<{ page: string; impressions: number; clicks: number; position: number; queryCount: number }> }>;
  nearMissQueries: Array<{ query: string; position: number; impressions: number; clicks: number }>;
  lowCtrQueries: Array<{ query: string; position: number; ctr: number; benchmarkCtr: number; impressions: number; missedClicks: number }>;
  activeAlerts: Array<{ type: string; severity: string; query: string; message: string; createdAt: string }>;
  risingQueries: Array<{ query: string; count: number; previousCount: number | null; growthPct: number | null }>;
  optimizer: { pageMetaBaseRoutes: string[]; protectedRoutes: string[]; autoApplyCron: boolean; overrideCount: number; overridesQueryOk: boolean; overridesQueryError: string | null; overrides: Array<{ route: string; title: string | null; description: string | null; provenance: string; lastOptimized: string | null }> };
  focus: { zeroImpressionSites: string[]; biggestNearMiss: { query: string; position: number; impressions: number } | null; biggestCtrMiss: { query: string; position: number; ctr: number; benchmarkCtr: number; impressions: number; missedClicks: number } | null };
  endpoints: Record<string, string>;
};

function fmt(n: number): string {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + "M";
  if (n >= 1000) return (n / 1000).toFixed(1) + "K";
  return String(n);
}

function renderMarkdown(b: Briefing): string {
  const L: string[] = [];
  L.push(`# Craftisle SEO AI 简报`);
  L.push(``);
  L.push(`生成: ${b.generatedAt} | 数据周: ${b.weekStart.slice(0, 10)} | 管道: ${b.pipeline.health}${b.pipeline.freshnessDays != null ? `(${b.pipeline.freshnessDays}天前成功)` : "(从未成功)"}${b.pipeline.lastError ? ` | 上次错误: ${b.pipeline.lastError}` : ""}`);
  L.push(``);
  L.push(`- Cron 派发诊断: ${b.pipeline.cronDiagnosis}`);
  if (b.heal?.triggered) L.push(`- 本次自愈: ${b.heal.ok ? "成功" : "失败"} — ${b.heal.note}`);
  if (b.catchup && b.catchup.length > 0) {
    L.push(`## Cron 补跑(绕 CF)`);
    for (const c of b.catchup) L.push(`- ${c.job}: ${c.ok ? "成功" : "失败"} — ${c.note}`);
  }
  L.push(``);
  L.push(`## 总览(本周 GSC)`);
  const o = b.overall;
  L.push(`- 曝光 ${fmt(o.impressions)}(${o.changes.impressionsPct >= 0 ? "+" : ""}${o.changes.impressionsPct}%) | 点击 ${fmt(o.clicks)}(${o.changes.clicksPct >= 0 ? "+" : ""}${o.changes.clicksPct}%) | 均排名 ${o.avgPosition.toFixed(1)}(Δ${o.changes.positionChange}) | CTR ${(o.avgCtr * 100).toFixed(2)}% | 查询 ${o.queryCount} 个 | Top3 ${o.top3Count} 个`);
  L.push(``);
  L.push(`## 子站表现(8 站全量,含零曝光)`);
  L.push(`| 站点 | 曝光 | 点击 | 均排名 | CTR% | 查询 | 页面 | 份额% |`);
  L.push(`|---|---|---|---|---|---|---|---|`);
  for (const s of b.sites) {
    L.push(`| ${s.name} (${s.host}) | ${fmt(s.impressions)} | ${fmt(s.clicks)} | ${s.avgPosition || "—"} | ${s.avgCtr} | ${s.queryCount} | ${s.uniquePages} | ${s.share} |`);
  }
  L.push(``);
  if (b.nearMissQueries.length > 0) {
    L.push(`## 临门一脚词(P4-30/imp>=5,推一把上首页)`);
    L.push(`| 查询 | 排名 | 曝光 | 点击 |`);
    L.push(`|---|---|---|---|`);
    for (const q of b.nearMissQueries) {
      L.push(`| ${q.query} | P${q.position} | ${fmt(q.impressions)} | ${fmt(q.clicks)} |`);
    }
    L.push(``);
  }
  if (b.lowCtrQueries.length > 0) {
    L.push(`## 低 CTR 词(P≤10,重写标题即涨点击)`);
    L.push(`| 查询 | 排名 | CTR% | 基准% | 曝光 | 错失点击 |`);
    L.push(`|---|---|---|---|---|---|`);
    for (const q of b.lowCtrQueries) {
      L.push(`| ${q.query} | P${q.position} | ${q.ctr} | ${q.benchmarkCtr} | ${fmt(q.impressions)} | ~${q.missedClicks} |`);
    }
    L.push(``);
  }
  if (b.risingQueries.length > 0) {
    L.push(`## 上升词(周环比)`);
    L.push(b.risingQueries.map((q) => `- ${q.query}: ${q.previousCount ?? 0} → ${q.count}(+${q.growthPct}%)`).join("\n"));
    L.push(``);
  }
  L.push(`## 活跃告警(${b.activeAlerts.length} 条)`);
  if (b.activeAlerts.length === 0) L.push(`- 无 ✅`);
  else for (const a of b.activeAlerts) L.push(`- [${a.severity}] ${a.message}`);
  L.push(``);
  L.push(`## 优化器状态`);
  L.push(`- 可自动改写路由(${b.optimizer.pageMetaBaseRoutes.length}): ${b.optimizer.pageMetaBaseRoutes.join(", ")}`);
  L.push(`- 护栏路由(永不自动改写): ${b.optimizer.protectedRoutes.join(", ") || "无"}`);
  L.push(`- 周一自动落库: ${b.optimizer.autoApplyCron ? "已启用(vercel.json ?apply=1)" : "未启用"}`);
  L.push(`- 已生效覆盖: ${b.optimizer.overrideCount} 条`);
  for (const ov of b.optimizer.overrides) {
    L.push(`  - ${ov.route} → ${ov.title ?? "(仅描述)"} [${ov.provenance}] ${ov.lastOptimized?.slice(0, 10) ?? ""}`);
  }
  L.push(``);
  L.push(`## AI 行动焦点`);
  if (b.focus.zeroImpressionSites.length > 0) L.push(`- 零曝光子站(${b.focus.zeroImpressionSites.length}): ${b.focus.zeroImpressionSites.join(", ")} → 索引急救(sitemap/内链/robots)`);
  if (b.focus.biggestNearMiss) L.push(`- 最大近失机会: "${b.focus.biggestNearMiss.query}" P${b.focus.biggestNearMiss.position}(${fmt(b.focus.biggestNearMiss.impressions)}曝光)`);
  if (b.focus.biggestCtrMiss) L.push(`- 最大 CTR 损失: "${b.focus.biggestCtrMiss.query}" P${b.focus.biggestCtrMiss.position},CTR ${b.focus.biggestCtrMiss.ctr}% vs 基准 ${b.focus.biggestCtrMiss.benchmarkCtr}% → 重写标题`);
  L.push(``);
  L.push(`> 深度差距分析: ${b.endpoints.deepGapAnalysis} | 单站详情: ${b.endpoints.perSiteDetail} | 手动落库: auto-optimize?apply=1`);
  return L.join("\n");
}
