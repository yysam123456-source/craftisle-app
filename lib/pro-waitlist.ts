import { prisma } from "./db";
import { queueMail } from "./mail-outbox";

/**
 * Pro 会员候补名单（2027-01-02，v2 方案 P3-1「Pro 小范围」试水，无 Stripe）
 *
 * 现状：/pricing 之前还是 SaaS 脚手架（"Up to 100 monthly posts"、Stripe 结账按钮，而站点没有 Stripe key）。
 * 方案 §11 变现阶梯明确：流量没到 10k/月之前不抢跑收费。所以这一版只做「诚实的价格页 + 候补名单」：
 *   - Free 层写清所有工具免费、无账号、浏览器内运行；
 *   - Pro 列出计划中的能力（去广告 / 批量处理 / 跨设备历史 / 优先队列 / 导出格式），只收候补意向，不收钱；
 *   - 收录/推广走 /promote（已有意向表 promotion_lead）。
 * 新表 pro_waitlist（CREATE TABLE IF NOT EXISTS；email 唯一，重复提交幂等返回同一个回执号）。
 */
let ready = false;

async function ensureTable(): Promise<void> {
  if (ready) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS pro_waitlist (
      id         text PRIMARY KEY,
      email      text NOT NULL UNIQUE,
      use_case   text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  ready = true;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function joinProWaitlist(
  emailRaw: string,
  useCaseRaw: string,
): Promise<{ id: string; existing: boolean }> {
  await ensureTable();
  const email = emailRaw.trim().toLowerCase().slice(0, 200);
  const useCase = useCaseRaw.trim().slice(0, 300);
  const hit = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
    `SELECT id FROM pro_waitlist WHERE email = $1`,
    email,
  );
  if (hit.length > 0) return { id: hit[0].id, existing: true };
  const id = `pro_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  await prisma.$executeRawUnsafe(
    `INSERT INTO pro_waitlist (id, email, use_case) VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING`,
    id, email, useCase,
  );
  queueMail({
    to: email,
    subject: "You're on the Craftisle Pro list",
    body: [
      "Thanks for putting your name down for Craftisle Pro.",
      "",
      "What Pro is planned to add: no ads, batch processing, cross-device history, a priority queue for big jobs, and extra export formats.",
      "Nothing is charged and nothing changes for you today — every tool on craftisle.com stays free and works without an account.",
      "",
      `Your reference: ${id}`,
      "",
      "If you have a minute, reply and tell us which of those you'd actually pay for — that decides what gets built first.",
    ].join("\n"),
    kind: "pro-waitlist",
  }).catch(() => {});
  return { id, existing: false };
}

export function validateWaitlist(body: unknown): { ok: true; email: string; useCase: string } | { ok: false; error: string } {
  const b = (body || {}) as Record<string, unknown>;
  const email = String(b.email ?? "").trim();
  if (!EMAIL_RE.test(email)) return { ok: false, error: "Enter a valid email address." };
  return { ok: true, email, useCase: String(b.useCase ?? "") };
}
