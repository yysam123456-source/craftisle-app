import { prisma } from "./db";

/**
 * 付费推广意向（2027-01-01，v2 方案 P2-4「Featured / Priority 试水」，无 Stripe）
 *
 * 现状：站内还没有支付通道，也不该为了试水先接 Stripe。
 * 做法：先开三个可售位（Featured 收录、24h 优先审核、首页 Spotlight），收意向单入库，
 * 人工回信报价与收款；等真有人下单再决定收款方式（Stripe / 发票 / 转账）。
 *
 * 新表 promotion_lead（CREATE TABLE IF NOT EXISTS 自愈建表，不改旧表——CF 运行时 DB 角色无 ALTER 权限）。
 * 只收业务联系信息（姓名/邮箱/产品链接/留言），不做账号关联。
 */
let tableReady = false;

async function ensureTable(): Promise<void> {
  if (tableReady) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS promotion_lead (
      id         text PRIMARY KEY,
      package    text NOT NULL,
      name       text NOT NULL,
      url        text NOT NULL,
      email      text NOT NULL,
      message    text NOT NULL DEFAULT '',
      status     text NOT NULL DEFAULT 'new',
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  tableReady = true;
}

export const PROMO_PACKAGES = {
  "featured-listing": { name: "Featured listing", price: "$29 / month", blurb: "Pinned in Featured Tools and in your category for 30 days." },
  "priority-review": { name: "Priority review", price: "$19 one-off", blurb: "Your submission is reviewed within 24 hours instead of the normal queue." },
  "homepage-spotlight": { name: "Homepage spotlight", price: "$79 / month", blurb: "A card in the homepage Featured Sites strip for 30 days." },
} as const;

export type PromoPackageId = keyof typeof PROMO_PACKAGES;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface LeadInput {
  package: string;
  name: string;
  url: string;
  email: string;
  message?: string;
}

export async function createPromotionLead(input: LeadInput): Promise<{ id: string }> {
  await ensureTable();
  const id = `promo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  await prisma.$executeRawUnsafe(
    `INSERT INTO promotion_lead (id, package, name, url, email, message) VALUES ($1, $2, $3, $4, $5, $6)`,
    id,
    input.package,
    input.name.slice(0, 120),
    input.url.slice(0, 300),
    input.email.slice(0, 200),
    (input.message || "").slice(0, 1000),
  );
  return { id };
}

export function validateLead(body: unknown): { ok: true; value: LeadInput } | { ok: false; error: string } {
  const b = (body || {}) as Record<string, unknown>;
  const pkg = String(b.package ?? "");
  if (!(pkg in PROMO_PACKAGES)) return { ok: false, error: "Pick one of the three placements." };
  const name = String(b.name ?? "").trim();
  if (name.length < 2) return { ok: false, error: "Tell us the product or tool name." };
  const url = String(b.url ?? "").trim();
  if (!/^https?:\/\/[^\s]+\.[^\s]+/i.test(url)) return { ok: false, error: "Enter a full product URL starting with https://" };
  const email = String(b.email ?? "").trim();
  if (!EMAIL_RE.test(email)) return { ok: false, error: "Enter a valid email so we can reply." };
  return { ok: true, value: { package: pkg, name, url, email, message: String(b.message ?? "").trim() } };
}
