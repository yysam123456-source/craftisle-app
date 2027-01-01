import { NextRequest, NextResponse } from "../../../lib/api-compat";
import { getSessionUserId } from "../../../lib/auth-session";
import { listFavoriteIds, applyFavoriteChanges } from "../../../lib/tool-favorites";

/**
 * GET  /api/favorites —— 当前登录账号的工具收藏列表（未登录 401）
 * POST /api/favorites —— body { add?: string[], remove?: string[] }，合并后返回全量 { items }
 * 只返回 tool_id 列表，不含任何个人信息；未登录一律 401，客户端据此判断「要不要显示登录同步」。
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const userId = await getSessionUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const items = await listFavoriteIds(userId);
    return NextResponse.json({ items });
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
