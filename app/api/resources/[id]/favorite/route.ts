import { NextResponse } from "../../../../../lib/api-compat";
import { getSessionUserId } from "../../../../../lib/auth-session";
import { prisma } from "../../../../../lib/db";

/**
 * POST/DELETE /api/resources/:id/favorite —— 收藏 / 取消收藏。
 *
 * 2026-12-27：从「Phase 3 - not yet implemented」的桩改成真实现。
 * Favorite 表一直在 schema 里但从未被使用过（表内 0 行），这次才真正接上。
 *
 * 关于 Resource 外键：Resources 的主数据在 public/data/*.json 里，Postgres 的
 * resource 表是空的（实测 0 行）。Favorite 有 resourceId → Resource 的外键，
 * 所以第一次收藏某个资源时先按请求体给的元数据建一行（upsert，已存在则不动），
 * 否则外键约束会直接拒绝写入。
 */
interface ResourceMeta {
  name?: string;
  url?: string;
  description?: string;
  category?: string;
  categoryName?: string;
  categoryIcon?: string;
}

async function ensureResource(id: string, meta: ResourceMeta) {
  return prisma.resource.upsert({
    where: { id },
    create: {
      id,
      name: meta.name?.slice(0, 200) || id,
      url: meta.url || "",
      description: meta.description?.slice(0, 2000) || null,
      category: meta.category || "Other",
      categoryName: meta.categoryName || null,
      categoryIcon: meta.categoryIcon || null,
      source: "directory",
    },
    update: {},
    select: { id: true },
  });
}

export async function POST(
  request: Request,
  context: { params: { id: string } }
) {
  const userId = await getSessionUserId(request);
  if (!userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const resourceId = context.params.id;
  if (!resourceId) {
    return NextResponse.json({ error: "缺少资源 id" }, { status: 400 });
  }

  let meta: ResourceMeta = {};
  try {
    meta = (await request.json()) as ResourceMeta;
  } catch {
    // 允许空 body：资源已存在时不需要元数据
  }

  await ensureResource(resourceId, meta);

  await prisma.favorite.upsert({
    where: { userId_resourceId: { userId, resourceId } },
    create: { userId, resourceId },
    update: {},
  });

  return NextResponse.json({ ok: true, resourceId, action: "added" });
}

export async function DELETE(
  request: Request,
  context: { params: { id: string } }
) {
  const userId = await getSessionUserId(request);
  if (!userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const resourceId = context.params.id;
  try {
    await prisma.favorite.delete({
      where: { userId_resourceId: { userId, resourceId } },
    });
  } catch (error) {
    // 没收藏过就当删成功，保证接口幂等
    if ((error as { code?: string })?.code !== "P2025") throw error;
  }

  return NextResponse.json({ ok: true, resourceId, action: "removed" });
}

/** GET 列出当前用户的收藏（前端"我的收藏"用）。 */
export async function GET(request: Request) {
  const userId = await getSessionUserId(request);
  if (!userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const favorites = await prisma.favorite.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: { resource: { select: { id: true, name: true, url: true, categoryName: true } } },
    take: 200,
  });

  return NextResponse.json({ favorites });
}
