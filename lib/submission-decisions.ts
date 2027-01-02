import decisions from "../data/submission-decisions.json";
import { buildSubmissionReply, SubmissionDecision, ReplyReport } from "./submission-replies";
import { queueMail } from "./mail-outbox";
import { badgeHtml, badgeMarkdown, BADGE_UTM } from "./badge-embed";
import listings from "../data/new-listings.json";

/**
 * 投稿决策覆盖层（2027-01-01）
 *
 * 站点没有给外部开「审核后台」的登录入口（也拿不到 Pages 环境里的管理密钥），
 * 所以编辑决策就用站点一贯的「仓库即后台」：`data/submission-decisions.json`
 * 里一条 = 一个判断（按提交网址匹配，大小写/末尾斜杠/utm 参数不敏感）。
 *
 * 什么时候生效：投稿者（或我们）查 `/api/directory/submission/:id` 时，
 * 如果库里还是 pending/received/triaged，而覆盖层里有对应决定，
 * 就落库（status + note）、并用 3 套模板之一把回信放进 mail_outbox（只发一次）。
 */
interface DecisionRow {
  url: string;
  status: SubmissionDecision;
  note: string;
}

export function normalizeUrl(raw: string): string {
  try {
    const u = new URL(raw.trim());
    return `${u.protocol}//${u.host.replace(/^www\./, "")}${u.pathname.replace(/\/+$/, "")}`.toLowerCase();
  } catch {
    return raw.trim().toLowerCase().replace(/\/+$/, "");
  }
}

export function findDecision(url: string): DecisionRow | null {
  const target = normalizeUrl(url);
  const rows = (decisions as DecisionRow[]) || [];
  return rows.find((d) => normalizeUrl(d.url) === target) || null;
}

/** 生成回信并放进 outbox（失败不抛，状态更新不受影响）。 */
export async function sendDecisionReply(
  email: string,
  decision: SubmissionDecision,
  name: string,
  url: string,
  note: string,
  report?: ReplyReport,
) {
  if (!email) return;
  const { subject, body: base } = buildSubmissionReply(decision, { name, url, note, report });
  let body = base;
  if (decision === "accepted") {
    // 上线回信带徽章代码（v2 方案 P1-6）：命中新收录清单就给直达该条目的锚点，
    // 否则退回徽章生成页，保证每封通过回信都「即拷即用」。
    const entry = ((listings as { listings?: Array<{ id: string; url: string }> }).listings || []).find(
      (l) => normalizeUrl(l.url) === normalizeUrl(url),
    );
    const link = entry
      ? `https://craftisle.com/directory/curated?${BADGE_UTM}#${entry.id}`
      : `https://craftisle.com/directory/badge?${BADGE_UTM}`;
    body +=
      `\n\n---\n\nYour "Featured on Craftisle" badge (copy-paste, works on any site):\n\n` +
      `HTML:\n${badgeHtml(link)}\n\n` +
      `Markdown:\n${badgeMarkdown(link)}\n\n` +
      `Listing link it points to: ${link}\n` +
      `Prefer to tweak it? https://craftisle.com/directory/badge`;
  }
  await queueMail({ to: email, subject, body, kind: `submission-${decision}` });
}
