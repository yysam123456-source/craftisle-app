import { NextRequest, NextResponse } from "../../../../lib/api-compat";
import { readEnv } from "../../../../lib/runtime-env";
import { prisma } from "../../../../lib/db";

/**
 * GET /api/feedback/summary?secret=CRON_SECRET（B3，2027-01-03）
 *
 * 给工作台 kernel/feedback_view.py 用的反馈汇总：报错 Top 工具 + 最近报错 + 最近一句话需求。
 * 由 .github/workflows/feedback-snapshot.yml 每日写进 data/feedback-summary.json。
 *
 * 口径（隐私）：只聚合 tool_id / message 截断 / created_at 与需求 query/source；
 * **不返回 email、不返回 UA、不返回页面路径**。
 * 鉴权与 /api/directory/pipeline 一致：query `secret` === CRON_SECRET，否则 401。
 */
export const dynamic = "force-dynamic";

function isAuthorized(req: NextRequest): boolean {
  const secret = readEnv("CRON_SECRET") || "";
  if (!secret) return false;
  const url = new URL(req.url);
  const given = url.searchParams.get("secret") || req.headers.get("x-summary-secret") || "";
  return given === secret;
}

async function safeQuery<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    console.warn("[feedback-summary] query skipped:", String((err as Error)?.message || err).slice(0, 160));
    return fallback;
  }
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const counts = await safeQuery(async () => {
    const err = await prisma.$queryRawUnsafe<Array<{ n: number }>>(`SELECT count(*)::int AS n FROM tool_error_report`);
    const reqs = await prisma.$queryRawUnsafe<Array<{ n: number }>>(`SELECT count(*)::int AS n FROM tool_request`);
    return { tool_error: err?.[0]?.n ?? 0, tool_request: reqs?.[0]?.n ?? 0 };
  }, { tool_error: 0, tool_request: 0 });

  const topErrorTools = await safeQuery(async () => {
    const rows = await prisma.$queryRawUnsafe<Array<{ tool_id: string; n: number }>>(
      `SELECT COALESCE(NULLIF(tool_id, ''), 'unknown') AS tool_id, count(*)::int AS n
         FROM tool_error_report GROUP BY 1 ORDER BY n DESC LIMIT 10`,
    );
    return (rows || []).map((r) => ({ tool_id: String(r.tool_id || "unknown"), n: Number(r.n) || 0 }));
  }, [] as Array<{ tool_id: string; n: number }>);

  const recentErrors = await safeQuery(async () => {
    const rows = await prisma.$queryRawUnsafe<Array<{ id: string; tool_id: string; message: string; created_at: Date }>>(
      `SELECT id, tool_id, left(message, 140) AS message, created_at
         FROM tool_error_report ORDER BY created_at DESC LIMIT 15`,
    );
    return (rows || []).map((r) => ({
      id: String(r.id || ""),
      tool_id: String(r.tool_id || ""),
      message: String(r.message || ""),
      created_at: r.created_at ? new Date(r.created_at).toISOString() : "",
    }));
  }, [] as Array<{ id: string; tool_id: string; message: string; created_at: string }>);

  const recentRequests = await safeQuery(async () => {
    const rows = await prisma.$queryRawUnsafe<Array<{ id: string; query: string; source: string; created_at: Date }>>(
      `SELECT id, left(query, 140) AS query, source, created_at
         FROM tool_request ORDER BY created_at DESC LIMIT 15`,
    );
    return (rows || []).map((r) => ({
      id: String(r.id || ""),
      query: String(r.query || ""),
      source: String(r.source || "unknown"),
      created_at: r.created_at ? new Date(r.created_at).toISOString() : "",
    }));
  }, [] as Array<{ id: string; query: string; source: string; created_at: string }>);

  return NextResponse.json({
    updatedAt: new Date().toISOString(),
    counts,
    topErrorTools,
    recentErrors,
    recentRequests,
  });
}
