import { prisma } from "./db";

/**
 * 账号级工具收藏（2027-01-01，v2 方案 P2-1「Google 登录 + 收藏同步」）
 *
 * 之前收藏只在 localStorage：换设备/清缓存就没了。登录后以账号为准存一份，
 * 账号 id 取自 next-auth JWT 会话（lib/auth-session.ts 的 getSessionUserId）。
 *
 * 新表 user_tool_favorite（CREATE TABLE IF NOT EXISTS 自愈建表）：
 *   user_id + tool_id 联合主键，created_at 只用于排序（最近收藏在前）。
 * 校验：tool_id 只允许 [a-z0-9-]{1,80}，单次最多 500 条，避免被当 KV 滥用。
 */
let tableReady = false;

async function ensureTable(): Promise<void> {
  if (tableReady) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS user_tool_favorite (
      user_id    text NOT NULL,
      tool_id    text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (user_id, tool_id)
    )
  `);
  tableReady = true;
}

const TOOL_ID_RE = /^[a-z0-9-]{1,80}$/;
const MAX_BATCH = 500;

function clean(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  const out: string[] = [];
  for (const x of ids) {
    if (typeof x === "string" && TOOL_ID_RE.test(x) && !out.includes(x)) out.push(x);
    if (out.length >= MAX_BATCH) break;
  }
  return out;
}

export async function listFavoriteIds(userId: string): Promise<string[]> {
  await ensureTable();
  const rows = await prisma.$queryRawUnsafe<Array<{ tool_id: string }>>(
    `SELECT tool_id FROM user_tool_favorite WHERE user_id = $1 ORDER BY created_at DESC`,
    userId,
  );
  return rows.map((r) => r.tool_id);
}

/** 合并式写入：add 幂等新增（不动已有时间），remove 删除，返回合并后的全量列表。 */
export async function applyFavoriteChanges(
  userId: string,
  add: unknown,
  remove: unknown,
): Promise<string[]> {
  await ensureTable();
  for (const id of clean(add)) {
    await prisma.$executeRawUnsafe(
      `INSERT INTO user_tool_favorite (user_id, tool_id) VALUES ($1, $2)
       ON CONFLICT (user_id, tool_id) DO NOTHING`,
      userId,
      id,
    );
  }
  for (const id of clean(remove)) {
    await prisma.$executeRawUnsafe(
      `DELETE FROM user_tool_favorite WHERE user_id = $1 AND tool_id = $2`,
      userId,
      id,
    );
  }
  return listFavoriteIds(userId);
}
