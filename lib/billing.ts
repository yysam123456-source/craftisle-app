/**
 * 订阅与收款记录（2027-01-02，Creem 支付链路）
 *
 * 三张新表都用 CREATE TABLE IF NOT EXISTS 自愈建表 —— Cloudflare 运行时 DB 角色
 * 没有 ALTER TABLE 权限（见 v2 方案踩坑记录），所以不往 users 表加列，
 * 「是不是 Pro」一律从 billing_subscription 的 status 现算。
 *
 *   billing_subscription  每个用户一行：creem customer / subscription id、plan、cycle、status、当前周期结束时间
 *   billing_event         收款流水（checkout.created / checkout.completed / subscription.* / refund.*）
 *   webhook_event         Creem webhook 事件 id 幂等表
 */
import { prisma } from "./db";
import {
  creemApiKey,
  creemRequest,
  idOf,
  isoFromTime,
  PRO_PLAN_ID,
  type BillingCycle,
  type CreemResponse,
} from "./creem";

export type SubscriptionStatus =
  | "none"
  | "active"
  | "trialing"
  | "past_due"
  | "paid"
  | "scheduled_cancel"
  | "canceled"
  | "expired"
  | "unpaid"
  | "paused"
  | "refunded";

export interface SubscriptionRow {
  user_id: string;
  provider: string;
  customer_id: string | null;
  subscription_id: string | null;
  plan: string;
  cycle: string;
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  updated_at: string | null;
}

let tablesReady = false;

