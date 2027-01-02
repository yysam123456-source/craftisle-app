import { NextResponse } from "../../../../lib/api-compat";
import { readEnv } from "../../../../lib/runtime-env";
import { SITE_CONFIG_KEYS, getSiteConfig, setSiteConfig } from "../../../../lib/site-config";
import { queueMail } from "../../../../lib/mail-outbox";

/**
 * 站点运行时配置管理（2027-01-02）
 * POST /api/admin/config?secret=CRON_SECRET
 *   body { action: "get" }                                  —— 看哪些配置已设置（值脱敏）
 *   body { action: "set", set: { resend_api_key, ... } }    —— 写入 site_config（DB 键值表，60s 缓存）
 *   body { action: "test_mail", to: "x@y.com" }             —— 发一封测试邮件验证发信链路
 *
 * 为什么存在：Cloudflare Pages 环境变量只能从面板改（当前 CF token 对 Pages 项目没有权限），
 * 仓库又是公开的不能放密钥；于是把发信密钥等运行时配置放进数据库，由 GitHub Actions
 * （.github/workflows/site-config-sync.yml，持有 CRON_SECRET 与仓库 secret）调这里写入。
 * 鉴权同 /api/cron/*（query secret == Workers 机密 CRON_SECRET）。
 */
export const dynamic = "force-dynamic";

function isAuthorized(req: Request): boolean {
  const secret = readEnv("CRON_SECRET") || "";
  if (!secret) return false;
  const url = new URL(req.url);
  const given = url.searchParams.get("secret") || req.headers.get("x-admin-secret") || "";
  return given === secret;
}

function preview(v: string): string {
  if (!v) return "";
  return v.length <= 8 ? `…(${v.length})` : `${v.slice(0, 4)}…${v.slice(-2)}(${v.length})`;
}

async function describeConfig() {
  const keys: Record<string, { set: boolean; preview: string }> = {};
  for (const k of SITE_CONFIG_KEYS) {
    const v = await getSiteConfig(k, "");
    keys[k] = { set: !!v, preview: preview(v) };
  }
  return {
    keys,
    env: {
      resend_api_key: !!readEnv("RESEND_API_KEY"),
      mail_from: readEnv("MAIL_FROM") || readEnv("EMAIL_FROM") || "",
    },
  };
}

export async function POST(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const action = String(body.action || "get");
  try {
    if (action === "get") {
      return NextResponse.json({ ok: true, ...(await describeConfig()) });
    }
    if (action === "set") {
      const set = body.set && typeof body.set === "object" ? body.set : {};
      const applied: string[] = [];
      for (const k of Object.keys(set)) {
        if (!(SITE_CONFIG_KEYS as readonly string[]).includes(k)) continue;
        const v = set[k];
        if (v === null || v === undefined) continue;
        await setSiteConfig(k, String(v).trim());
        applied.push(k);
      }
      return NextResponse.json({ ok: true, applied, ...(await describeConfig()) });
    }
    if (action === "test_mail") {
      const to = String(body.to || "").trim();
      if (!to) return NextResponse.json({ ok: false, error: "missing_to" }, { status: 400 });
      const r = await queueMail({
        to,
        subject: "Craftisle mail pipeline test",
        body:
          "This is a test email from craftisle.com's submission pipeline.\n\n" +
          "If you received it, outbound mail (Resend) is wired up correctly.\n\n" +
          "—\nCraftisle · https://craftisle.com",
        kind: "test",
      });
      return NextResponse.json({ ok: true, mail: r, ...(await describeConfig()) });
    }
    return NextResponse.json({ ok: false, error: "unknown_action" }, { status: 400 });
  } catch (err) {
    console.error("[admin/config] failed:", err);
    return NextResponse.json(
      { ok: false, error: String((err as Error)?.message || err).slice(0, 300) },
      { status: 500 },
    );
  }
}
