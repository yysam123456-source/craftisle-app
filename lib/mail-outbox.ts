import { prisma } from "./db";
import { getMailConfig } from "./site-config";

/**
 * 外发邮件（2027-01-01 建；2027-01-02 接入 site_config 发信密钥）
 *
 * 站点只有收信 Worker（CF Email Routing 入站），发信走 Resend HTTP API。
 * 密钥不再依赖 Pages 面板（改不了）：写在 DB `site_config.resend_api_key`
 * （由 `/api/admin/config` 写入，见 lib/site-config.ts），环境绑定有就优先用绑定。
 *
 * 事务性 outbox：先落 `mail_outbox` 再尝试发，任何情况下都不丢：
 *   - INSERT status='queued'；
 *   - 有 key 立刻发：成功置 sent，失败置 failed+error；
 *   - 没有 key 就留 queued，之后 `flushOutbox()`（管道每轮开头调）会把它补发出去。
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

const DEFAULT_FROM = "Craftisle <hello@craftisle.com>";

async function deliver(id: number, to: string, subject: string, body: string): Promise<"sent" | "failed" | "queued"> {
  const { key, from } = await getMailConfig();
  if (!key) return "queued";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: from || DEFAULT_FROM, to: [to], subject, text: body }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      // 可恢复错误（域名还没验证完 403 / 限流 429 / 上游 5xx）：保持 queued，只记 error，等下一轮 flush 再发；
      // 只有明确不可恢复的（401 key 无效 / 400 参数错）才置 failed。
      const retryable =
        res.status === 403 || res.status === 429 || res.status >= 500 || /not verified|validation_error/i.test(t);
      await prisma.$executeRawUnsafe(
        retryable
          ? `UPDATE mail_outbox SET error=$2 WHERE id=$1`
          : `UPDATE mail_outbox SET status='failed', error=$2 WHERE id=$1`,
        id,
        `${res.status} ${t}`.slice(0, 300),
      );
      return retryable ? "queued" : "failed";
    }
    await prisma.$executeRawUnsafe(`UPDATE mail_outbox SET status='sent', sent_at=now(), error='' WHERE id=$1`, id);
    return "sent";
  } catch (err) {
    // 网络/超时等瞬时错误：保持 queued 由下一轮重试，不当永久失败
    await prisma.$executeRawUnsafe(
      `UPDATE mail_outbox SET error=$2 WHERE id=$1`,
      id,
      String((err as Error)?.message ?? err).slice(0, 300),
    ).catch(() => {});
    return "queued";
  }
}

export async function queueMail(mail: MailInput): Promise<{ id: number; status: string }> {
  await ensureTable();
  const to = mail.to.trim().toLowerCase();
  const subject = mail.subject.slice(0, 200);
  const body = mail.body.slice(0, 20000);
  const rows = await prisma.$queryRawUnsafe<Array<{ id: bigint }>>(
    `INSERT INTO mail_outbox (to_email, subject, body, kind)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    to,
    subject,
    body,
    mail.kind ?? "transactional",
  );
  const id = Number(rows?.[0]?.id ?? 0);
  const status = await deliver(id, to, subject, body);
  return { id, status };
}

/**
 * 补发积压的 queued 邮件（例如排进 outbox 时还没配发信密钥）。
 * 只处理 status='queued'；failed 留着让人看 error，不自动疯狂重试。
 */
export async function flushOutbox(limit = 10): Promise<{ sent: number; failed: number; queued: number }> {
  await ensureTable();
  const rows = await prisma.$queryRawUnsafe<
    Array<{ id: bigint; to_email: string; subject: string; body: string }>
  >(
    `SELECT id, to_email, subject, body FROM mail_outbox WHERE status = 'queued' ORDER BY id ASC LIMIT $1`,
    limit,
  );
  let sent = 0;
  let failed = 0;
  let queued = 0;
  for (const r of rows || []) {
    const st = await deliver(Number(r.id), r.to_email, r.subject, r.body);
    if (st === "sent") sent++;
    else if (st === "failed") failed++;
    else {
      queued++;
      break; // 没有 key 就别继续空转
    }
  }
  return { sent, failed, queued };
}

export const UNSUB_FOOTER = "\n\n—\nCraftisle · Free online tools that work in your browser. No upload, no sign-up.\nYou got this email because you subscribed at https://craftisle.com.\nUnsubscribe in one click: https://craftisle.com/unsubscribe";
