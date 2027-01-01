import { NextRequest, NextResponse } from "../../../../../lib/api-compat";
import { prisma } from "../../../../../lib/db";

/**
 * GET /api/directory/submission/:id —— 投稿回执状态查询（2027-01-01）
 *
 * 用户提交目录资源后会拿到一个 `subm_...` 回执号，靠它回来查审核进度，
 * 不用注册账号、不用邮箱验证。只暴露 id / 名称 / 链接 / 状态 / 提交时间；
 * 邮箱、GitHub 等提交者信息永远不回传。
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
    const rows = await prisma.$queryRawUnsafe<
      Array<{
        id: string;
        name: string;
        url: string;
        status: string;
        submitted_at: Date;
      }>
    >(
      `SELECT id, name, url, status, submitted_at
         FROM directory_submission
        WHERE id = $1
        LIMIT 1`,
      id,
    );

    const row = rows?.[0];
    if (!row) {
      return NextResponse.json({ found: false, error: "Not found." }, { status: 404 });
    }

    return NextResponse.json({
      found: true,
      id: row.id,
      name: row.name,
      url: row.url,
      status: row.status || "pending",
      submittedAt: row.submitted_at instanceof Date ? row.submitted_at.toISOString() : row.submitted_at,
    });
  } catch (err) {
    console.error("Submission lookup failed:", err);
    return NextResponse.json({ error: "Lookup failed. Please try again." }, { status: 500 });
  }
}
