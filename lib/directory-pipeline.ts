import { prisma } from "./db";
import { indexguardScan, IgScanResult } from "./indexguard";
import { isHostListed, hostOfUrl } from "./directory-hosts";
import { findDecision, sendDecisionReply, normalizeUrl } from "./submission-decisions";
import { buildRecheckReply } from "./submission-replies";
import { queueMail, flushOutbox } from "./mail-outbox";
import { getSiteConfigNumber } from "./site-config";
import {
  ensureDirectorySubmissionTable,
  ensureSubmissionMetaTable,
  setSubmissionStatus,
  claimReplySlot,
} from "./directory-submission";

/**
 * 站外投稿自动流水线（2027-01-02）
 *
 * 全自动、零人工：投稿 → 预审（垃圾/重复/格式）→ IndexGuard 扫描评分 → 自动结论
 * → 回信（带评分报告 + IndexGuard 外链）→ 通过条目由 GitHub Actions 写入
 * data/new-listings.json 上线 → 上线后 30 天自动复验，掉分预警 / 死链下架。
 *
 * 状态机（submission_pipeline.stage）：
 *   new             刚进来，等预审/扫描（扫描失败会重试，最多 3 次）
 *   manual          仓库 data/submission-decisions.json 的人工决定命中
 *   decided         自动拒绝（含重复 / 垃圾 / 分数不够 / 死链）
 *   needs_info      连续 3 次扫描失败，回信请投稿者确认链接
 *   publish_pending 自动通过，等 GitHub Actions 写仓库 + 部署
 *   published       已上线；recheck_at 到点自动复验
 *   recheck_warn    复验掉分 ≥ 阈值，预警已发，14 天后再看
 *   delisted        复验死链 / P0 失败，已下架
 *
 * 为什么状态放独立新表：Cloudflare 运行时数据库角色对既有表没有 ALTER 权限
 * （见 lib/directory-submission.ts 的注释），只能 CREATE TABLE IF NOT EXISTS 建新表。
 */

let pipelineTablesReady = false;

