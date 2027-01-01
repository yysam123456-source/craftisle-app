import { prisma } from "./db";

/**
 * 外发邮件（2027-01-01）：先落 `mail_outbox` 再尝试经 Resend 发。
 *
 * 背景：站点只有收信 Worker（CF Email Routing 入站），没有发信能力；项目里
 * 已有 Resend SDK 依赖（next-auth magic link 用），但 Pages 环境是否配了
 * RESEND_API_KEY 不确定。所以做成「事务性 outbox」：
 *   - 先 INSERT status='queued'（任何情况下都不丢）；
 *   - 有 RESEND_API_KEY 就立刻发，成功置 sent / 失败置 failed+error；
 *   - 没有 key 就留在 queued，工作台可以导出 .eml 手动发或补配 key 后重发。
 * 不存 IP，只存收件邮箱、主题、正文纯文本、类型。
 */
let tableReady = false;

async function ensureTable(): Promise<void> {
  if (tableReady) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS mail_outbox (
      id         bigserial PRIMARY KEY,
      to_email   text NOT NULL,
      subject    text NOT NULL,
      body       text NOT NULL,
      kind       text NOT NULL DEFAULT 'transactional',
      status     text NOT NULL DEFAULT 'queued',
      error      text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now(),
      sent_at    timestamptz
    )
  `);
  tableReady = true;
}

export interface MailInput {
  to: string;
  subject: string;
  body: string;
  kind?: string;
}

const FROM = process.env.MAIL_FROM || "Craftisle <hello@craftisle.com>";

export async function queueMail(mail: MailInput): Promise<{ id: number; status: string }> {
  await ensureTable();
  const rows = await prisma.$queryRawUnsafe<Array<{ id: bigint }>>(
    `INSERT INTO mail_outbox (to_email, subject, body, kind)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    mail.to.trim().toLowerCase(),
    mail.subject.slice(0, 200),
    mail.body.slice(0, 20000),
    mail.kind ?? "transactional",
  );
  const id = Number(rows?.[0]?.id ?? 0);
  const key = process.env.RESEND_API_KEY;
  if (!key) return { id, status: "queued" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [mail.to.trim().toLowerCase()], subject: mail.subject, text: mail.body }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      await prisma.$executeRawUnsafe(`UPDATE mail_outbox SET status='failed', error=$2 WHERE id=$1`, id, t.slice(0, 300));
      return { id, status: "failed" };
    }
    await prisma.$executeRawUnsafe(`UPDATE mail_outbox SET status='sent', sent_at=now() WHERE id=$1`, id);
    return { id, status: "sent" };
  } catch (err) {
    await prisma.$executeRawUnsafe(
      `UPDATE mail_outbox SET status='failed', error=$2 WHERE id=$1`,
      id,
      String((err as Error)?.message ?? err).slice(0, 300),
    ).catch(() => {});
    return { id, status: "failed" };
  }
}

export const UNSUB_FOOTER = "\n\n—\nCraftisle · Free online tools that work in your browser. No upload, no sign-up.\nYou got this email because you subscribed at https://craftisle.com.\nUnsubscribe in one click: https://craftisle.com/unsubscribe";
