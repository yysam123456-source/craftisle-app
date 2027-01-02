import { prisma } from "./db";
import { queueMail } from "./mail-outbox";

/**
 * 轻反馈闭环（2027-01-02，v2 方案 §6「反馈与共创」+ §7 交互度量）
 *
 * 两个只需一步即可发声的通道，都落新建表（CREATE TABLE IF NOT EXISTS；CF 运行时 DB 角色无 ALTER 权限）：
 *   - tool_error_report：工具页点「No」后写下哪里出错（带 tool_id、页面路径、UA）
 *   - tool_request：搜索零结果 / 找不到工具时写下一句话需求（带来源：palette / tools / 404）
 * 同时给 hello@craftisle.com 排一封通知进 mail_outbox（有发信通道就发，没有就 queued 留档，不影响响应）。
 * 不采指纹，不存文件内容；email 选填，仅用于回复。
 */
let ready = false;

async function ensureTables(): Promise<void> {
  if (ready) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS tool_error_report (
      id         text PRIMARY KEY,
      tool_id    text NOT NULL DEFAULT '',
      message    text NOT NULL,
      email      text NOT NULL DEFAULT '',
      path       text NOT NULL DEFAULT '',
      ua         text NOT NULL DEFAULT '',
      status     text NOT NULL DEFAULT 'new',
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS tool_request (
      id         text PRIMARY KEY,
      query      text NOT NULL,
      message    text NOT NULL DEFAULT '',
      email      text NOT NULL DEFAULT '',
      source     text NOT NULL DEFAULT 'unknown',
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  ready = true;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TOOL_ID_RE = /^[a-z0-9-]{1,80}$/;
const SOURCES = new Set(["palette", "tools", "not-found", "tool-page", "contact", "unknown"]);

export interface FeedbackInput {
  kind: "tool_error" | "tool_request";
  toolId?: string;
  message: string;
  email?: string;
  query?: string;
  source?: string;
  path?: string;
  ua?: string;
}

export function parseFeedback(body: unknown): { ok: true; value: FeedbackInput } | { ok: false; error: string } {
  const b = (body || {}) as Record<string, unknown>;
  const kind = String(b.kind ?? "");
  if (kind !== "tool_error" && kind !== "tool_request") return { ok: false, error: "Unknown feedback type." };
  const message = String(b.message ?? "").trim();
  const query = String(b.query ?? "").trim();
  if (message.length < 3 && query.length < 3) return { ok: false, error: "Please write at least a few words." };
  if (message.length > 2000 || query.length > 300) return { ok: false, error: "That is a bit too long — please shorten it." };
  const email = String(b.email ?? "").trim();
  if (email && !EMAIL_RE.test(email)) return { ok: false, error: "Enter a valid email, or leave it empty." };
  const toolId = String(b.toolId ?? "").trim();
  return {
    ok: true,
    value: {
      kind,
      toolId: TOOL_ID_RE.test(toolId) ? toolId : "",
      message,
      email: email.slice(0, 200),
      query: query.slice(0, 300),
      source: SOURCES.has(String(b.source ?? "")) ? String(b.source) : "unknown",
      path: String(b.path ?? "").slice(0, 300),
      ua: String(b.ua ?? "").slice(0, 300),
    },
  };
}

function refId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function saveFeedback(v: FeedbackInput): Promise<{ id: string; kind: FeedbackInput["kind"] }> {
  await ensureTables();
  if (v.kind === "tool_error") {
    const id = refId("err");
    await prisma.$executeRawUnsafe(
      `INSERT INTO tool_error_report (id, tool_id, message, email, path, ua) VALUES ($1, $2, $3, $4, $5, $6)`,
      id, v.toolId || "", v.message, v.email || "", v.path || "", v.ua || "",
    );
    notify(id, `Tool problem: ${v.toolId || "unknown"}`, v).catch(() => {});
    return { id, kind: v.kind };
  }
  const id = refId("req");
  const query = v.query || v.message.slice(0, 120);
  await prisma.$executeRawUnsafe(
    `INSERT INTO tool_request (id, query, message, email, source) VALUES ($1, $2, $3, $4, $5)`,
    id, query, v.message || query, v.email || "", v.source || "unknown",
  );
  notify(id, `Tool request: ${query}`, v).catch(() => {});
  return { id, kind: v.kind };
}

async function notify(id: string, subject: string, v: FeedbackInput): Promise<void> {
  const body = [
    `ref: ${id}`,
    `kind: ${v.kind}`,
    v.toolId ? `tool: ${v.toolId}` : "",
    v.source ? `source: ${v.source}` : "",
    v.path ? `path: ${v.path}` : "",
    v.query ? `query: ${v.query}` : "",
    `message: ${v.message}`,
    v.email ? `reply-to: ${v.email}` : "reply-to: (not given)",
    v.ua ? `ua: ${v.ua}` : "",
  ].filter(Boolean).join("\n");
  await queueMail({ to: "hello@craftisle.com", subject: `[${id}] ${subject}`.slice(0, 180), body, kind: "feedback" });
}