export async function ensurePipelineTables(): Promise<void> {
  if (pipelineTablesReady) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS submission_pipeline (
      submission_id  text PRIMARY KEY,
      url_norm       text NOT NULL DEFAULT '',
      email_norm     text NOT NULL DEFAULT '',
      stage          text NOT NULL DEFAULT 'new',
      decision       text NOT NULL DEFAULT '',
      reason         text NOT NULL DEFAULT '',
      score          numeric,
      grade          text NOT NULL DEFAULT '',
      vetoed         boolean NOT NULL DEFAULT false,
      share_url      text NOT NULL DEFAULT '',
      scan_id        text NOT NULL DEFAULT '',
      scan_attempts  integer NOT NULL DEFAULT 0,
      passed_cnt     integer NOT NULL DEFAULT 0,
      failed_cnt     integer NOT NULL DEFAULT 0,
      top_issues     text NOT NULL DEFAULT '',
      listing_id     text NOT NULL DEFAULT '',
      listing_url    text NOT NULL DEFAULT '',
      published_at   timestamptz,
      recheck_at     timestamptz,
      recheck_score  numeric,
      recheck_delta  numeric,
      recheck_count  integer NOT NULL DEFAULT 0,
      recheck_fails  integer NOT NULL DEFAULT 0,
      last_error     text NOT NULL DEFAULT '',
      created_at     timestamptz NOT NULL DEFAULT now(),
      updated_at     timestamptz NOT NULL DEFAULT now()
    )
  `);
  await ensureDirectorySubmissionTable();
  await ensureSubmissionMetaTable();
  pipelineTablesReady = true;
}

// ── 行结构 ────────────────────────────────────────────────

export interface PipelineRow {
  submission_id: string;
  stage: string;
  decision: string;
  reason: string;
  score: number | null;
  grade: string;
  share_url: string;
  listing_id: string;
  listing_url: string;
  scan_attempts: number;
  recheck_score: number | null;
  recheck_delta: number | null;
  recheck_count: number;
  recheck_fails: number;
  last_error: string;
  published_at?: string | Date | null;
  recheck_at?: string | Date | null;
}

type PipelinePatch = Partial<{
  url_norm: string;
  email_norm: string;
  stage: string;
  decision: string;
  reason: string;
  score: number | null;
  grade: string;
  vetoed: boolean;
  share_url: string;
  scan_id: string;
  scan_attempts: number;
  passed_cnt: number;
  failed_cnt: number;
  top_issues: string;
  listing_id: string;
  listing_url: string;
  recheck_score: number | null;
  recheck_delta: number | null;
  recheck_count: number;
  recheck_fails: number;
  last_error: string;
}>;

const PATCH_COLS = new Set([
  "url_norm",
  "email_norm",
  "stage",
  "decision",
  "reason",
  "score",
  "grade",
  "vetoed",
  "share_url",
  "scan_id",
  "scan_attempts",
  "passed_cnt",
  "failed_cnt",
  "top_issues",
  "listing_id",
  "listing_url",
  "recheck_score",
  "recheck_delta",
  "recheck_count",
  "recheck_fails",
  "last_error",
]);

/** upsert 一行流水线状态（只更新传入的列）。 */
export async function upsertPipeline(id: string, patch: PipelinePatch): Promise<void> {
  await ensurePipelineTables();
  const cols = Object.keys(patch).filter((k) => PATCH_COLS.has(k));
  const vals: unknown[] = [];
  const insertCols = ["submission_id", ...cols];
  const ph = insertCols.map((_, i) => `$${i + 1}`);
  vals.push(id);
  for (const c of cols) vals.push((patch as Record<string, unknown>)[c] ?? null);
  const updates = cols.map((c) => `${c} = EXCLUDED.${c}`).join(", ");
  await prisma.$executeRawUnsafe(
    `INSERT INTO submission_pipeline (${insertCols.join(", ")})
     VALUES (${ph.join(", ")})
     ON CONFLICT (submission_id) DO UPDATE SET ${updates || "stage = submission_pipeline.stage"}, updated_at = now()`,
    ...vals,
  );
}

export async function getPipelineRow(id: string): Promise<PipelineRow | null> {
  await ensurePipelineTables();
  const rows = await prisma.$queryRawUnsafe<PipelineRow[]>(
    `SELECT * FROM submission_pipeline WHERE submission_id = $1 LIMIT 1`,
    id,
  );
  return rows?.[0] ?? null;
}

// ── 预审（不调外部服务） ───────────────────────────────────

const SHORTENER_HOSTS = new Set([
  "bit.ly", "t.co", "tinyurl.com", "goo.gl", "rb.gy", "shorturl.at", "is.gd", "cutt.ly", "rebrand.ly", "ow.ly", "buff.ly",
]);
const DISPOSABLE_EMAIL_DOMAINS = new Set([
  "mailinator.com", "tempmail.com", "temp-mail.org", "10minutemail.com", "guerrillamail.com", "yopmail.com",
  "trashmail.com", "sharklasers.com", "throwawaymail.com", "getnada.com", "maildrop.cc", "dispostable.com",
]);
const SPAM_RE =
  /\b(casino|viagra|cialis|porn|xxx|escort|essay\s*writing|buy\s*backlinks?|replica\s*watch|payday\s*loan|forex\s*signals?|binary\s*options?|crypto\s*giveaway|loan\s*offer|seo\s*backlink|cheap\s*backlinks?|buy\s*followers)\b/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

export interface PrefilterInput {
  name: string;
  url: string;
  description: string;
  email: string;
}

export interface PrefilterResult {
  ok: boolean;
  code?: string;
  reason?: string;
  emailUsable?: boolean;
}

export function prefilterSubmission(i: PrefilterInput): PrefilterResult {
  const rawUrl = (i.url || "").trim();
  let u: URL;
  try {
    u = new URL(rawUrl.includes("://") ? rawUrl : `https://${rawUrl}`);
  } catch {
    return { ok: false, code: "invalid_url", reason: "The URL could not be parsed." };
  }
  if (!/^https?:$/.test(u.protocol)) {
    return { ok: false, code: "invalid_url", reason: "Only http(s) URLs can be listed." };
  }
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  if (!host || host === "localhost" || host.endsWith(".local") || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) {
    return { ok: false, code: "invalid_host", reason: "The URL points to a local or private address." };
  }
  if (host === "craftisle.com" || host.endsWith(".craftisle.com")) {
    return { ok: false, code: "own_site", reason: "That is one of our own Craftisle properties." };
  }
  if (SHORTENER_HOSTS.has(host)) {
    return { ok: false, code: "shortener", reason: "URL shorteners are not accepted — submit the final destination URL." };
  }
  if (isHostListed(host)) {
    return { ok: false, code: "duplicate", reason: `${host} is already listed in the Craftisle directory.` };
  }
  const name = (i.name || "").trim();
  if (name.length < 2) {
    return { ok: false, code: "bad_name", reason: "The tool name is too short." };
  }
  if (((i.description || "").trim()).length < 20) {
    return { ok: false, code: "bad_description", reason: "The description is too short (minimum 20 characters)." };
  }
  if (SPAM_RE.test(`${name} ${i.description || ""}`)) {
    return { ok: false, code: "spam", reason: "The submission matches our spam filter." };
  }
  const email = (i.email || "").trim().toLowerCase();
  let emailUsable = false;
  if (email) {
    if (!EMAIL_RE.test(email)) {
      return { ok: false, code: "bad_email", reason: "The contact email address is not valid." };
    }
    const edom = email.split("@")[1] || "";
    if (DISPOSABLE_EMAIL_DOMAINS.has(edom)) {
      return { ok: false, code: "disposable_email", reason: "Temporary/disposable email addresses are not accepted — use a real contact address." };
    }
    emailUsable = true;
  }
  return { ok: true, emailUsable };
}

// ── 扫描结论策略 ───────────────────────────────────────────

export interface ScanPolicy {
  decision: "accepted" | "rejected" | "needs_review";
  score: number | null;
  grade: string;
  reason: string;
  issueNames: string[];
}

function findCheck(scan: IgScanResult, id: string): boolean {
  return (scan.admissionChecks || []).some((c) => c.id === id && c.status === "reject");
}

/**
 * 目录自己的准入标准（在 IndexGuard 报告之上）：
 *   一票否决：主链接不可用（G-DIR-00a）、非全站 HTTPS / 混合内容（G-DIR-03）、
 *             以及 diagnosis.blockers（任何非试点 P0 规则失败，如 noindex / robots 全站封锁）。
 *   2027-01-02 起改为诊断口径：不再用分数卡线（覆盖率不足 100% 时 IndexGuard 也不出分），
 *   通过条件 = 已测范围内没有 P0 阻断项；minScore 仅作为无 diagnosis 字段时的旧口径兜底。
 * 注：IndexGuard 的 G-DIR-02「iframe 不可嵌入」是游戏目录标准，工具目录不适用，忽略。
 */
