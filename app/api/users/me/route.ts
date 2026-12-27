import { NextResponse } from "../../../../lib/api-compat";
import { getSessionUserId } from "../../../../lib/auth-session";
import { prisma } from "../../../../lib/db";

/**
 * GET/PATCH /api/users/me —— 当前登录用户的资料。
 *
 * 2026-12-27：从「Phase 3 - not yet implemented」的桩改成真实现。
 * 会话来自 @auth/core/jwt 解出的 JWT cookie，不依赖 next-auth 运行时。
 */
export async function GET(request: Request) {
  const userId = await getSessionUserId(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      role: true,
      createdAt: true,
      _count: { select: { favorites: true, ratings: true } },
    },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const { _count, ...rest } = user;
  return NextResponse.json({
    user: { ...rest, favoriteCount: _count.favorites, ratingCount: _count.ratings },
  });
}

export async function PATCH(request: Request) {
  const userId = await getSessionUserId(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { name?: unknown; image?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // 只允许改这两项：email/role 由登录与后台控制，不能由用户自助修改
  const data: { name?: string; image?: string | null } = {};
  if (typeof body.name === "string") {
    const name = body.name.trim();
    if (name.length === 0 || name.length > 60) {
      return NextResponse.json({ error: "昵称长度需在 1-60 之间" }, { status: 400 });
    }
    data.name = name;
  }
  if (typeof body.image === "string" || body.image === null) {
    data.image = body.image as string | null;
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "没有可更新的字段" }, { status: 400 });
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data,
    select: { id: true, name: true, email: true, image: true, role: true },
  });

  return NextResponse.json({ user });
}