export async function ensureBillingTables(): Promise<void> {
  if (tablesReady) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS billing_subscription (
      user_id              text PRIMARY KEY,
      provider             text NOT NULL DEFAULT 'creem',
      customer_id          text,
      subscription_id      text,
      plan                 text NOT NULL DEFAULT 'free',
      cycle                text NOT NULL DEFAULT 'monthly',
      status               text NOT NULL DEFAULT 'none',
      current_period_end   timestamptz,
      cancel_at_period_end boolean NOT NULL DEFAULT false,
      created_at           timestamptz NOT NULL DEFAULT now(),
      updated_at           timestamptz NOT NULL DEFAULT now()
    )
  `);
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS billing_event (
      id           bigserial PRIMARY KEY,
      user_id      text,
      provider     text NOT NULL DEFAULT 'creem',
      event_type   text NOT NULL,
      plan         text,
      amount_cents integer,
      currency     text NOT NULL DEFAULT 'usd',
      external_id  text,
      meta         jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at   timestamptz NOT NULL DEFAULT now()
    )
  `);
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS webhook_event (
      id          text PRIMARY KEY,
      provider    text NOT NULL DEFAULT 'creem',
      type        text NOT NULL DEFAULT '',
      received_at timestamptz NOT NULL DEFAULT now(),
      meta        jsonb NOT NULL DEFAULT '{}'::jsonb
    )
  `);
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS billing_event_user_idx ON billing_event (user_id, created_at DESC)`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS billing_subscription_sub_idx ON billing_subscription (subscription_id)`,
  );
  tablesReady = true;
}

function normRow(r: any): SubscriptionRow | null {
  if (!r) return null;
  return {
    user_id: String(r.user_id),
    provider: String(r.provider || "creem"),
    customer_id: r.customer_id ? String(r.customer_id) : null,
    subscription_id: r.subscription_id ? String(r.subscription_id) : null,
    plan: String(r.plan || "free"),
    cycle: String(r.cycle || "monthly"),
    status: String(r.status || "none"),
    current_period_end: r.current_period_end ? new Date(r.current_period_end).toISOString() : null,
    cancel_at_period_end: Boolean(r.cancel_at_period_end),
    updated_at: r.updated_at ? new Date(r.updated_at).toISOString() : null,
  };
}

export async function getSubscription(userId: string): Promise<SubscriptionRow | null> {
  await ensureBillingTables();
  const rows = await prisma.$queryRawUnsafe<any[]>(
    `SELECT * FROM billing_subscription WHERE user_id = $1 LIMIT 1`,
    userId,
  );
  return normRow(rows?.[0]);
}

export async function getSubscriptionByCreem(
  subscriptionId?: string | null,
  customerId?: string | null,
): Promise<SubscriptionRow | null> {
  await ensureBillingTables();
  if (subscriptionId) {
    const rows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT * FROM billing_subscription WHERE subscription_id = $1 LIMIT 1`,
      subscriptionId,
    );
    if (rows?.[0]) return normRow(rows[0]);
  }
  if (customerId) {
    const rows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT * FROM billing_subscription WHERE customer_id = $1 LIMIT 1`,
      customerId,
    );
    if (rows?.[0]) return normRow(rows[0]);
  }
  return null;
}

export interface SubscriptionPatch {
  user_id: string;
  customer_id?: string | null;
  subscription_id?: string | null;
  plan?: string;
  cycle?: string;
  status?: string;
  current_period_end?: string | null;
  cancel_at_period_end?: boolean;
}

/** 合并式 upsert：未提供的字段沿用库里已有的值。 */
export async function upsertSubscription(patch: SubscriptionPatch): Promise<SubscriptionRow> {
  await ensureBillingTables();
  const existing = await getSubscription(patch.user_id);
  const merged = {
    user_id: patch.user_id,
    customer_id: patch.customer_id !== undefined ? patch.customer_id : existing?.customer_id ?? null,
    subscription_id:
      patch.subscription_id !== undefined ? patch.subscription_id : existing?.subscription_id ?? null,
    plan: patch.plan ?? existing?.plan ?? "free",
    cycle: patch.cycle ?? existing?.cycle ?? "monthly",
    status: patch.status ?? existing?.status ?? "none",
    current_period_end:
      patch.current_period_end !== undefined
        ? patch.current_period_end
        : existing?.current_period_end ?? null,
    cancel_at_period_end:
      patch.cancel_at_period_end !== undefined
        ? patch.cancel_at_period_end
        : existing?.cancel_at_period_end ?? false,
  };
  await prisma.$executeRawUnsafe(
    `INSERT INTO billing_subscription
       (user_id, provider, customer_id, subscription_id, plan, cycle, status, current_period_end, cancel_at_period_end, updated_at)
     VALUES ($1,'creem',$2,$3,$4,$5,$6,$7,$8,now())
     ON CONFLICT (user_id) DO UPDATE SET
       customer_id = EXCLUDED.customer_id,
       subscription_id = EXCLUDED.subscription_id,
       plan = EXCLUDED.plan,
       cycle = EXCLUDED.cycle,
       status = EXCLUDED.status,
       current_period_end = EXCLUDED.current_period_end,
       cancel_at_period_end = EXCLUDED.cancel_at_period_end,
       updated_at = now()`,
    merged.user_id,
    merged.customer_id,
    merged.subscription_id,
    merged.plan,
    merged.cycle,
    merged.status,
    merged.current_period_end,
    merged.cancel_at_period_end,
  );
  return { ...merged, provider: "creem", updated_at: new Date().toISOString() };
}

export interface BillingEventInput {
  userId?: string | null;
  eventType: string;
  plan?: string | null;
  amountCents?: number | null;
  currency?: string;
  externalId?: string | null;
  meta?: Record<string, unknown>;
}

export async function recordBillingEvent(ev: BillingEventInput): Promise<void> {
  await ensureBillingTables();
  await prisma.$executeRawUnsafe(
    `INSERT INTO billing_event (user_id, provider, event_type, plan, amount_cents, currency, external_id, meta)
     VALUES ($1,'creem',$2,$3,$4,$5,$6,$7::jsonb)`,
    ev.userId ?? null,
    ev.eventType,
    ev.plan ?? null,
    ev.amountCents ?? null,
    (ev.currency || "usd").toLowerCase().slice(0, 8),
    ev.externalId ?? null,
    JSON.stringify(ev.meta || {}).slice(0, 4000),
  );
}

/** 当前 status 对应的实际权益：pro 或 free。 */
export function effectivePlan(status: string | null | undefined, periodEnd?: string | null): "pro" | "free" {
  const s = String(status || "").toLowerCase();
  if (s === "active" || s === "trialing" || s === "past_due" || s === "paid") return "pro";
  if (s === "scheduled_cancel") {
    return periodEnd && Date.parse(periodEnd) > Date.now() ? "pro" : "free";
  }
  return "free";
}

function creemMeta(obj: any): Record<string, any> {
  return (obj && obj.metadata) || (obj && obj.subscription && obj.subscription.metadata) || {};
}

function creemAmount(obj: any): { amountCents: number | null; currency: string } {
  const order = (obj && obj.order) || {};
  const tx = (obj && (obj.last_transaction || obj.transaction)) || {};
  const raw =
    order.amount_paid ?? order.amount ?? tx.amount_paid ?? tx.amount ?? obj?.amount ?? obj?.refund_amount ?? null;
  const n = Number(raw);
  const currency = order.currency || tx.currency || obj?.currency || obj?.refund_currency || "usd";
  return { amountCents: Number.isFinite(n) ? n : null, currency: String(currency).toLowerCase().slice(0, 8) };
}

function resolvePlanCycle(obj: any, existing: SubscriptionRow | null) {
  const meta = creemMeta(obj);
  const rawCycle = meta.cycle;
  const cycle: BillingCycle =
    rawCycle === "yearly" || rawCycle === "monthly"
      ? rawCycle
      : existing?.cycle === "yearly"
        ? "yearly"
        : "monthly";
  const userId = String(meta.user_id || meta.userId || existing?.user_id || "");
  return { userId, cycle, plan: PRO_PLAN_ID };
}

/**
 * 把 Creem 的一笔已支付 checkout 落到订阅表。
 * 返回 applied=false 的情况：checkout 未完成 / 无法确定用户 / 状态与库里完全一致（幂等）。
 */
export async function applyCreemCheckout(
  checkout: any,
  source: "webhook" | "sync",
): Promise<{ applied: boolean; userId?: string; plan?: string; alreadyActive?: boolean }> {
  if (!checkout || checkout.status !== "completed") return { applied: false };
  const subObj = checkout.subscription && typeof checkout.subscription === "object" ? checkout.subscription : null;
  const subId = idOf(checkout.subscription) || idOf(subObj);
  const customerId = idOf(checkout.customer) || idOf(subObj?.customer);
  const existing = await getSubscriptionByCreem(subId, customerId);
  const pc = resolvePlanCycle(checkout, existing);
  const userId = pc.userId || existing?.user_id || "";
  if (!userId) return { applied: false };
  const status = String(subObj?.status || "active").toLowerCase() as SubscriptionStatus;
  const periodEnd = subObj ? isoFromTime(subObj.current_period_end_date || subObj.next_transaction_date) : null;
  const same =
    existing &&
    existing.subscription_id &&
    subId &&
    existing.subscription_id === subId &&
    existing.plan === pc.plan &&
    existing.status === status &&
    (existing.current_period_end || null) === (periodEnd || null);
  if (same) return { applied: false, userId, plan: pc.plan, alreadyActive: true };
  await upsertSubscription({
    user_id: userId,
    customer_id: customerId || null,
    subscription_id: subId || null,
    plan: pc.plan,
    cycle: pc.cycle,
    status,
    current_period_end: periodEnd,
    cancel_at_period_end: status === "scheduled_cancel",
  });
  if (source === "sync") {
    const amt = creemAmount(checkout);
    await recordBillingEvent({
      userId,
      eventType: "checkout.completed",
      plan: pc.plan,
      amountCents: amt.amountCents,
      currency: amt.currency,
      externalId: checkout.id || null,
      meta: { cycle: pc.cycle, source: "return_sync" },
    });
  }
  return { applied: true, userId, plan: pc.plan };
}

/**
 * 从 Creem 拉一笔 checkout 并（若已支付）同步到本地 —— 用户付款回到 /pricing 时的即时确认，
 * 真正可信的授予仍以 webhook 为准（这里只是快速反馈，二者幂等）。
 */
export async function syncCheckoutForUser(
  userId: string,
  checkoutId: string,
): Promise<{ paid: boolean; applied: boolean; checkoutStatus: string | null; error?: string }> {
  if (!creemApiKey() || !/^[A-Za-z0-9_-]{4,120}$/.test(checkoutId)) {
    return { paid: false, applied: false, checkoutStatus: null, error: "checkout_not_found" };
  }
  const cres: CreemResponse = await creemRequest("GET", `/v1/checkouts?checkout_id=${encodeURIComponent(checkoutId)}`);
  const checkout = cres.data;
  const meta = creemMeta(checkout);
  if (!cres.ok || !checkout || (meta.user_id !== userId && meta.userId !== userId)) {
    return { paid: false, applied: false, checkoutStatus: null, error: "checkout_not_found_or_forbidden" };
  }
  let full = checkout;
  if (checkout.status === "completed" && checkout.subscription && typeof checkout.subscription === "string") {
    const sres = await creemRequest("GET", `/v1/subscriptions?subscription_id=${encodeURIComponent(checkout.subscription)}`);
    if (sres.ok && sres.data) full = { ...checkout, subscription: sres.data };
  }
  const applied = await applyCreemCheckout(full, "sync");
  return {
    paid: checkout.status === "completed",
    applied: !!applied.applied,
    checkoutStatus: checkout.status || null,
  };
}

export interface WebhookResult {
  duplicate?: boolean;
  type: string;
  plan: string | null;
  userId?: string | null;
}

/** 处理一条已验签的 Creem webhook 事件（幂等）。 */
export async function handleCreemEvent(evt: any): Promise<WebhookResult> {
  await ensureBillingTables();
  const evtId = String(evt?.id || "").slice(0, 200);
  const type = String(evt?.eventType || evt?.type || "webhook").slice(0, 100);
  if (!evtId) throw new Error("missing_event_id");

  const seen = await prisma.$queryRawUnsafe<any[]>(
    `SELECT id FROM webhook_event WHERE id = $1 LIMIT 1`,
    evtId,
  );
  if (seen?.[0]) return { duplicate: true, type, plan: null };

  const obj = evt.object || {};
  const subId = type.startsWith("checkout.") ? idOf(obj.subscription) : type.startsWith("subscription.") ? idOf(obj.id) : idOf(obj.subscription);
  const customerId = idOf(obj.customer) || idOf(obj.subscription?.customer);
  const existing = await getSubscriptionByCreem(subId, customerId);
  const pc = resolvePlanCycle(obj, existing);
  let userId = pc.userId;
  let plan = pc.plan;
  const cycle = pc.cycle;
  const periodEnd = isoFromTime(obj.current_period_end_date || obj.subscription?.current_period_end_date || obj.next_transaction_date);
  let appliedPlan: string | null = null;

  if (type === "checkout.completed") {
    const r = await applyCreemCheckout(obj, "webhook");
    if (r.userId) userId = r.userId;
    appliedPlan = r.plan ?? null;
  } else if (["subscription.active", "subscription.paid", "subscription.trialing", "subscription.update"].includes(type)) {
    if (userId) {
      const status = String(
        obj.status || (type === "subscription.trialing" ? "trialing" : "active"),
      ).toLowerCase();
      await upsertSubscription({
        user_id: userId,
        customer_id: customerId || null,
        subscription_id: subId || null,
        plan,
        cycle,
        status,
        current_period_end: periodEnd,
        cancel_at_period_end: status === "scheduled_cancel",
      });
      appliedPlan = effectivePlan(status, periodEnd);
    }
  } else if (type === "subscription.scheduled_cancel") {
    if (userId) {
      await upsertSubscription({
        user_id: userId,
        customer_id: customerId || null,
        subscription_id: subId || null,
        plan,
        cycle,
        status: "scheduled_cancel",
        current_period_end: periodEnd,
        cancel_at_period_end: true,
      });
      appliedPlan = effectivePlan("scheduled_cancel", periodEnd);
    }
  } else if (
    ["subscription.canceled", "subscription.expired", "subscription.unpaid", "subscription.paused"].includes(type)
  ) {
    if (userId) {
      const status = type.slice("subscription.".length);
      await upsertSubscription({
        user_id: userId,
        customer_id: customerId || null,
        subscription_id: subId || null,
        plan,
        cycle,
        status,
        current_period_end: periodEnd,
        cancel_at_period_end: false,
      });
      appliedPlan = "free";
    }
  } else if (type === "subscription.past_due") {
    if (userId) {
      await upsertSubscription({
        user_id: userId,
        customer_id: customerId || null,
        subscription_id: subId || null,
        plan,
        cycle,
        status: "past_due",
        current_period_end: periodEnd,
        cancel_at_period_end: false,
      });
      appliedPlan = effectivePlan("past_due", periodEnd);
    }
  } else if (type === "refund.created") {
    if (userId && String(obj.status || "").toLowerCase() === "succeeded") {
      await upsertSubscription({
        user_id: userId,
        customer_id: customerId || null,
        subscription_id: subId || null,
        plan,
        cycle,
        status: "refunded",
        cancel_at_period_end: false,
      });
      appliedPlan = "free";
    }
  }
  // dispute.created 只记账，权益变化由订阅生命周期事件处理

  await prisma.$executeRawUnsafe(
    `INSERT INTO webhook_event (id, provider, type, meta) VALUES ($1,'creem',$2,$3::jsonb)
     ON CONFLICT (id) DO NOTHING`,
    evtId,
    type,
    JSON.stringify({ userId: userId || null, plan: plan || null, subscription: subId || null, status: obj.status || null }).slice(0, 2000),
  );
  const amt = creemAmount(obj);
  await recordBillingEvent({
    userId: userId || null,
    eventType: type,
    plan: appliedPlan || plan || null,
    amountCents: amt.amountCents,
    currency: amt.currency,
    externalId: evtId,
    meta: { cycle, status: obj.status || null, subscription: subId || null },
  });
  return { type, plan: appliedPlan, userId: userId || null };
}

export async function listBillingEvents(userId: string, limit = 20) {
  await ensureBillingTables();
  const rows = await prisma.$queryRawUnsafe<any[]>(
    `SELECT id, event_type, plan, amount_cents, currency, external_id, created_at
     FROM billing_event WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`,
    userId,
    limit,
  );
  return (rows || []).map((r) => ({
    id: Number(r.id),
    eventType: String(r.event_type),
    plan: r.plan || null,
    amountCents: r.amount_cents ?? null,
    currency: r.currency || "usd",
    externalId: r.external_id || null,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
  }));
}