export function decideFromScan(scan: IgScanResult, minScore: number): ScanPolicy {
  const diag = scan.diagnosis;
  const grade = scan.grade || "";
  const issues = scan.issues || [];
  const issueNames = issues.map((x) => x.name);
  const blockers: string[] = [];
  if (findCheck(scan, "G-DIR-00a")) blockers.push("main URL is unreachable (dead link or non-200 response)");
  if (findCheck(scan, "G-DIR-03")) blockers.push("site is not fully HTTPS or loads mixed content");

  // 诊断口径（2027-01-02）：IndexGuard 是诊断器，不是打分器。
  // 通过条件 = 已测范围内没有 P0 阻断项；分数只在覆盖率 100% 时作为参考，不再用分数线卡人。
  if (diag) {
    // 站点拦截了自动访问（403 / Cloudflare 挑战页 / 探测不可达）：不能判拒，也不能自动通过 → 进人工复核队列
    if (diag.blocked && diag.blocked.detected) {
      return {
        decision: "needs_review",
        score: null,
        grade,
        reason:
          `IndexGuard could not verify the page automatically: ${diag.blocked.reason || "the site blocked the automated scan"}. ` +
          `It stays in the manual review queue — no action needed from the submitter unless we ask.`,
        issueNames: [],
      };
    }
    const diagBlockers = (diag.blockers || []).filter((b) => b && b.ruleId);
    if (diagBlockers.length) blockers.push(`must-pass check failed: ${diagBlockers.slice(0, 3).map((x) => x.name).join(", ")}`);
    if (blockers.length) {
      return {
        decision: "rejected",
        score: diag.score,
        grade,
        reason: `Blocking issue: ${blockers.join("; ")}.`,
        issueNames,
      };
    }
    const cov = diag.coverage || { evaluated: 0, applicable: 0, pct: 0 };
    const risks = diag.risks || [];
    const riskNote = risks.length
      ? `${risks.length} risk finding(s): ${risks.slice(0, 3).map((x) => x.name).join("; ")}`
      : "no risk findings in the measured scope";
    const un = diag.unmeasured?.count ?? 0;
    return {
      decision: "accepted",
      score: diag.score,
      grade,
      reason:
        `IndexGuard diagnosis: ${diag.verdict} — no blocking (P0) findings; ${riskNote}; ` +
        `coverage ${cov.pct}% (${cov.evaluated}/${cov.applicable} applicable rules, ${un} unmeasured)` +
        (diag.score != null ? `; reference score ${diag.score}/100` : "") + ".",
      issueNames,
    };
  }

  const score = Number(scan.score ?? 0);
  const p0 = issues.filter((x) => x.severity === "P0" && !x.pilot);
  if (scan.vetoed && p0.length) blockers.push(`must-pass check failed: ${p0.map((x) => x.name).join(", ")}`);
  else if (scan.vetoed) blockers.push("a must-pass (P0) check failed");

  if (blockers.length) {
    return {
      decision: "rejected",
      score,
      grade,
      reason: `Blocking issue: ${blockers.join("; ")}.`,
      issueNames,
    };
  }
  if (score < minScore) {
    const top = issues.slice(0, 4).map((x) => x.name);
    return {
      decision: "rejected",
      score,
      grade,
      reason:
        `IndexGuard score ${score.toFixed(1)}/100 (grade ${grade || "D"}) is below our listing bar of ${minScore} (grade B).` +
        (top.length ? ` Main failing checks: ${top.join("; ")}.` : ""),
      issueNames,
    };
  }
  return {
    decision: "accepted",
    score,
    grade,
    reason: `IndexGuard ${score.toFixed(1)}/100 (grade ${grade || "-"})${scan.passed != null ? `, ${scan.passed} checks passed` : ""}.`,
    issueNames,
  };
}

// ── 小工具 ────────────────────────────────────────────────

function slugifyName(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "listing"
  );
}

function ensureScheme(url: string): string {
  const s = url.trim();
  return s.includes("://") ? s : `https://${s}`;
}

function topIssuesText(scan: IgScanResult): string {
  return JSON.stringify((scan.issues || []).slice(0, 8).map((x) => ({ id: x.ruleId, name: x.name, sev: x.severity })));
}

function reportOf(scan: IgScanResult | null, shareUrl: string) {
  if (!scan) return shareUrl ? { url: shareUrl } : undefined;
  const d = scan.diagnosis;
  return {
    score: typeof scan.score === "number" ? scan.score : undefined,
    grade: scan.grade,
    url: shareUrl || scan.reportUrl || undefined,
    issues: (scan.issues || []).slice(0, 4).map((x) => x.name),
    verdict: d?.verdict,
    blockers: d?.counts?.blockers,
    risks: d?.counts?.risks,
    coveragePct: d?.coverage?.pct,
    unmeasured: d?.unmeasured?.count,
  };
}

// ── 1) 自动预审 + 评分（triage） ───────────────────────────

interface OpenSubmission {
  id: string;
  name: string;
  url: string;
  description: string;
  category: string;
  email: string;
}

export interface PublishQueueItem {
  submissionId: string;
  suggestedId: string;
  name: string;
  url: string;
  host: string;
  category: string;
  description: string;
  score: number | null;
  grade: string;
  passed: number;
  failed: number;
  reportUrl: string;
  scannedAt: string;
  diagnosis?: { verdict: string; blockers: number; risks: number; advisories: number; coveragePct: number; unmeasured: number };
}

export interface TriageResult {
  ok: true;
  scanned: number;
  accepted: number;
  rejected: number;
  needsInfo: number;
  manual: number;
  retryLater: number;
  publish: PublishQueueItem[];
  details: Array<{ id: string; name: string; outcome: string; score?: number | null; grade?: string; reason?: string }>;
}

