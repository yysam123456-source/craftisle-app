/**
 * 批量写库助手（单条 SQL 完成多行 upsert）
 *
 * 背景：2026-12-24 迁到 Netlify 后 `/api/cron/pull-gsc-data` 稳定 504
 *   （"Inactivity Timeout"，31s）。根因不是凭证，也不是函数配置，
 *   而是这条链路原本用 `prisma.$transaction(rows.map(upsert))` 逐行写库：
 *     - 全局 query 维度 500 行
 *     - 国家维度最多 5000 行
 *     - 页面维度每个 URL 一行
 *   实测单次 DB 往返 ≈ 700ms，逐行写入 ⇒ 总耗时以百秒计，必然撞上函数时限。
 *
 * 做法：把 N 行合成一条 `INSERT ... VALUES (...),(...) ON CONFLICT ... DO UPDATE`，
 *   一次往返写完。语句数从 O(行数) 降到 O(1)，语义与原 upsert 完全一致。
 *
 * 安全说明：表名/列名全部来自代码内常量（非用户输入），值一律走参数占位符。
 */

import { randomUUID } from "node:crypto";

// ⚠️ Postgres 官方上限是 65535 个绑定变量，但 Neon（PgBouncer 事务池 + prepared statement）
// 实测硬限 32767：超出即报 "too many bind variables in prepared statement"。
// 这里按 30000 取整，留足余量（9 列 ⇒ 单条语句最多 3333 行）。
const QUOTED_PARAM_LIMIT = 30000;

export interface BulkUpsertOptions {
  /** 表名（Prisma 模型名，未使用 @@map，与库内表名一致） */
  table: string;
  /** 参与写入的列名（含 id） */
  columns: string[];
  /** 唯一约束列（冲突判定依据），顺序需与 @@unique 一致 */
  conflictColumns: string[];
  /** 冲突时更新的列；省略则自动取「除 id 与冲突列外的全部列」 */
  updateColumns?: string[];
  /** 数据行；key 与 columns 对应。缺省 id 时自动生成 */
  rows: Array<Record<string, unknown>>;
  /** 单条语句携带的最大行数，默认按参数上限自动计算 */
  chunkRows?: number;
}

const q = (identifier: string) => `"${identifier}"`;

/**
 * 执行批量 upsert，返回实际写入行数。
 * 行数超过单语句参数上限时自动分段（分段之间不再包事务，失败时抛错由调用方处理）。
 */
export async function bulkUpsert(
  prisma: { $executeRawUnsafe: (sql: string, ...values: unknown[]) => Promise<number> },
  options: BulkUpsertOptions,
): Promise<number> {
  const { table, columns, conflictColumns, rows } = options;
  if (rows.length === 0) return 0;

  const updateColumns =
    options.updateColumns ?? columns.filter((c) => c !== "id" && !conflictColumns.includes(c));

  const chunkRows =
    options.chunkRows ??
    Math.max(1, Math.min(rows.length, Math.floor(QUOTED_PARAM_LIMIT / columns.length)));

  const conflictClause = `(${conflictColumns.map(q).join(", ")})`;
  const tail =
    updateColumns.length > 0
      ? `DO UPDATE SET ${updateColumns.map((c) => `${q(c)} = EXCLUDED.${q(c)}`).join(", ")}`
      : "DO NOTHING";

  let written = 0;

  for (let offset = 0; offset < rows.length; offset += chunkRows) {
    const chunk = rows.slice(offset, offset + chunkRows);
    const values: unknown[] = [];
    const tuples: string[] = [];

    for (const row of chunk) {
      const placeholders = columns.map((column) => {
        let value = row[column];
        // id 由 Prisma 客户端生成（@default(cuid()) 不是数据库默认值），裸 SQL 必须自己给
        if (column === "id" && (value === undefined || value === null)) value = randomUUID();
        values.push(value === undefined ? null : value);
        return `$${values.length}`;
      });
      tuples.push(`(${placeholders.join(", ")})`);
    }

    const sql =
      `INSERT INTO ${q(table)} (${columns.map(q).join(", ")}) ` +
      `VALUES ${tuples.join(", ")} ` +
      `ON CONFLICT ${conflictClause} ${tail}`;

    await prisma.$executeRawUnsafe(sql, ...values);
    written += chunk.length;
  }

  return written;
}