import { NextResponse } from "../../../lib/api-compat";
import { getSessionUserId, SESSION_COOKIE } from "../../../lib/auth-session";
import { prisma } from "../../../lib/db";

/**
 * DELETE /api/user —— 删除当前登录账号。
 *
 * 2026-12-27 迁移改造：原来是 `export const DELETE = auth(async (req) => ...)`，
 * auth() 来自 next-auth v5，走 next/headers 的 cookies()，在 Cloudflare Workers
 * 里不可用，而且会把整个 next-auth 打进 Worker（实测 +51 处引用）。
 * 改成直接用 @auth/core/jwt 解会话 cookie，框架依赖归零。
 */
export async function DELETE(request: Request) {
  const userId = await getSessionUserId(request);
  if (!userId) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  try {
    await prisma.user.delete({ where: { id: userId } });
  } catch (error) {
    // 用户不存在（重复删除）按成功处理，其余按服务端错误
    const code = (error as { code?: string })?.code;
    if (code !== "P2025") {
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
  }

  const res = NextResponse.json({ ok: true, message: "User deleted successfully" });
  // 账号已删，会话 cookie 必须一起清掉，否则前端还认为自己登录着
  res.headers.append(
    "Set-Cookie",
    `${SESSION_COOKIE}=; Path=/; Domain=.craftisle.com; Max-Age=0; HttpOnly; SameSite=Lax; Secure`
  );
  return res;
}