async function rejectSubmission(
  c: OpenSubmission,
  reason: string,
  opts: { code?: string; scan?: IgScanResult | null; shareUrl?: string; stage?: string },
): Promise<void> {
  const scan = opts.scan || null;
  await upsertPipeline(c.id, {
    url_norm: normalizeUrl(c.url),
    email_norm: (c.email || "").toLowerCase(),
    stage: opts.stage || "decided",
    decision: "rejected",
    reason: reason.slice(0, 480),
    score: scan && typeof scan.score === "number" ? scan.score : null,
    grade: scan?.grade || "",
    vetoed: !!scan?.vetoed,
    share_url: opts.shareUrl || scan?.reportUrl || "",
    scan_id: scan?.scanId || "",
    top_issues: scan ? topIssuesText(scan) : "",
    last_error: opts.code || "",
  });
  await setSubmissionStatus(c.id, "rejected", reason).catch(() => {});
  const first = await claimReplySlot(c.id).catch(() => false);
  if (first && c.email) {
    await sendDecisionReply(c.email, "rejected", c.name, c.url, reason.slice(0, 480), reportOf(scan, opts.shareUrl || scan?.reportUrl || "")).catch(
      (e) => console.error("[pipeline] reject reply failed", c.id, e),
    );
  }
}

export async function runTriage(limit = 3): Promise<TriageResult> {
  await ensurePipelineTables();
  const minScore = await getSiteConfigNumber("dir_min_score", 65);

  const rows = await prisma.$queryRawUnsafe<OpenSubmission[]>(
    `SELECT s.id, s.name, s.url, s.description, s.category, s.email
       FROM directory_submission s
       LEFT JOIN submission_meta m ON m.submission_id = s.id
       LEFT JOIN submission_pipeline p ON p.submission_id = s.id
      WHERE COALESCE(NULLIF(m.status, ''), NULLIF(s.status, ''), 'pending') IN ('pending', 'received', 'triaged')
        AND (p.submission_id IS NULL OR p.stage = 'new')
      ORDER BY s.submitted_at ASC
      LIMIT 80`,
  );

  const result: TriageResult = {
    ok: true,
    scanned: 0,
    accepted: 0,
    rejected: 0,
    needsInfo: 0,
    manual: 0,
    retryLater: 0,
    publish: [],
    details: [],
  };

  for (const c of rows || []) {
    const email = (c.email || "").trim();
    // ① 仓库里的人工决定优先（保持「仓库即后台」的老路，不被自动化改写）
    const manual = findDecision(c.url);
    if (manual) {
      await setSubmissionStatus(c.id, manual.status, manual.note).catch(() => {});
      await upsertPipeline(c.id, {
        url_norm: normalizeUrl(c.url),
        email_norm: email.toLowerCase(),
        stage: "manual",
        decision: manual.status,
        reason: manual.note.slice(0, 480),
      });
      const first = await claimReplySlot(c.id).catch(() => false);
      if (first && email) {
        await sendDecisionReply(email, manual.status, c.name, c.url, manual.note).catch(() => {});
      }
      result.manual++;
      result.details.push({ id: c.id, name: c.name, outcome: "manual:" + manual.status });
      continue;
    }

    // ② 预审（纯本地规则，不算扫描配额）
    const pre = prefilterSubmission({ name: c.name, url: c.url, description: c.description, email });
    if (!pre.ok) {
      await rejectSubmission(c, pre.reason || "Rejected by pre-check.", { code: pre.code });
      result.rejected++;
      result.details.push({ id: c.id, name: c.name, outcome: "rejected:" + pre.code, reason: pre.reason });
      continue;
    }

    if (result.scanned >= limit) break; // 本轮扫描配额用完，剩下的下轮再说
    result.scanned++;

    const prev = await getPipelineRow(c.id);
    const attempts = Number(prev?.scan_attempts ?? 0) + 1;

    // ③ IndexGuard 扫描
    let scan = await indexguardScan(ensureScheme(c.url));
    if (!scan.ok) {
      // 限流（rate limit）不是站点的问题，不消耗重试次数
      const rateLimited = /rate|limit|429/i.test(scan.error || scan.message || "");
      const effAttempts = rateLimited ? attempts - 1 : attempts;
      if (!rateLimited && effAttempts >= 3) {
        const note =
          `We could not load ${c.url} with our automated checker after ${effAttempts} attempts (${scan.error || "unreachable"}). ` +
          `Please confirm the page opens publicly without login and reply with the final URL.`;
        await upsertPipeline(c.id, {
          url_norm: normalizeUrl(c.url),
          email_norm: email.toLowerCase(),
          stage: "needs_info",
          decision: "needs_info",
          reason: note.slice(0, 480),
          scan_attempts: effAttempts,
          last_error: (scan.error || "").slice(0, 200),
        });
        await setSubmissionStatus(c.id, "needs_info", note).catch(() => {});
        const first = await claimReplySlot(c.id).catch(() => false);
        if (first && email) {
          await sendDecisionReply(email, "needs_info", c.name, c.url, note).catch(() => {});
        }
        result.needsInfo++;
        result.details.push({ id: c.id, name: c.name, outcome: "needs_info", reason: scan.error });
      } else {
        await upsertPipeline(c.id, {
          url_norm: normalizeUrl(c.url),
          email_norm: email.toLowerCase(),
          stage: "new",
          scan_attempts: effAttempts,
          last_error: (scan.error || scan.message || "scan_failed").slice(0, 200),
        });
        result.retryLater++;
        result.details.push({ id: c.id, name: c.name, outcome: "retry_later", reason: scan.error });
      }
      continue;
    }

    // ④ 结论：先看重定向后的最终域名是不是已收录，再按策略判
    const finalHost = (scan.host || hostOfUrl(scan.finalUrl || c.url) || "").toLowerCase();
    if (finalHost && isHostListed(finalHost)) {
      const reason = `${finalHost} is already listed in the Craftisle directory.`;
      await rejectSubmission(c, reason, { code: "duplicate_final", scan, shareUrl: scan.reportUrl, stage: "decided" });
      result.rejected++;
      result.details.push({ id: c.id, name: c.name, outcome: "rejected:duplicate", reason });
      continue;
    }

    const pol = decideFromScan(scan, minScore);
    const shareUrl = scan.reportUrl || "";
    if (pol.decision === "needs_review") {
      await upsertPipeline(c.id, {
        url_norm: normalizeUrl(c.url),
        email_norm: email.toLowerCase(),
        stage: "needs_review",
        decision: "needs_review",
        reason: pol.reason.slice(0, 480),
        score: null,
        grade: pol.grade,
        vetoed: false,
        share_url: shareUrl,
        scan_id: scan.scanId || "",
        scan_attempts: attempts,
        passed_cnt: Number(scan.passed ?? 0),
        failed_cnt: Number(scan.failed ?? 0),
        top_issues: topIssuesText(scan),
        last_error: "blocked_by_site",
      });
      result.details.push({ id: c.id, name: c.name, outcome: "needs_review", reason: pol.reason });
      continue;
    }
    if (pol.decision === "accepted") {
      await upsertPipeline(c.id, {
        url_norm: normalizeUrl(c.url),
        email_norm: email.toLowerCase(),
        stage: "publish_pending",
        decision: "accepted",
        reason: pol.reason.slice(0, 480),
        score: pol.score,
        grade: pol.grade,
        vetoed: false,
        share_url: shareUrl,
        scan_id: scan.scanId || "",
        scan_attempts: attempts,
        passed_cnt: Number(scan.passed ?? 0),
        failed_cnt: Number(scan.failed ?? 0),
        top_issues: topIssuesText(scan),
        last_error: "",
      });
      result.accepted++;
      result.publish.push({
        submissionId: c.id,
        suggestedId: slugifyName(c.name),
        name: c.name.trim(),
        url: scan.finalUrl || ensureScheme(c.url),
        host: finalHost,
        category: c.category || "Other",
        description: (c.description || "").trim(),
        score: pol.score,
        grade: pol.grade,
        passed: Number(scan.passed ?? 0),
        failed: Number(scan.failed ?? 0),
        reportUrl: shareUrl,
        scannedAt: new Date().toISOString(),
        diagnosis: scan.diagnosis
          ? {
              verdict: scan.diagnosis.verdict,
              blockers: scan.diagnosis.counts?.blockers ?? 0,
              risks: scan.diagnosis.counts?.risks ?? 0,
              advisories: scan.diagnosis.counts?.advisories ?? 0,
              coveragePct: scan.diagnosis.coverage?.pct ?? 0,
              unmeasured: scan.diagnosis.unmeasured?.count ?? 0,
            }
          : undefined,
      });
      result.details.push({ id: c.id, name: c.name, outcome: "accepted", score: pol.score, grade: pol.grade, reason: pol.reason });
    } else {
      await rejectSubmission(c, pol.reason, { scan, shareUrl, stage: "decided" });
      result.rejected++;
      result.details.push({ id: c.id, name: c.name, outcome: "rejected:score", score: pol.score, grade: pol.grade, reason: pol.reason });
    }
  }

  // ⑤ 之前已判定通过、但还没等到「写仓库 + 部署 + confirm」的条目，每轮重新放进发布队列
  //    （GitHub Actions 侧幂等：条目已在 data/new-listings.json 里就只做 confirm，不重复提交）
  try {
    const pending = await prisma.$queryRawUnsafe<
      Array<{
        submission_id: string;
        score: string | number | null;
        grade: string | null;
        share_url: string | null;
        passed_cnt: number | null;
        failed_cnt: number | null;
        name: string;
        url: string;
        category: string;
        description: string;
      }>
    >(
      `SELECT p.submission_id, p.score, p.grade, p.share_url, p.passed_cnt, p.failed_cnt,
              s.name, s.url, s.category, s.description
         FROM submission_pipeline p
         JOIN directory_submission s ON s.id = p.submission_id
        WHERE p.stage = 'publish_pending'
        ORDER BY p.updated_at ASC
        LIMIT 20`,
    );
    const already = new Set(result.publish.map((x) => x.submissionId));
    for (const row of pending || []) {
      if (already.has(row.submission_id)) continue;
      const host = hostOfUrl(row.url) || "";
      result.publish.push({
        submissionId: row.submission_id,
        suggestedId: slugifyName(row.name),
        name: row.name,
        url: ensureScheme(row.url),
        host,
        category: row.category || "Other",
        description: (row.description || "").trim(),
        score: Number(String(row.score ?? 0)),
        grade: row.grade || "",
        passed: Number(row.passed_cnt ?? 0),
        failed: Number(row.failed_cnt ?? 0),
        reportUrl: row.share_url || "",
        scannedAt: new Date().toISOString(),
      });
    }
  } catch (e) {
    console.error("[pipeline] re-offer publish_pending failed:", e);
  }

  return result;
}

