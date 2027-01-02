import { NextResponse } from "../../../../lib/api-compat";
import { readEnv } from "../../../../lib/runtime-env";
import { runPipelineAll, confirmPublish, pipelineStatus, pipelineSnapshot } from "../../../../lib/directory-pipeline";

/**
 * 目录自动流水线接口（2027-01-02）
 * POST /api/directory/pipeline?secret=CRON_SECRET
 *   body { action: "run" }                         —— 一轮：补发积压邮件 + 预审/扫描/结论 + 到点复验
 *   body { action: "confirm", published: [...], removed: [...] }
 *                                                   —— GitHub Actions 把通过条目写进 data/new-listings.json、
 *                                                      部署成功后再回调：落 published 状态 + 发通过回信（含徽章 + 报告）
 *   body { action: "status" }                      —— 各状态计数 + 最近 20 条（邮箱脱敏），给流水线日志/排障
 *
 * 鉴权与 /api/cron/* 一致：query `secret` 必须等于 Workers 机密 CRON_SECRET
 * （同一份 secret 在 GitHub 仓库 secrets 里，由 .github/workflows/directory-pipeline.yml 调用）。
 */
export const dynamic = "force-dynamic";

function isAuthorized(req: Request): boolean {
  const secret = readEnv("CRON_SECRET") || "";
  if (!secret) return false;
  const url = new URL(req.url);
  const given = url.searchParams.get("secret") || req.headers.get("x-pipeline-secret") || "";
  return given === secret;
}

function clampInt(v: unknown, min: number, max: number, dflt: number): number {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : dflt;
}

export async function POST(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const action = String(body.action || "run");
  try {
    if (action === "run") {
      const res = await runPipelineAll({
        triageLimit: clampInt(body.triageLimit, 0, 6, 3),
        recheckLimit: clampInt(body.recheckLimit, 0, 4, 2),
      });
      return NextResponse.json(res);
    }
    if (action === "confirm") {
      const published = Array.isArray(body.published) ? body.published : [];
      const removed = Array.isArray(body.removed) ? body.removed : [];
      const out = await confirmPublish(published, removed);
      return NextResponse.json({ ok: true, ...out });
    }
    if (action === "status") {
      return NextResponse.json(await pipelineStatus());
    }
    if (action === "snapshot") {
      // B3：无 PII 的精简快照，供 workflow 写进 data/directory-pipeline-status.json
      return NextResponse.json(await pipelineSnapshot());
    }
    return NextResponse.json({ ok: false, error: "unknown_action" }, { status: 400 });
  } catch (err) {
    console.error("[directory-pipeline] failed:", err);
    return NextResponse.json(
      { ok: false, error: String((err as Error)?.message || err).slice(0, 300) },
      { status: 500 },
    );
  }
}
