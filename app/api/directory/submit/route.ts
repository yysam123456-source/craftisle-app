import { NextRequest, NextResponse } from "../../../../lib/api-compat";

import { insertDirectorySubmission } from "../../../../lib/directory-submission";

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
    const { name, url, description, category, githubUrl, email } = body;

    if (!name || !url) {
      return NextResponse.json(
        { error: "Resource name and URL are required." },
        { status: 400 },
      );
    }

    try {
      new URL(url);
    } catch {
      return NextResponse.json({ error: "Invalid URL." }, { status: 400 });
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