// ── 2) 上线确认（GitHub Actions 写仓库并部署成功后调） ─────

export interface ConfirmResult {
  published: number;
  removed: number;
  skipped: number;
}

export async function confirmPublish(
  published: Array<{ submissionId: string; listingId?: string; url?: string }>,
  removed: Array<{ submissionId: string; listingId?: string }>,
): Promise<ConfirmResult> {
  await ensurePipelineTables();
  const recheckDays = Math.round(await getSiteConfigNumber("dir_recheck_days", 30));
  const out: ConfirmResult = { published: 0, removed: 0, skipped: 0 };

  for (const item of published || []) {
    const row = await getPipelineRow(item.submissionId);
    const sub = await getSub(item.submissionId);
    if (!row || !sub || row.stage === "published") {
      out.skipped++;
      continue;
    }
    if (row.stage !== "publish_pending") {
      out.skipped++;
      continue;
    }
    const listingId = item.listingId || row.listing_id || slugifyName(sub.name);
    const url = item.url || sub.url;
    const score = row.score != null ? Number(String(row.score)) : null;
    const note =
      `Accepted — IndexGuard ${score != null ? score.toFixed(1) : "-"}/100 (grade ${row.grade || "-"}). ` +
      `Live at https://craftisle.com/directory/curated#${listingId}. Re-checked automatically every ${recheckDays} days.`;
    await prisma.$executeRawUnsafe(
      `UPDATE submission_pipeline
          SET stage='published', decision='accepted', listing_id=$2, listing_url=$3,
              published_at=now(), recheck_at=now() + ($4::int * interval '1 day'),
              recheck_score=score, recheck_delta=NULL, recheck_fails=0, updated_at=now()
        WHERE submission_id=$1`,
      item.submissionId,
      listingId,
      url,
      recheckDays,
    );
    await setSubmissionStatus(item.submissionId, "published", note).catch(() => {});
    const first = await claimReplySlot(item.submissionId).catch(() => false);
    if (first && sub.email) {
      await sendDecisionReply(sub.email, "accepted", sub.name, url, note, {
        score: score ?? undefined,
        grade: row.grade || undefined,
        url: row.share_url || undefined,
      }).catch((e) => console.error("[pipeline] accept reply failed", item.submissionId, e));
    }
    out.published++;
  }

  for (const item of removed || []) {
    const row = await getPipelineRow(item.submissionId);
    const sub = await getSub(item.submissionId);
    if (!row || !sub || row.stage === "delisted") {
      out.skipped++;
      continue;
    }
    const listingId = item.listingId || row.listing_id;
    const note = `Removed after the scheduled re-check: ${row.reason || row.last_error || "page failed the re-check"}`.slice(0, 480);
    await upsertPipeline(item.submissionId, { stage: "delisted", decision: "delisted", reason: note });
    await setSubmissionStatus(item.submissionId, "delisted", note).catch(() => {});
    if (sub.email) {
      const { subject, body } = buildRecheckReply("delisted", {
        name: sub.name,
        url: row.listing_url || sub.url,
        note,
        report: { score: row.recheck_score != null ? Number(String(row.recheck_score)) : undefined, grade: row.grade || undefined, url: row.share_url || undefined },
      });
      await queueMail({ to: sub.email, subject, body, kind: "submission-delisted" }).catch(() => {});
    }
    out.removed++;
  }

  return out;
}

