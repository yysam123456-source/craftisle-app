/**
 * Provider 出页双门槛（T1，纯函数 + 读盘编排）。
 *
 * 数据层：notes ≥40 词 ∧ 7 个字段中 ≥4 个有值 ∧ 无阻断 flag ∧ ≥1 个 model。
 * 编辑层：人工稿 published ∧ 独有正文 ≥600 词 ∧ reviewedAt 非空。
 * 两层都过才出路由、进 sitemap、由 hub 链接；否则 404 且不可被发现。
 */

import { PROVIDER_RULE, PROVIDER_DATA_FIELDS } from "./config";
import type { Model, Provider } from "@/lib/free-ai-apis";
import type { EditorialEntry } from "./loaders";
import { loadEditorial, loadEditorialManifest, loadModels, loadProviders } from "./loaders";
import { countEditorialWords, countNotesWords } from "./word-count";

export interface EligibilityResult {
  eligible: boolean;
  dataPass: boolean;
  editorialPass: boolean;
  reasons: string[];
}

/** 字段有值 = 非 null、非空白字符串（布尔 false 不参与此计数）。 */
function filled(value: unknown): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

/** 数据层失败原因（可枚举、可打印，便于运营知道该补哪个字段）。 */
export function rejectReasons(p: Provider, models: Model[]): string[] {
  const reasons: string[] = [];
  const notesWords = countNotesWords(p.notes);
  if (notesWords < PROVIDER_RULE.minNotesWords) {
    reasons.push(`notes ${notesWords} 词 < ${PROVIDER_RULE.minNotesWords}`);
  }
  const distinct = PROVIDER_DATA_FIELDS.filter((field) =>
    filled((p as unknown as Record<string, unknown>)[field])
  ).length;
  if (distinct < PROVIDER_RULE.minDistinctFields) {
    reasons.push(`独有字段 ${distinct} < ${PROVIDER_RULE.minDistinctFields}`);
  }
  const blocked = (p.flags ?? []).filter((flag) => PROVIDER_RULE.blockingFlags.includes(flag));
  if (blocked.length) reasons.push(`阻断 flag：${blocked.join(", ")}`);
  const modelCount = models.filter((m) => m.provider === p.id).length;
  if (modelCount < PROVIDER_RULE.minModels) {
    reasons.push(`models ${modelCount} < ${PROVIDER_RULE.minModels}`);
  }
  return reasons;
}

/** 数据层是否合格（与编辑层无关）。 */
export function passesDataGate(p: Provider, models: Model[]): boolean {
  return rejectReasons(p, models).length === 0;
}

/** 双门槛判定；editorial 为 null/draft 时只可能 dataPass=true、eligible=false。 */
export function isProviderEligible(
  p: Provider,
  models: Model[],
  editorial: EditorialEntry | null
): EligibilityResult {
  const dataReasons = rejectReasons(p, models);
  const editorialReasons: string[] = [];
  if (!editorial) {
    editorialReasons.push("无人工编辑层稿件");
  } else {
    if (editorial.status !== "published") editorialReasons.push(`status=${editorial.status}`);
    const words = countEditorialWords(editorial);
    if (words < PROVIDER_RULE.minEditorialWords) {
      editorialReasons.push(`编辑层 ${words} 词 < ${PROVIDER_RULE.minEditorialWords}`);
    }
    if (!filled(editorial.reviewedAt)) editorialReasons.push("reviewedAt 为空");
  }
  return {
    eligible: dataReasons.length === 0 && editorialReasons.length === 0,
    dataPass: dataReasons.length === 0,
    editorialPass: editorialReasons.length === 0,
    reasons: [...dataReasons, ...editorialReasons],
  };
}

/**
 * 数据层合格 id（实测应为 41/89）。用于统计与扩页候选池，
 * 不用于路由生成 —— 出页必须用下面的 eligibleIds()。
 */
export function dataEligibleIds(): string[] {
  const providers = loadProviders().data ?? [];
  const models = loadModels().data ?? [];
  return providers.filter((p) => passesDataGate(p, models)).map((p) => p.id).sort();
}

/**
 * 可出页 id = 双门槛全过。generateStaticParams 与 sitemap 都调用此函数，
 * 保证「路由集合 = 索引集合」，不合格 id 直访由页面里的 notFound() 兜底 404。
 */
export function eligibleIds(): string[] {
  const providers = loadProviders().data ?? [];
  const models = loadModels().data ?? [];
  const manifest = loadEditorialManifest().data ?? [];
  const ids: string[] = [];
  for (const p of providers) {
    if (!passesDataGate(p, models)) continue;
    const entry = manifest.find((e) => e.id === p.id);
    if (!entry || entry.status !== "published") continue;
    const editorial = loadEditorial(p.id).data;
    if (isProviderEligible(p, models, editorial).eligible) ids.push(p.id);
  }
  return ids.sort();
}
