import { NextRequest, NextResponse } from "../../../../../lib/api-compat";
import { prisma } from "../../../../../lib/db";
import { findDecision, sendDecisionReply } from "../../../../../lib/submission-decisions";
import {
  setSubmissionStatus,
  getSubmissionMeta,
  claimReplySlot,
  ensureDirectorySubmissionTable,
} from "../../../../../lib/directory-submission";
import { getPipelineRow } from "../../../../../lib/directory-pipeline";

/**
 * GET /api/directory/submission/:id —— 投稿回执状态查询（2027-01-01）
 *
 * 用户提交目录资源后会拿到一个 `subm_...` 回执号，靠它回来查审核进度，
 * 不用注册账号、不用邮箱验证。只暴露 id / 名称 / 链接 / 状态 / 给投稿者看的
 * 编辑说明 / 提交时间；邮箱、GitHub 等提交者信息永远不回传。
 *
 * 审核结果与说明存在 `submission_meta`（新表，可 CREATE；原表无 ALTER 权限）。
 * 待审状态下会套用仓库里的编辑决策 data/submission-decisions.json：
 * 命中则落库状态、并让回信进 mail_outbox（每封只进一次）。
 */
export const dynamic = "force-dynamic";

const ID_RE = /^subm_[A-Za-z0-9_]{4,64}$/;

export async function GET(
  _req: NextRequest,
  context: { params: { id: string } },
) {
  const id = context?.params?.id;

  if (!id || !ID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid receipt id." }, { status: 400 });
  }

  try {
    await ensureDirectorySubmissionTable();
    const rows = await prisma.$queryRawUnsafe<
      Array<{
        id: string;
        name: string;
        url: string;
        status: string;
        email: string | null;
        submitted_at: Date;
      }>
    >(
      `SELECT id, name, url, status, email, submitted_at
         FROM directory_submission
        WHERE id = $1
        LIMIT 1`,
      id,
    );

    const row = rows?.[0];
    if (!row) {
      return NextResponse.json({ found: false, error: "Not found." }, { status: 404 });
    }

    let meta = await getSubmissionMeta(id).catch(() => null);
    const effective = (meta?.status || row.status || "pending").toLowerCase();

    // 待审 → 套用编辑决策（仓库即后台）
    const OPEN = ["pending", "received", "triaged"];
    if (OPEN.includes(effective)) {
      const decision = findDecision(row.url);
      if (decision) {
        await setSubmissionStatus(row.id, decision.status, decision.note).catch(() => {});
        meta = { status: decision.status, note: decision.note, repliedAt: meta?.repliedAt ?? null };
        if (row.email) {
          const first = await claimReplySlot(row.id).catch(() => false);
          if (first) {
            await sendDecisionReply(row.email, decision.status, row.name, row.url, decision.note).catch(() => {});
          }
        }
      }
    }

    // 2027-01-02：把自动审核的 IndexGuard 评分与公开报告链接一起给回执页
    let pipe: Awaited<ReturnType<typeof getPipelineRow>> = null;
    try {
      pipe = await getPipelineRow(id);
    } catch {
      pipe = null;
    }
    const score = pipe && pipe.score != null ? Number(String(pipe.score)) : null;
    let effStatus = meta?.status || row.status || "pending";
    // 自动通过、等部署的短暂窗口里，回执页显示 accepted 比 pending 更准确
    if (pipe && pipe.stage === "publish_pending" && (effStatus === "pending" || effStatus === "triaged")) {
      effStatus = "accepted";
    }
    return NextResponse.json({
      found: true,
      id: row.id,
      name: row.name,
      url: row.url,
      status: effStatus,
      note: meta?.note || (pipe && pipe.stage === "publish_pending" ? pipe.reason || "" : ""),
      score: Number.isFinite(score as number) ? score : null,
      grade: pipe?.grade || "",
      reportUrl: pipe?.share_url || "",
      submittedAt: row.submitted_at instanceof Date ? row.submitted_at.toISOString() : row.submitted_at,
    });
  } catch (err) {
    console.error("Submission lookup failed:", err);
    return NextResponse.json({ error: "Lookup failed. Please try again." }, { status: 500 });
  }
}