async function getSub(id: string): Promise<OpenSubmission | null> {
  const rows = await prisma.$queryRawUnsafe<OpenSubmission[]>(
    `SELECT id, name, url, description, category, email FROM directory_submission WHERE id = $1 LIMIT 1`,
    id,
  );
  return rows?.[0] ?? null;
}

// ── 3) 30 天复验（recheck） ─────────────────────────────────

export interface RecheckResult {
  ok: true;
  checked: number;
  healthy: number;
  warned: number;
  removed: Array<{ submissionId: string; listingId: string }>;
  details: Array<{ id: string; name: string; outcome: string; score?: number; delta?: number; reason?: string }>;
}

export async function runRechecks(limit = 2): Promise<RecheckResult> {
  await ensurePipelineTables();
  const recheckDays = Math.round(await getSiteConfigNumber("dir_recheck_days", 30));
  const warnDrop = await getSiteConfigNumber("dir_warn_drop", 12);

  const rows = await prisma.$queryRawUnsafe<
    Array<PipelineRow & { name: string; url: string; email: string }>
  >(
    `SELECT p.*, s.name, s.url, s.email
       FROM submission_pipeline p
       JOIN directory_submission s ON s.id = p.submission_id
      WHERE p.stage IN ('published', 'recheck_warn')
        AND p.recheck_at IS NOT NULL AND p.recheck_at <= now()
      ORDER BY p.recheck_at ASC
      LIMIT 30`,
  );

  const out: RecheckResult = { ok: true, checked: 0, healthy: 0, warned: 0, removed: [], details: [] };

  for (const r of rows || []) {
    if (out.checked >= limit) break;
    out.checked++;
    const id = r.submission_id;
    const target = ensureScheme(r.listing_url || r.url);
    const scan = await indexguardScan(target);
    const fails = Number(r.recheck_fails ?? 0) + 1;

    if (!scan.ok) {
      // 复验扫描失败：连续失败不急着下架（可能只是上游限流/超时），1 天后重试，3 次失败后放慢到 2 天
      const retryDays = fails >= 3 ? 2 : 1;
      await prisma.$executeRawUnsafe(
        `UPDATE submission_pipeline
            SET recheck_fails=$2, recheck_at=now() + ($3::int * interval '1 day'), last_error=$4, updated_at=now()
          WHERE submission_id=$1`,
        id,
        fails,
        retryDays,
        (scan.error || "scan_failed").slice(0, 200),
      );
      out.details.push({ id, name: r.name, outcome: "scan_failed", reason: scan.error });
      continue;
    }

    const diag = scan.diagnosis;
    const hasRealScore = typeof scan.score === "number";
    // 诊断口径下匿名静态扫描不再给分：没有分数时用诊断严重级折算一个稳定分档（REJECT=0 / REVIEW=70 / PASS=100），
    // 只用于记录与阈值比较；同时只有真分数才做「掉分」告警，避免口径切换造成误报。
    const severityScore = diag ? (diag.verdict === "REJECT" ? 0 : diag.verdict === "PASS" ? 100 : 70) : 0;
    const newScore = hasRealScore ? Number(scan.score) : severityScore;
    const baseScore = r.recheck_score != null ? Number(String(r.recheck_score)) : r.score != null ? Number(String(r.score)) : newScore;
    const delta = Math.round((newScore - baseScore) * 10) / 10;
    const shareUrl = scan.reportUrl || r.share_url || "";
    const dead = findCheck(scan, "G-DIR-00a") || findCheck(scan, "G-DIR-03");
    const p0 = (scan.issues || []).filter((x) => x.severity === "P0" && !x.pilot);
    const mustFail = dead || (diag ? diag.verdict === "REJECT" : scan.vetoed);
    const issueNames = (scan.issues || []).slice(0, 4).map((x) => x.name);

    if (mustFail) {
      const why = dead
        ? "the page could not be loaded (dead link or non-HTTPS/mixed content)"
        : `must-pass check failed: ${p0.map((x) => x.name).join(", ") || "P0 rule"}`;
      await upsertPipeline(id, {
        stage: "remove_pending",
        decision: "delisted",
        reason: why.slice(0, 480),
        recheck_score: newScore,
        recheck_delta: delta,
        recheck_count: Number(r.recheck_count ?? 0) + 1,
        recheck_fails: 0,
        share_url: shareUrl,
        top_issues: topIssuesText(scan),
        last_error: "",
      });
      out.removed.push({ submissionId: id, listingId: r.listing_id });
      out.details.push({ id, name: r.name, outcome: "remove_pending", score: newScore, delta, reason: why });
      continue;
    }

    if (hasRealScore && delta <= -warnDrop) {
      const wasWarn = r.stage === "recheck_warn";
      const note = `Score dropped ${Math.abs(delta).toFixed(1)} points since the last check (${baseScore.toFixed(1)} → ${newScore.toFixed(1)}).`;
      await prisma.$executeRawUnsafe(
        `UPDATE submission_pipeline
            SET stage='recheck_warn', recheck_score=$2, recheck_delta=$3, recheck_count=recheck_count+1,
                recheck_fails=0, share_url=$4, top_issues=$5, reason=$6, last_error='',
                recheck_at=now() + interval '14 day', updated_at=now()
          WHERE submission_id=$1`,
        id,
        newScore,
        delta,
        shareUrl,
        topIssuesText(scan),
        note,
      );
      if (!wasWarn && r.email) {
        const { subject, body } = buildRecheckReply("warn", {
          name: r.name,
          url: target,
          note,
          report: {
            score: hasRealScore ? newScore : undefined,
            grade: scan.grade,
            url: shareUrl,
            issues: issueNames,
            verdict: diag?.verdict,
            blockers: diag?.counts?.blockers,
            risks: diag?.counts?.risks,
            coveragePct: diag?.coverage?.pct,
            unmeasured: diag?.unmeasured?.count,
          },
        });
        await queueMail({ to: r.email, subject, body, kind: "submission-recheck-warn" }).catch(() => {});
      }
      out.warned++;
      out.details.push({ id, name: r.name, outcome: "recheck_warn", score: newScore, delta, reason: note });
      continue;
    }

    await prisma.$executeRawUnsafe(
      `UPDATE submission_pipeline
          SET stage='published', recheck_score=$2, recheck_delta=$3, recheck_count=recheck_count+1,
              recheck_fails=0, share_url=$4, top_issues=$5, last_error='',
              recheck_at=now() + ($6::int * interval '1 day'), updated_at=now()
        WHERE submission_id=$1`,
      id,
      newScore,
      delta,
      shareUrl,
      topIssuesText(scan),
      recheckDays,
    );
    out.healthy++;
    out.details.push({ id, name: r.name, outcome: "healthy", score: newScore, delta });
  }

  // 之前已判下架、但还没等到「从仓库删掉 + confirm」的条目，每轮重新放进下架队列
  try {
    const pendingRemove = await prisma.$queryRawUnsafe<Array<{ submission_id: string; listing_id: string | null }>>(
      `SELECT submission_id, listing_id FROM submission_pipeline WHERE stage = 'remove_pending' ORDER BY updated_at ASC LIMIT 20`,
    );
    const already = new Set(out.removed.map((x) => x.submissionId));
    for (const row of pendingRemove || []) {
      if (already.has(row.submission_id)) continue;
      out.removed.push({ submissionId: row.submission_id, listingId: row.listing_id || "" });
    }
  } catch (e) {
    console.error("[pipeline] re-offer remove_pending failed:", e);
  }

  return out;
}

