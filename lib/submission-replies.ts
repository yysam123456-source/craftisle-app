/**
 * 投稿回信模板（3 套）—— v2 方案 8.2「通过 / 补件 / 拒绝」
 * 口径：每封都说清楚「结论 + 为什么 + 下一步」，拒绝也要致谢并说明会进需求库。
 */
export type SubmissionDecision = "accepted" | "needs_info" | "rejected";

export interface ReplyInput {
  name: string;
  url: string;
  note?: string;
}

export function buildSubmissionReply(decision: SubmissionDecision, input: ReplyInput): { subject: string; body: string } {
  const { name, url, note } = input;
  const tail =
    "\n\n—\nCraftisle Directory · hand-checked free tools\nhttps://craftisle.com/directory\nReply to this email if you have questions.";

  if (decision === "accepted") {
    return {
      subject: `Accepted: ${name} is going on Craftisle`,
      body:
        `Hi,\n\nGood news — ${name} (${url}) passed our review and has been accepted into the Craftisle directory.\n\n` +
        `What happens next:\n` +
        `- Listings go live in our weekly batch (Fridays). We write a short editorial note: who it is for, who it is not for, and the closest Craftisle alternative.\n` +
        `- When it is live you get the link plus a ready-to-paste "Featured on Craftisle" badge code by email.\n` +
        (note ? `- Editor note: ${note}\n` : "") +
        tail,
    };
  }

  if (decision === "needs_info") {
    return {
      subject: `One more thing needed for ${name}`,
      body:
        `Hi,\n\nThanks for submitting ${name} (${url}). We are interested, but we cannot finish the review yet.\n\n` +
        `What we still need:\n` +
        (note ? `${note}\n` : `- A one-line description of what a first-time visitor can do in under a minute.\n- Which features are free, and which need an account or payment.\n`) +
        `\nReply to this email with the missing details and we will pick the review back up. You can also check your receipt page any time.` +
        tail,
    };
  }

  return {
    subject: `About your Craftisle submission: ${name}`,
    body:
      `Hi,\n\nThanks for sending ${name} (${url}). We looked at it and it is not a fit for the directory right now.\n\n` +
      `Why:\n` +
      (note ? `${note}\n` : `- It does not do enough beyond what a visitor can already do for free on Craftisle or with a general-purpose tool.\n`) +
      `\nWe keep every suggestion in our build queue — tools that people ask for repeatedly are the ones we build ourselves next. ` +
      `If you change the product and want us to take another look, just reply to this email.` +
      tail,
  };
}
