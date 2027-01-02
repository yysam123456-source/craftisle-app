import { NextRequest, NextResponse } from "../../../lib/api-compat";
import { getSessionUserId } from "../../../lib/auth-session";
import { listFavoriteIds, applyFavoriteChanges } from "../../../lib/tool-favorites";

/**
 * GET  /api/favorites —— 当前登录账号的工具收藏列表
 * POST /api/favorites —— body { add?: string[], remove?: string[] }，合并后返回全量 { items }
 * 只返回 tool_id 列表，不含任何个人信息。
 * 2027-01-02：未登录的 GET 改为 200 { authenticated: false, items: [] }（原 401 会让每个匿名访客的
 * 控制台出现一条红色 "Failed to load resource: 401"，被 IndexGuard 记为 R-RUN-007 控制台错误）。
 * POST 仍然对未登录返回 401（只有已登录客户端才会调用）。
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const userId = await getSessionUserId(req);
  if (!userId) return NextResponse.json({ authenticated: false, items: [] });
  try {
    const items = await listFavoriteIds(userId);
    return NextResponse.json({ authenticated: true, items });
  } catch (err) {
    console.error("favorites GET failed:", err);
    return NextResponse.json({ error: "Failed to load favorites." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const userId = await getSessionUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await req.json().catch(() => ({}));
    const items = await applyFavoriteChanges(userId, body?.add, body?.remove);
    return NextResponse.json({ items });
  } catch (err) {
    console.error("favorites POST failed:", err);
    return NextResponse.json({ error: "Failed to save favorites." }, { status: 500 });
  }
}