// ── 4) 状态总览（给流水线日志 / 管理查看） ─────────────────

export async function pipelineStatus(): Promise<Record<string, unknown>> {
  await ensurePipelineTables();
  const stages = await prisma.$queryRawUnsafe<Array<{ stage: string; n: number }>>(
    `SELECT stage, count(*)::int AS n FROM submission_pipeline GROUP BY stage ORDER BY stage`,
  );
  const outbox = await prisma.$queryRawUnsafe<Array<{ status: string; n: number }>>(
    `SELECT status, count(*)::int AS n FROM mail_outbox GROUP BY status ORDER BY status`,
  );
  const pending = await prisma.$queryRawUnsafe<Array<{ n: number }>>(
    `SELECT count(*)::int AS n
       FROM directory_submission s
       LEFT JOIN submission_meta m ON m.submission_id = s.id
       LEFT JOIN submission_pipeline p ON p.submission_id = s.id
      WHERE COALESCE(NULLIF(m.status, ''), NULLIF(s.status, ''), 'pending') IN ('pending', 'received', 'triaged')
        AND (p.submission_id IS NULL OR p.stage = 'new')`,
  );
  const recent = await prisma.$queryRawUnsafe<Array<Record<string, unknown>>>(
    `SELECT p.submission_id, p.stage, p.decision, p.score, p.grade, p.recheck_at, p.recheck_score, p.recheck_delta, p.updated_at,
            s.name, s.url, s.email
       FROM submission_pipeline p
       JOIN directory_submission s ON s.id = p.submission_id
      ORDER BY p.updated_at DESC
      LIMIT 20`,
  );
  return {
    ok: true,
    stages: Object.fromEntries((stages || []).map((s) => [s.stage, s.n])),
    outbox: Object.fromEntries((outbox || []).map((s) => [s.status, s.n])),
    openPending: pending?.[0]?.n ?? 0,
    recent: (recent || []).map((r) => ({
      ...r,
      // 邮箱脱敏：只露前 2 位与域名
      email: maskEmail(String(r.email || "")),
    })),
  };
}

