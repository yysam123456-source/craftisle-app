import { prisma } from "./db";

/**
 * 站内匿名事件表（`/api/e`，2027-01-01 起）
 *
 * 目的：GA4 只有同意后才上报、且不方便在监控工作台里按 tool_id 出表。
 * 这里只记「一次性匿名事件」：事件名 + 工具 id + 页面路径 + 随机 anon_id（浏览器本地生成，
 * 非指纹、不含 IP、不含文件内容），用于回答：
 *   工具到达率 tool_view / 启动率 tool_start / 完成率 tool_complete / 收藏率 save_collect
 *
 * ⚠️ 只在用户点了「Accept All」（cookie-consent === "accepted"）后才写；
 *    拒绝 / 未选择一律不发。事件保留 180 天，由监控工作台的清理脚本截断（或手动 TRUNCATE）。
 */
let tableReady = false;

export async function ensureClientEventTable(): Promise<void> {
  if (tableReady) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS client_event (
      id         bigserial PRIMARY KEY,
      name       text NOT NULL,
      tool_id    text NOT NULL DEFAULT '',
      path       text NOT NULL DEFAULT '',
      anon_id    text NOT NULL DEFAULT '',
      props      jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS client_event_name_created_idx ON client_event (name, created_at)`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS client_event_tool_idx ON client_event (tool_id, name)`,
  );
  tableReady = true;
}

export interface ClientEventInput {
  name: string;
  toolId?: string;
  path?: string;
  anonId?: string;
  props?: Record<string, unknown>;
}

export async function insertClientEvent(e: ClientEventInput): Promise<void> {
  await ensureClientEventTable();
  await prisma.$executeRawUnsafe(
    `INSERT INTO client_event (name, tool_id, path, anon_id, props)
     VALUES ($1, $2, $3, $4, $5::jsonb)`,
    e.name,
    e.toolId ?? "",
    (e.path ?? "").slice(0, 200),
    e.anonId ?? "",
    JSON.stringify(e.props ?? {}).slice(0, 2000),
  );
}
