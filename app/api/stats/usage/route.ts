import { NextResponse } from "../../../../lib/api-compat";
import { prisma } from "../../../../lib/db";
import { ensureClientEventTable } from "../../../../lib/events";

/**
 * GET /api/stats/usage —— 站内匿名事件聚合（工具使用漏斗），公开只读、无 PII。
 *
 * 数据源 client_event（/api/e 写入）：tool_view / tool_start / tool_complete /
 * tool_rating / save_collect / save_remove …
 * 只输出聚合数字（不含 anon_id、不含路径明细），供监控工作台周报与运营看板读取。
 * 口径：近 N 天（?days=7|30|90，默认 30，最大 90）；全部按 UTC 日切分。
 * 缓存 5 分钟（Cache-Control），防止被反复打库。
 */
export const dynamic = "force-dynamic";

type Row = { name: string; n: bigint | number };
type ToolRow = { tool_id: string; name: string; n: bigint | number };
type DayRow = { d: string; name: string; n: bigint | number };

function num(x: bigint | number | string | null | undefined): number {
  if (typeof x === "bigint") return Number(x);
  const v = Number(x ?? 0);
  return Number.isFinite(v) ? v : 0;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const rawDays = Number(url.searchParams.get("days") || 30);
  const days = [7, 30, 90].includes(rawDays) ? rawDays : 30;

  const empty = {
    ok: true,
    days,
    hasData: false,
    totals: {} as Record<string, number>,
    funnel: { views: 0, starts: 0, completes: 0, startRate: 0, completeRate: 0 },
    ratings: { up: 0, down: 0 },
    events: [] as Array<{ name: string; n: number; users: number }>,
    zeroResultSearches: [] as Array<{ q: string; n: number }>,
    aiReferrals: [] as Array<{ source: string; n: number }>,
    outbound: [] as Array<{ domain: string; n: number }>,
    topTools: [] as Array<{ id: string; views: number; starts: number; completes: number; completeRate: number }>,
    daily: [] as Array<{ date: string; views: number; starts: number; completes: number }>,
    generatedAt: new Date().toISOString(),
  };

  try {
    await ensureClientEventTable();

    // 用 "interval" 拼字符串不安全 → 用参数化分钟数
    const minutes = days * 24 * 60;
    const totalsRows = await prisma.$queryRawUnsafe<Row[]>(
      `SELECT name, count(*) AS n FROM client_event
        WHERE created_at > now() - ($1::int * interval '1 minute')
        GROUP BY name`,
      minutes,
    );
    if (!totalsRows.length) {
      const res = NextResponse.json(empty);
      res.headers.set("Cache-Control", "public, max-age=300");
      return res;
    }

    const toolRows = await prisma.$queryRawUnsafe<ToolRow[]>(
      `SELECT tool_id, name, count(*) AS n FROM client_event
        WHERE created_at > now() - ($1::int * interval '1 minute') AND tool_id <> ''
        GROUP BY tool_id, name`,
      minutes,
    );
    const dayRows = await prisma.$queryRawUnsafe<DayRow[]>(
      `SELECT to_char(date_trunc('day', created_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS d, name, count(*) AS n
         FROM client_event
        WHERE created_at > now() - ($1::int * interval '1 minute')
        GROUP BY 1, 2
        ORDER BY 1`,
      minutes,
    );
    const ratingRows = await prisma.$queryRawUnsafe<Array<{ v: string; n: bigint | number }>>(
      `SELECT coalesce(props->>'rating', '') AS v, count(*) AS n FROM client_event
        WHERE created_at > now() - ($1::int * interval '1 minute') AND name = 'tool_rating'
        GROUP BY 1`,
      minutes,
    );

    // B2（2027-01-02）：事件分布 / 零结果搜索 / AI 引荐 / 外链点击（供工作台与 B5 选题）
    const eventRows = await prisma.$queryRawUnsafe<Array<{ name: string; n: bigint | number; u: bigint | number }>>(
      `SELECT name, count(*) AS n, count(distinct anon_id) AS u FROM client_event
        WHERE created_at > now() - ($1::int * interval '1 minute')
        GROUP BY name ORDER BY n DESC`,
      minutes,
    );
    const zeroSearchRows = await prisma.$queryRawUnsafe<Array<{ q: string; n: bigint | number }>>(
      `SELECT q, count(*) AS n FROM (
         SELECT props->>'q' AS q FROM client_event
          WHERE created_at > now() - ($1::int * interval '1 minute')
            AND name = 'search' AND props->>'results' = '0'
       ) t WHERE coalesce(q, '') <> '' GROUP BY q ORDER BY n DESC LIMIT 20`,
      minutes,
    );
    const aiRefRows = await prisma.$queryRawUnsafe<Array<{ s: string; n: bigint | number }>>(
      `SELECT coalesce(props->>'source', '') AS s, count(*) AS n FROM client_event
        WHERE created_at > now() - ($1::int * interval '1 minute') AND name = 'ai_referral'
        GROUP BY 1 ORDER BY n DESC LIMIT 20`,
      minutes,
    );
    const outboundRows = await prisma.$queryRawUnsafe<Array<{ d: string; n: bigint | number }>>(
      `SELECT coalesce(props->>'link_domain', '') AS d, count(*) AS n FROM client_event
        WHERE created_at > now() - ($1::int * interval '1 minute') AND name = 'outbound_click'
        GROUP BY 1 ORDER BY n DESC LIMIT 20`,
      minutes,
    );

    const totals: Record<string, number> = {};
    for (const r of totalsRows) totals[r.name] = num(r.n);

    const perTool = new Map<string, { views: number; starts: number; completes: number }>();
    for (const r of toolRows) {
      const t = perTool.get(r.tool_id) || { views: 0, starts: 0, completes: 0 };
      if (r.name === "tool_view") t.views += num(r.n);
      else if (r.name === "tool_start") t.starts += num(r.n);
      else if (r.name === "tool_complete") t.completes += num(r.n);
      perTool.set(r.tool_id, t);
    }
    const topTools = [...perTool.entries()]
      .map(([id, t]) => ({
        id,
        ...t,
        completeRate: t.views ? Math.round((t.completes / t.views) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.completes - a.completes || b.views - a.views)
      .slice(0, 30);

    const dayMap = new Map<string, { views: number; starts: number; completes: number }>();
    for (const r of dayRows) {
      const d = dayMap.get(r.d) || { views: 0, starts: 0, completes: 0 };
      if (r.name === "tool_view") d.views += num(r.n);
      else if (r.name === "tool_start") d.starts += num(r.n);
      else if (r.name === "tool_complete") d.completes += num(r.n);
      dayMap.set(r.d, d);
    }
    const daily = [...dayMap.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, v]) => ({ date, ...v }));

    let up = 0;
    let down = 0;
    for (const r of ratingRows) {
      if (r.v === "up") up += num(r.n);
      else if (r.v === "down") down += num(r.n);
    }

    const views = totals.tool_view || 0;
    const starts = totals.tool_start || 0;
    const completes = totals.tool_complete || 0;
    const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);

    const res = NextResponse.json({
      ok: true,
      days,
      hasData: true,
      totals,
      funnel: { views, starts, completes, startRate: pct(starts, views), completeRate: pct(completes, views) },
      ratings: { up, down },
      events: eventRows.map((r) => ({ name: r.name, n: num(r.n), users: num(r.u) })),
      zeroResultSearches: zeroSearchRows.filter((r) => r.q).map((r) => ({ q: r.q, n: num(r.n) })),
      aiReferrals: aiRefRows.filter((r) => r.s).map((r) => ({ source: r.s, n: num(r.n) })),
      outbound: outboundRows.filter((r) => r.d).map((r) => ({ domain: r.d, n: num(r.n) })),
      topTools,
      daily,
      generatedAt: new Date().toISOString(),
    });
    res.headers.set("Cache-Control", "public, max-age=300");
    return res;
  } catch (err) {
    console.error("usage stats failed:", err);
    return NextResponse.json({ ...empty, ok: false, error: "stats unavailable" });
  }
}