/**
 * 管道快照（B3，2027-01-03）：给工作台/仓库看的精简状态，**不含邮箱、不含 URL**。
 * 由 .github/workflows/directory-pipeline.yml 每轮写到 data/directory-pipeline-status.json，
 * 工作台 kernel/directory_pipeline.py 直接读 raw 文件，不再依赖本地持有 CRON_SECRET。
 */
export interface PipelineSnapshot {
  updatedAt: string;
  counts: {
    pending: number;
    publish_pending: number;
    published: number;
    rejected: number;
    recheck_warn: number;
    remove_pending: number;
  };
  outbox: { queued: number; sent_today: number };
  recent: Array<{ id: string; name: string; status: string; updatedAt: string }>;
}

export async function pipelineSnapshot(): Promise<PipelineSnapshot> {
  await ensurePipelineTables();
  const stageRows = await prisma.$queryRawUnsafe<Array<{ stage: string; n: number }>>(
    `SELECT stage, count(*)::int AS n FROM submission_pipeline GROUP BY stage`,
  );
  const stages: Record<string, number> = Object.fromEntries((stageRows || []).map((r) => [r.stage, r.n]));
  const rejRows = await prisma.$queryRawUnsafe<Array<{ n: number }>>(
    `SELECT count(*)::int AS n FROM submission_pipeline WHERE decision = 'rejected' AND stage NOT IN ('publish_pending','published','recheck_warn')`,
  );
  const openRows = await prisma.$queryRawUnsafe<Array<{ n: number }>>(
    `SELECT count(*)::int AS n
       FROM directory_submission s
       LEFT JOIN submission_meta m ON m.submission_id = s.id
       LEFT JOIN submission_pipeline p ON p.submission_id = s.id
      WHERE COALESCE(NULLIF(m.status, ''), NULLIF(s.status, ''), 'pending') IN ('pending', 'received', 'triaged')
        AND (p.submission_id IS NULL OR p.stage = 'new')`,
  );
  const outRows = await prisma.$queryRawUnsafe<Array<{ queued: number; sent_today: number }>>(
    `SELECT
        count(*) FILTER (WHERE status = 'queued')::int AS queued,
        count(*) FILTER (WHERE status = 'sent' AND sent_at >= date_trunc('day', now()))::int AS sent_today
       FROM mail_outbox`,
  );
  const recent = await prisma.$queryRawUnsafe<Array<{ id: string; name: string; stage: string; updated_at: Date }>>(
    `SELECT p.submission_id AS id, COALESCE(s.name, '') AS name, p.stage, p.updated_at
       FROM submission_pipeline p
       LEFT JOIN directory_submission s ON s.id = p.submission_id
      ORDER BY p.updated_at DESC
      LIMIT 10`,
  );
  return {
    updatedAt: new Date().toISOString(),
    counts: {
      pending: openRows?.[0]?.n ?? 0,
      publish_pending: stages.publish_pending || 0,
      published: stages.published || 0,
      rejected: rejRows?.[0]?.n ?? 0,
      recheck_warn: stages.recheck_warn || 0,
      remove_pending: stages.remove_pending || 0,
    },
    outbox: { queued: outRows?.[0]?.queued ?? 0, sent_today: outRows?.[0]?.sent_today ?? 0 },
    // 只给 id/name/status/时间；邮箱与 URL 一律不进快照
    recent: (recent || []).map((r) => ({
      id: String(r.id || ""),
      name: String(r.name || ""),
      status: String(r.stage || ""),
      updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : "",
    })),
  };
}

function maskEmail(email: string): string {
  if (!email) return "";
  const [a, b] = email.split("@");
  if (!b) return "";
  return `${a.slice(0, 2)}***@${b}`;
}

// ── 5) 一轮跑完（GitHub Actions 每 30 分钟调一次） ─────────

export interface RunAllResult {
  ok: true;
  startedAt: string;
  mailFlushed: { sent: number; failed: number; queued: number };
  triage: TriageResult;
  recheck: RecheckResult;
  publish: PublishQueueItem[];
  remove: Array<{ submissionId: string; listingId: string }>;
  outboxBefore: { sent: number; failed: number; queued: number };
}

export async function runPipelineAll(opts: { triageLimit?: number; recheckLimit?: number } = {}): Promise<RunAllResult> {
  const startedAt = new Date().toISOString();
  const mailFlushed = await flushOutbox(10).catch(() => ({ sent: 0, failed: 0, queued: 0 }));
  const triage = await runTriage(opts.triageLimit ?? 3);
  const recheck = await runRechecks(opts.recheckLimit ?? 2);
  return {
    ok: true,
    startedAt,
    mailFlushed,
    triage,
    recheck,
    publish: triage.publish,
    remove: recheck.removed,
    outboxBefore: mailFlushed,
  };
}
