import { prisma } from "./db";

/**
 * Newsletter 订阅落库（2027-01-01）
 *
 * 之前页脚那个 NewsletterForm 是脚手架残留：提交后只弹一个 JSON 框，什么都没存。
 * 现在走 /api/subscribe → Postgres 的 newsletter_subscriber 表（与 directory_submission
 * 同样的「CREATE TABLE IF NOT EXISTS 自愈 + Prisma schema 声明」做法，不依赖迁移）。
 *
 * 只存 email（小写去空格）+ 来源路径 + 语言 + 时间；不存 IP。
 */
export interface SubscribeResult {
  ok: boolean;
  duplicate: boolean;
}

let tableReady = false;

async function ensureTable(): Promise<void> {
  if (tableReady) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS newsletter_subscriber (
      email        text PRIMARY KEY,
      source       text NOT NULL DEFAULT '',
      locale       text NOT NULL DEFAULT 'en',
      created_at   timestamptz NOT NULL DEFAULT now(),
      unsubscribed boolean NOT NULL DEFAULT false
    )
  `);
  tableReady = true;
}

export async function subscribeEmail(email: string, source = "", locale = "en"): Promise<SubscribeResult> {
  await ensureTable();
  const normalized = email.trim().toLowerCase();
  const affected = await prisma.$executeRawUnsafe(
    `INSERT INTO newsletter_subscriber (email, source, locale)
     VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE SET unsubscribed = false`,
    normalized,
    source.slice(0, 120),
    locale.slice(0, 10),
  );
  // 幂等：已存在的邮箱不报错，只在退订时恢复
  return { ok: true, duplicate: Number(affected ?? 0) === 0 };
}

/** 退订：只置 unsubscribed=true，不删行（保留订阅来源统计）；邮箱不存在也返回成功。 */
export async function unsubscribeEmail(email: string): Promise<void> {
  await ensureTable();
  await prisma.$executeRawUnsafe(
    `UPDATE newsletter_subscriber SET unsubscribed = true WHERE email = $1`,
    email.trim().toLowerCase(),
  );
}

/** 统计：确认 / 未退订的订阅数（工作台口径用）。 */
export async function countActiveSubscribers(): Promise<number> {
  await ensureTable();
  const rows = await prisma.$queryRawUnsafe<Array<{ n: bigint }>>(
    `SELECT count(*)::bigint AS n FROM newsletter_subscriber WHERE unsubscribed = false`,
  );
  return Number(rows?.[0]?.n ?? 0);
}
