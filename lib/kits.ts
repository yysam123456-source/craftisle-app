import { prisma } from "./db";

/**
 * 工具包（tool kit）—— 收藏夹的公开只读分享（2027-01-01）
 *
 * 不要求登录：把用户本地的收藏 id 列表存成一条记录，发一个 /kit/<slug> 只读链接；
 * 别人打开后可以「全存进我的收藏」。slug 不可枚举（10 位 base36 ≈ 3.6^15），
 * 只存工具 id + 标题，不存任何用户标识。
 */
let tableReady = false;

async function ensureTable(): Promise<void> {
  if (tableReady) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS tool_kit (
      slug       text PRIMARY KEY,
      title      text NOT NULL DEFAULT '',
      tool_ids   jsonb NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  tableReady = true;
}

const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

function randomSlug(len = 10): string {
  let out = "";
  for (let i = 0; i < len; i++) out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return out;
}

export interface KitRecord {
  slug: string;
  title: string;
  toolIds: string[];
  createdAt: string;
}

export async function createKit(title: string, toolIds: string[]): Promise<string> {
  await ensureTable();
  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = randomSlug();
    try {
      await prisma.$executeRawUnsafe(
        `INSERT INTO tool_kit (slug, title, tool_ids) VALUES ($1, $2, $3::jsonb)`,
        slug,
        title.slice(0, 80),
        JSON.stringify(toolIds.slice(0, 60)),
      );
      return slug;
    } catch (err) {
      // 主键冲突（slug 撞了）就再摇一个；其它错误直接抛
      const msg = err instanceof Error ? err.message : String(err);
      if (/duplicate key|unique/i.test(msg)) continue;
      throw err;
    }
  }
  throw new Error("Could not allocate a slug.");
}

export async function getKit(slug: string): Promise<KitRecord | null> {
  await ensureTable();
  const rows = await prisma.$queryRawUnsafe<
    Array<{ slug: string; title: string; tool_ids: unknown; created_at: Date }>
  >(
    `SELECT slug, title, tool_ids, created_at FROM tool_kit WHERE slug = $1 LIMIT 1`,
    slug,
  );
  const row = rows?.[0];
  if (!row) return null;
  const ids = Array.isArray(row.tool_ids)
    ? (row.tool_ids as unknown[]).map(String)
    : typeof row.tool_ids === "string"
      ? (JSON.parse(row.tool_ids) as string[])
      : [];
  return {
    slug: row.slug,
    title: row.title || "",
    toolIds: ids,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}
