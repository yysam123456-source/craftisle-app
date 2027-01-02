/**
 * IndexGuard 云端扫描客户端（2027-01-02）
 *
 * 目录自动审核的评分器：调 IndexGuard 的匿名静态扫描 API
 *   POST {base}/v1/web/scan   body { url, pageType }  → 201 { ok, scanId, accessToken, report, summary, diagnostics }
 *   POST {base}/v1/web/scans/{scanId}/share?key={accessToken} → { ok, shareToken, sharePath }
 * 公开分享页：{base}{sharePath}
 *
 * 注意：
 *   - 匿名扫描口径是服务端静态档（deviceTier T0），只评估 T0 的 ~30 条规则；
 *     runtime 维度（T2 浏览器内测量）这里是 null，属于预期。
 *   - report.admission 是给游戏目录（GameDir）用的准入判定，其中
 *     G-DIR-02「iframe 不可嵌入」对工具目录不适用，所以这里不直接用 admission.verdict，
 *     由 lib/directory-pipeline.ts 按我们自己的目录标准（死链 / 非 HTTPS / P0 一票否决 / 分数）判定。
 */
const DEFAULT_BASE = "https://indexguard.craftisle.com";
const SCAN_UA = "CraftisleDirectoryBot/1.0 (+https://craftisle.com/directory/submit)";

export interface IgAdmissionCheck {
  id: string;
  name: string;
  status: string; // pass | reject | review | needs_tier | unmeasured | manual
  note?: string;
}

export interface IgDiagnosisFinding {
  ruleId: string;
  name: string;
  severity: string;
  layer?: string;
  pilot?: boolean;
  fix?: string[];
  verify?: string;
}

export interface IgDiagnosis {
  verdict: "PASS" | "REVIEW" | "REJECT" | string;
  blocked?: { detected: boolean; status?: number; kind?: string; reason?: string };
  reasons: Array<{ code: string; text: string }>;
  blockers: IgDiagnosisFinding[];
  risks: IgDiagnosisFinding[];
  advisories: IgDiagnosisFinding[];
  counts: { blockers: number; risks: number; advisories: number };
  unmeasured: {
    count: number;
    needsBrowser: number;
    items: Array<{ ruleId: string; name: string; why: string; needs?: string }>;
  };
  coverage: { evaluated: number; applicable: number; totalRules: number; notApplicable: number; pct: number; full: boolean };
  score: number | null;
  scoreWithheld: boolean;
  scoreNote?: string;
}

export interface IgScanResult {
  ok: boolean;
  error?: string;
  message?: string;
  scanId?: string;
  accessToken?: string;
  url?: string;
  finalUrl?: string;
  host?: string;
  title?: string;
  score?: number;
  grade?: string;
  verdict?: string;
  vetoed?: boolean;
  failed?: number;
  passed?: number;
  notMeasured?: number;
  evaluated?: number;
  coveragePct?: number;
  byDimension?: Record<string, number | null>;
  issues?: Array<{ ruleId: string; name: string; severity: string; layer?: string; pilot?: boolean }>;
  admissionChecks?: IgAdmissionCheck[];
  /** 2027-01-02 起的诊断口径：硬门槛结论 + P0–P3 发现项 + 覆盖率；覆盖率不足 100% 时 score 为空 */
  diagnosis?: IgDiagnosis;
  diagVerdict?: string;
  durationMs?: number;
  reportUrl?: string;
}

function baseUrl(): string {
  return DEFAULT_BASE;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 扫描单个 URL（失败自动重试一次；网络错误 / 超时 / 上游限流都归为 ok:false）。 */
export async function indexguardScan(url: string, pageType: "tool" | "website" = "tool"): Promise<IgScanResult> {
  const base = baseUrl();
  let lastErr = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`${base}/v1/web/scan`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": SCAN_UA },
        body: JSON.stringify({ url, pageType }),
        signal: AbortSignal.timeout(28000),
      });
      const text = await res.text();
      let data: any = null;
      try {
        data = JSON.parse(text);
      } catch {
        lastErr = `non_json_${res.status}`;
        continue;
      }
      if (!data || data.ok !== true) {
        lastErr = String(data?.error || `http_${res.status}`);
        // 上游明确拒绝（限流/参数错误）就不重试了
        if (data && data.error) break;
        continue;
      }
      const report = data.report || {};
      const summary = data.summary || {};
      const out: IgScanResult = {
        ok: true,
        scanId: data.scanId || summary.id,
        accessToken: data.accessToken,
        url: summary.url || url,
        finalUrl: summary.finalUrl || url,
        host: summary.host || "",
        title: data.diagnostics?.title || "",
        score: typeof report.score === "number" ? report.score : typeof summary.score === "number" ? summary.score : undefined,
        grade: report.grade || summary.grade || "",
        verdict: report.admission?.verdict || summary.verdict || "",
        vetoed: !!report.vetoed,
        failed: report.counts?.failed ?? summary.issues ?? 0,
        passed: report.counts?.passed ?? summary.passed ?? 0,
        notMeasured: report.counts?.notMeasured ?? summary.notMeasured ?? 0,
        evaluated: report.counts?.evaluated,
        coveragePct: report.coveragePct ?? summary.coveragePct,
        byDimension: report.byDimension || {},
        issues: (report.issues || []).map((i: any) => ({
          ruleId: i.ruleId,
          name: i.name,
          severity: i.severity,
          layer: i.layer,
          pilot: !!i.pilot,
        })),
        admissionChecks: (report.admission?.checks || []).map((c: any) => ({
          id: c.id,
          name: c.name,
          status: c.status,
          note: c.note,
        })),
        diagnosis: report.diagnosis
          ? {
              verdict: report.diagnosis.verdict,
              blocked: report.diagnosis.blocked,
              reasons: report.diagnosis.reasons || [],
              blockers: report.diagnosis.blockers || [],
              risks: report.diagnosis.risks || [],
              advisories: report.diagnosis.advisories || [],
              counts: report.diagnosis.counts || { blockers: 0, risks: 0, advisories: 0 },
              unmeasured: report.diagnosis.unmeasured || { count: 0, needsBrowser: 0, items: [] },
              coverage: report.diagnosis.coverage || { evaluated: 0, applicable: 0, totalRules: 0, notApplicable: 0, pct: 0, full: false },
              score: typeof report.diagnosis.score === "number" ? report.diagnosis.score : null,
              scoreWithheld: !!report.diagnosis.scoreWithheld,
              scoreNote: report.diagnosis.scoreNote,
            }
          : undefined,
        diagVerdict: report.diagnosis?.verdict || undefined,
        durationMs: summary.durationMs,
      };
      // 建公开分享页（失败不影响审核结论）
      if (out.scanId && out.accessToken) {
        try {
          const sres = await fetch(
            `${base}/v1/web/scans/${encodeURIComponent(out.scanId)}/share?key=${encodeURIComponent(out.accessToken)}`,
            { method: "POST", headers: { "User-Agent": SCAN_UA }, signal: AbortSignal.timeout(10000) },
          );
          const sdata: any = await sres.json().catch(() => null);
          if (sdata?.ok && sdata.sharePath) out.reportUrl = `${base}${sdata.sharePath}`;
        } catch {
          /* share is best-effort */
        }
      }
      return out;
    } catch (err) {
      lastErr = String((err as Error)?.name === "TimeoutError" ? "timeout" : (err as Error)?.message || err).slice(0, 120);
      if (attempt === 0) await sleep(1200);
    }
  }
  return { ok: false, error: lastErr || "scan_failed" };
}
