/**
 * 投稿回信模板（3 套）—— v2 方案 8.2「通过 / 补件 / 拒绝」
 * 2027-01-02：带上 IndexGuard 自动评分结果与公开报告链接（推广 IndexGuard 的外链位）。
 * 口径：每封都说清楚「结论 + 为什么 + 下一步」，拒绝也要致谢并说明会进需求库。
 */
export type SubmissionDecision = "accepted" | "needs_info" | "rejected";

export interface ReplyReport {
  score?: number;
  grade?: string;
  url?: string;
  issues?: string[];
}

export interface ReplyInput {
  name: string;
  url: string;
  note?: string;
  report?: ReplyReport;
}

function reportLine(report?: ReplyReport): string {
  if (!report || (report.score == null && !report.url)) return "";
  const parts: string[] = [];
  if (report.score != null) {
    parts.push(`IndexGuard score: ${report.score}/100${report.grade ? ` (grade ${report.grade})` : ""}`);
  }
  let s = parts.length ? `\nAutomated check — ${parts.join(", ")}.` : "";
  if (report.issues?.length) {
    s += `\nFailing checks: ${report.issues.slice(0, 4).join("; ")}.`;
  }
  if (report.url) {
    s += `\nFull report (shareable): ${report.url}`;
  }
  return s;
}

const IG_PROMO =
  "\n\nWant to re-run the check yourself? IndexGuard scans any page across 7 layers and 56 checks and tells you exactly what to fix: https://indexguard.craftisle.com";

export function buildSubmissionReply(decision: SubmissionDecision, input: ReplyInput): { subject: string; body: string } {
  const { name, url, note, report } = input;
  const tail =
    "\n\n—\nCraftisle Directory · auto-checked + editor-read free tools\nhttps://craftisle.com/directory\nReply to this email if you have questions.";

  if (decision === "accepted") {
    return {
      subject: `Accepted: ${name} is going on Craftisle`,
      body:
        `Hi,\n\nGood news — ${name} (${url}) passed our automated review and has been accepted into the Craftisle directory.\n` +
        reportLine(report) +
        `\n\nWhat happens next:\n` +
        `- Your listing goes live with the next site build (usually within the hour of this email). The live link and a ready-to-paste "Featured on Craftisle" badge code are below.\n` +
        `- We re-scan every listed tool every 30 days with IndexGuard. If your page stops loading or drops sharply in score, we will email you before anything is removed.\n` +
        `- Listed tools are free to submit and free to keep listed. If you want us to point visitors to a closer match of yours, just reply.\n` +
        (note ? `- Editor note: ${note}\n` : "") +
        tail,
    };
  }

  if (decision === "needs_info") {
    return {
      subject: `One more thing needed for ${name}`,
      body:
        `Hi,\n\nThanks for submitting ${name} (${url}). We could not finish the automated review yet.\n\n` +
        `What we still need:\n` +
        (note ? `${note}\n` : `- A one-line description of what a first-time visitor can do in under a minute.\n- Which features are free, and which need an account or payment.\n`) +
        reportLine(report) +
        `\nReply to this email with the missing details and we will pick the review back up. You can also check your receipt page any time.` +
        tail,
    };
  }

  return {
    subject: `About your Craftisle submission: ${name}`,
    body:
      `Hi,\n\nThanks for sending ${name} (${url}). Our automated check ran on it and it does not meet the directory bar right now.\n\n` +
      `Why:\n` +
      (note ? `${note}\n` : `- It does not do enough beyond what a visitor can already do for free on Craftisle or with a general-purpose tool.\n`) +
      reportLine(report) +
      IG_PROMO +
      `\n\nFix the items above, then submit again — resubmitting the same URL is fine and re-opens the review: https://craftisle.com/directory/submit` +
      tail,
  };
}

/** 复验邮件：上线 30 天后复扫，掉分预警或已下架。 */
export function buildRecheckReply(kind: "warn" | "delisted", input: ReplyInput): { subject: string; body: string } {
  const { name, url, note, report } = input;
  const tail =
    "\n\n—\nCraftisle Directory · auto-checked + editor-read free tools\nhttps://craftisle.com/directory";
  if (kind === "warn") {
    return {
      subject: `Heads-up: ${name} scored lower on its 30-day re-check`,
      body:
        `Hi,\n\nYour listing ${name} (${url}) is still live on Craftisle, but our scheduled IndexGuard re-check scored it noticeably lower than at listing time.\n\n` +
        (note ? `${note}\n` : "") +
        reportLine(report) +
        IG_PROMO +
        `\n\nNo action is strictly required. If the page keeps degrading at the next re-check we may pause the listing — fixing the items above keeps it up.` +
        tail,
    };
  }
  return {
    subject: `${name} was removed from Craftisle after its re-check`,
    body:
      `Hi,\n\nDuring the 30-day re-check of your listing ${name} (${url}) the page could not be loaded properly (or failed a must-pass check), so we removed it from the directory to keep the list clean.\n\n` +
      (note ? `${note}\n` : "") +
      reportLine(report) +
      IG_PROMO +
      `\n\nOnce the page is reachable again, submit the same URL and it will go through the automated review again: https://craftisle.com/directory/submit` +
      tail,
  };
}
