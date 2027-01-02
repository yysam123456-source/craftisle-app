import { NextRequest, NextResponse } from "../../../../lib/api-compat";
import { prisma } from "../../../../lib/db";
import { insertDirectorySubmission, ensureDirectorySubmissionTable } from "../../../../lib/directory-submission";
import { ensureSubmissionMetaTable } from "../../../../lib/directory-submission";
import { getSiteConfigNumber } from "../../../../lib/site-config";

/**
 * POST /api/directory/submit
 * 目录资源提交。
 *
 * 2026-12-27 迁到 Cloudflare Workers 时的改造：
 *   原实现是「先 writeFileSync 落 public/data/pending-submissions.json，再落 Postgres」，
 *   Workers 没有文件系统（fs 模块不存在），文件这条路径必须彻底去掉。
 *   实际上文件落盘从 2026-12-21 起就只是本地开发兜底 —— Vercel 生产文件系统只读，
 *   每次提交都 500，是真实用户反馈过的问题。真正生效的一直是 Postgres 这条。
 *   所以这里只保留数据库写入，语义上是「去掉了已经坏了的那一半」。
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, url, description, category, githubUrl, email, assetUrl } = body;

    if (!name || !url) {
      return NextResponse.json(
        { error: "Resource name and URL are required." },
        { status: 400 },
      );
    }

    // B9（2027-01-03）：最短长度（与目录运营规格 docs/directory-ops-spec.md 一致）
    const nameStr = String(name).trim();
    const descStr = String(description || "").trim();
    if (nameStr.length < 2) {
      return NextResponse.json({ error: "The tool name is too short (minimum 2 characters).", code: "bad_name" }, { status: 400 });
    }
    if (descStr.length < 20) {
      return NextResponse.json(
        { error: "Please describe the tool in at least 20 characters.", code: "bad_description" },
        { status: 400 },
      );
    }

    try {
      new URL(url);
    } catch {
      return NextResponse.json({ error: "Invalid URL." }, { status: 400 });
    }

    // 2027-01-02：可选的 logo / 截图 URL，非法地址直接拒绝（不阻断整单，但需是 http(s) URL）
    let safeAssetUrl = "";
    if (typeof assetUrl === "string" && assetUrl.trim()) {
      try {
        const u = new URL(assetUrl.trim());
        if (u.protocol === "http:" || u.protocol === "https:") safeAssetUrl = u.href;
      } catch {
        return NextResponse.json({ error: "Invalid logo/screenshot URL." }, { status: 400 });
      }
    }

    // 2027-01-02：同一 URL 还在审核队列里时，不重复建新单 —— 直接返回原回执号，
    // 避免同一个人连点提交造成多条待审 + 多次扫描 + 多封回信。
    try {
      await ensureDirectorySubmissionTable();
      await ensureSubmissionMetaTable();
      const norm = String(url).trim();
      const dup = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
        `SELECT s.id
           FROM directory_submission s
           LEFT JOIN submission_meta m ON m.submission_id = s.id
          WHERE lower(rtrim(s.url, '/')) = lower(rtrim($1, '/'))
            AND COALESCE(NULLIF(m.status, ''), NULLIF(s.status, ''), 'pending') IN ('pending', 'received', 'triaged')
          ORDER BY s.submitted_at DESC
          LIMIT 1`,
        norm,
      );
      if (dup?.[0]?.id) {
        return NextResponse.json({ success: true, id: dup[0].id, existing: true });
      }
    } catch (dedupeErr) {
      console.warn("Submission dedupe check skipped:", dedupeErr);
    }

    // B9（2027-01-03）：同一提交邮箱 24h 内最多提交 N 次（site_config.dir_max_per_email_day，默认 2）。
    // 超限直接 429 + code=rate_limited，不落库、不占审核队列；阈值可经 site-config-sync 调，不写死。
    const emailStr = String(email || "").trim().toLowerCase();
    if (emailStr) {
      try {
        const maxPerDay = Math.max(1, Math.round(await getSiteConfigNumber("dir_max_per_email_day", 2)));
        const recent = await prisma.$queryRawUnsafe<Array<{ n: number }>>(
          `SELECT count(*)::int AS n FROM directory_submission
            WHERE lower(email) = $1 AND submitted_at >= now() - interval '24 hours'`,
          emailStr,
        );
        if ((recent?.[0]?.n ?? 0) >= maxPerDay) {
          return NextResponse.json(
            {
              error: `This email already submitted ${maxPerDay} tools in the last 24 hours. Please try again tomorrow.`,
              code: "rate_limited",
            },
            { status: 429 },
          );
        }
      } catch (rlErr) {
        console.warn("Submission rate-limit check skipped:", rlErr);
      }
    }

    // 2027-01-01：此前这里自己造了一个 id 返回，但 insertDirectorySubmission 内部
    // 又另造了一个入库 ⇒ 返回给用户的回执号在库里根本查不到。改为直接用入库返回的 id。
    let id = "";
    try {
      id = await insertDirectorySubmission({
        name: String(name).trim(),
        url: String(url).trim(),
        description: (description || "").trim(),
        category: category || "Other",
        githubUrl: (githubUrl || "").trim(),
        email: (email || "").trim(),
        assetUrl: safeAssetUrl,
      });
    } catch (dbErr) {
      console.error("Submission DB write failed:", dbErr);
      return NextResponse.json(
        { error: "Submission could not be stored. Please email us instead." },
        { status: 503 },
      );
    }

    return NextResponse.json({ success: true, id });
  } catch (err: any) {
    console.error("Submission error:", err);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
