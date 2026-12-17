// Data: Awesome Free AI APIs by @RitOnchain — CC BY 4.0 (data) / MIT (code)
//
// Types and pure helpers for the Free AI API Finder directory.
// Upstream fields intentionally keep their snake_case names — do not camelCase them.
// This module has no window/document dependency and is safe to import from RSC and CSR.

/** Upstream free-tier classification. */
export type Tier = "permanent" | "renewable" | "trial";

/**
 * A provider row from data/providers.json (22 upstream fields, names unchanged).
 * Empty upstream strings are treated as "no value" by the rendering layer.
 */
export interface Provider {
  id: string;
  name: string;
  tier: Tier;
  website: string;
  key_url: string;
  base_url: string | null;
  native_url: string | null;
  anthropic_url: string | null;
  free_offer: string | null;
  rate_limit: string;
  quota: string;
  signup: string;
  card: boolean;
  phone: boolean;
  openai_compatible: boolean;
  extra_setup: string | null;
  notes: string;
  verification: string;
  verified: string; // YYYY-MM-DD
  flags: string[];
  anthropic: boolean;
  new: boolean;
}

/** A model row from data/models.json (7 upstream fields, names unchanged). */
export interface Model {
  provider: string;
  name: string;
  id: string;
  family: string;
  type: "chat" | "embedding" | "transcription" | "moderation" | "image" | "speech" | "ocr" | "video" | "rerank";
  context: number | null;
  vision: boolean;
}

/** Derived snapshot metadata (the only derived JSON file). */
export interface ApiMeta {
  fetchedAt: string; // ISO 8601 UTC — last successful content-changing write
  lastVerified: string; // YYYY-MM-DD — max(providers[].verified)
  sourceUrl: string;
  sources: { providers: string; models: string; ended: string };
  license: { code: "MIT"; data: "CC BY 4.0"; attribution: string };
  counts: { providers: number; models: number; ended: number };
  graveyard: { count: number; latestEnded: string | null };
  _generated: string;
}

/** UI model-type options. `transcription` is folded into `speech`. */
export type ModelType = Exclude<Model["type"], "transcription"> | "speech";

/** All filter/UI state; mirrors the URL query contract documented in the architecture. */
export interface FinderState {
  tier: "all" | Tier;
  noCard: boolean;
  noPhone: boolean;
  noAccount: boolean;
  protocol: "all" | "openai" | "anthropic";
  modelType: "all" | ModelType;
  visionOnly: boolean;
  minContext: 0 | 32000 | 128000 | 256000 | 1000000;
  q: string;
  tab: "providers" | "models";
  providerId: string | null;
}

/** One aggregated model family row in the Models tab. */
export interface FamilyGroup {
  family: string;
  models: Model[];
  providerCount: number; // distinct providers.json ids only
  maxContext: number | null;
  vision: boolean;
  types: ModelType[];
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const TIER_LABELS: Record<Tier, string> = {
  permanent: "Permanent",
  renewable: "Renewable credits",
  trial: "One-time trial",
};

/** Seven upstream risk flags — all are always rendered, never hidden. */
export const FLAG_META: Record<string, { label: string; tone: "warn" | "info" }> = {
  "limited-time": { label: "Limited time", tone: "warn" },
  "logs-prompts": { label: "Logs prompts", tone: "warn" },
  "amount-unpublished": { label: "Amount unpublished", tone: "info" },
  "models-unconfirmed": { label: "Models unconfirmed", tone: "info" },
  "base-url-unconfirmed": { label: "Base URL unconfirmed", tone: "info" },
  "terms-unpublished": { label: "Terms unpublished", tone: "info" },
  "not-chat": { label: "Not chat", tone: "info" },
};

/** Snapshot freshness threshold, based on lastVerified (never on fetchedAt). */
export const STALE_AFTER_DAYS = 90;

/** The complete, canonical default state. Also used by "Clear all filters". */
export const DEFAULT_FINDER_STATE: FinderState = {
  tier: "all",
  noCard: false,
  noPhone: false,
  noAccount: false,
  protocol: "all",
  modelType: "all",
  visionOnly: false,
  minContext: 0,
  q: "",
  tab: "providers",
  providerId: null,
};

const VALID_TIERS: Tier[] = ["permanent", "renewable", "trial"];
const VALID_MODEL_TYPES: ModelType[] = ["chat", "embedding", "speech", "image", "video", "ocr", "moderation", "rerank"];
const VALID_CONTEXTS: FinderState["minContext"][] = [0, 32000, 128000, 256000, 1000000];
const DAY_MS = 86_400_000;

// ---------------------------------------------------------------------------
// Small pure utilities
// ---------------------------------------------------------------------------

/** True when signup says no account is needed (snapshot: 1 provider, BlockRun). */
export function deriveNoAccount(p: Provider): boolean {
  return /^None\b|no account/i.test(p.signup ?? "");
}

/** Local runtimes (local-*) are not hosted free providers and never count toward #free providers. */
export function isHosted(m: Model, providers: Provider[]): boolean {
  if (!m || typeof m.provider !== "string" || m.provider.startsWith("local-")) return false;
  return providers.some((p) => p.id === m.provider);
}

/** 2 位小数并去掉无意义尾零：1.00 → "1"，1.05 → "1.05"，0.10 → "0.1"。 */
const trimZeros = (n: number): string => n.toFixed(2).replace(/\.?0+$/, "");

/**
 * Context window 的紧凑显示（1000 → "1K"；128000 → "128K"；1000000 → "1M"；
 * 1050000 → "1.05M"；null / 非法 / ≤0 → "—"）。
 *
 * 为什么不用 `(n/1000).toLocaleString() + "K"`（v1 写法）：
 *   1,050,000 会渲染成 `1,050K` —— 四位数加逗号读起来像 1050 万，且超过 1M 之后
 *   继续用 K 表达会让读者做心算。改用 M 缩写且不四舍五入丢信息（1.05M 而非 1M）。
 * 空值行为与 v1 逐字一致（"—"），调用方拼后缀的方式不变。
 */
export function formatContext(context: number | null | undefined): string {
  if (context == null || !Number.isFinite(context) || context <= 0) return "—";
  if (context >= 1_000_000) return `${trimZeros(context / 1_000_000)}M`;
  if (context >= 1_000) return `${trimZeros(context / 1_000)}K`;
  return String(context);
}

function hasText(value: string | null | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function foldModelType(type: Model["type"]): ModelType {
  return type === "transcription" ? "speech" : (type as ModelType);
}

function includesQuery(haystack: Array<string | null | undefined>, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return haystack.some((value) => hasText(value) && value.toLowerCase().includes(needle));
}

// ---------------------------------------------------------------------------
// Filtering
// ---------------------------------------------------------------------------

/** Provider-dimension predicates. These apply in BOTH tabs. */
function matchesProviderConstraints(p: Provider, s: FinderState): boolean {
  if (s.tier !== "all" && p.tier !== s.tier) return false;
  if (s.noCard && p.card !== false) return false;
  if (s.noPhone && p.phone !== false) return false;
  if (s.noAccount && !deriveNoAccount(p)) return false;
  if (s.protocol === "openai" && p.openai_compatible !== true) return false;
  if (s.protocol === "anthropic" && p.anthropic !== true) return false;
  if (s.q && !includesQuery([p.name, p.id, p.website], s.q)) return false;
  return true;
}

/** True when at least one model-dimension filter is active. */
function hasModelConstraints(s: FinderState): boolean {
  return s.modelType !== "all" || s.visionOnly || s.minContext > 0;
}

/** Model-dimension predicates. `q` also matches the host provider display name. */
function matchesModelConstraints(
  m: Model,
  s: FinderState,
  providerNames: Map<string, string>,
): boolean {
  if (s.modelType !== "all") {
    const expected = s.modelType;
    if (expected === "speech") {
      if (m.type !== "speech" && m.type !== "transcription") return false;
    } else if (m.type !== expected) {
      return false;
    }
  }
  if (s.visionOnly && m.vision !== true) return false;
  if (s.minContext > 0 && !(m.context !== null && Number.isFinite(m.context) && m.context >= s.minContext)) {
    return false;
  }
  if (s.q && !includesQuery([m.name, m.id, m.family, providerNames.get(m.provider)], s.q)) return false;
  return true;
}

/**
 * Filter providers. Model-dimension filters mean "host has at least one matching model".
 * `local-*` providers never appear because they are absent from `providers.json`.
 */
export function filterProviders(list: Provider[], s: FinderState, models: Model[]): Provider[] {
  const base = list.filter((p) => matchesProviderConstraints(p, s));
  if (!hasModelConstraints(s)) return base;

  const providerNames = new Map(list.map((p) => [p.id, p.name]));
  const hosts = new Set<string>();
  for (const m of models) {
    if (matchesModelConstraints(m, s, providerNames)) hosts.add(m.provider);
  }
  return base.filter((p) => hosts.has(p.id));
}

/**
 * Filter models. Provider-dimension filters join through `models.provider`.
 * With no provider constraint the full 504 rows (including local runtimes) remain.
 */
export function filterModels(list: Model[], s: FinderState, providers: Provider[]): Model[] {
  const providerNames = new Map(providers.map((p) => [p.id, p.name]));
  const constrained = s.tier !== "all" || s.noCard || s.noPhone || s.noAccount || s.protocol !== "all";
  const allowedIds = constrained
    ? new Set(providers.filter((p) => matchesProviderConstraints(p, s)).map((p) => p.id))
    : null;

  return list.filter((m) => {
    if (allowedIds && !allowedIds.has(m.provider)) return false;
    return matchesModelConstraints(m, s, providerNames);
  });
}

/** Aggregate filtered models by `family`, sorted by #providers -> context -> name. */
export function groupModelsByFamily(models: Model[], providers: Provider[]): FamilyGroup[] {
  const known = new Set(providers.map((p) => p.id));
  const buckets = new Map<string, Model[]>();
  for (const m of models) {
    const key = hasText(m.family) ? m.family : m.name;
    const bucket = buckets.get(key);
    if (bucket) bucket.push(m);
    else buckets.set(key, [m]);
  }

  const groups: FamilyGroup[] = [];
  for (const [family, group] of buckets.entries()) {
    const hostIds = new Set(group.filter((m) => known.has(m.provider)).map((m) => m.provider));
    const contexts = group
      .map((m) => m.context)
      .filter((c): c is number => c !== null && Number.isFinite(c));
    const types = Array.from(new Set(group.map((m) => foldModelType(m.type))));
    groups.push({
      family,
      models: group,
      providerCount: hostIds.size,
      maxContext: contexts.length > 0 ? Math.max(...contexts) : null,
      vision: group.some((m) => m.vision === true),
      types,
    });
  }

  groups.sort((a, b) => {
    if (b.providerCount !== a.providerCount) return b.providerCount - a.providerCount;
    const ac = a.maxContext ?? -1;
    const bc = b.maxContext ?? -1;
    if (bc !== ac) return bc - ac;
    return a.family.localeCompare(b.family);
  });
  return groups;
}

// ---------------------------------------------------------------------------
// Copy-paste snippets — placeholders only, never a real key
// ---------------------------------------------------------------------------

function normalizedBase(p: Provider): string {
  return hasText(p.base_url) ? p.base_url.replace(/\/+$/, "") : "";
}

/** OpenAI-compatible cURL snippet. `$API_KEY` is a shell variable, not a secret. */
export function buildOpenAiCurl(p: Provider, modelId: string): string {
  const base = normalizedBase(p);
  if (!base) return "";
  const model = hasText(modelId) ? modelId : "<model-id>";
  return [
    `curl ${base}/chat/completions \\`,
    '  -H "Authorization: Bearer $API_KEY" \\',
    '  -H "Content-Type: application/json" \\',
    `  -d '{"model":"${model}","messages":[{"role":"user","content":"Hello"}]}'`,
  ].join("\n");
}

/** OpenAI SDK snippet for Python. `<YOUR_API_KEY>` is a placeholder. */
export function buildOpenAiPython(p: Provider, modelId: string): string {
  const base = normalizedBase(p);
  if (!base) return "";
  const model = hasText(modelId) ? modelId : "<model-id>";
  return [
    "from openai import OpenAI",
    `client = OpenAI(base_url="${base}", api_key="<YOUR_API_KEY>")`,
    `r = client.chat.completions.create(model="${model}", messages=[{"role": "user", "content": "Hello"}])`,
    "print(r.choices[0].message.content)",
  ].join("\n");
}

/** Claude Code env snippet. Falls back to base_url when anthropic_url is absent. */
export function buildAnthropicEnv(p: Provider): string {
  const base = hasText(p.anthropic_url) ? p.anthropic_url : normalizedBase(p);
  if (!base) return "";
  return [
    `export ANTHROPIC_BASE_URL="${base}"`,
    'export ANTHROPIC_AUTH_TOKEN="<YOUR_API_KEY>"',
  ].join("\n");
}

/** Days between the snapshot verification date and `now`. Never negative. */
export function staleDays(lastVerified: string, now: number = Date.now()): number {
  const parsed = Date.parse(`${lastVerified}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, Math.floor((now - parsed) / DAY_MS));
}

// ---------------------------------------------------------------------------
// URL query state (SSR-safe: accepts an explicit search string)
// ---------------------------------------------------------------------------

/** Parse a URL search string (with or without a leading `?`) into FinderState. */
export function parseFinderState(search: string): FinderState {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const tierParam = params.get("tier");
  const protoParam = params.get("proto");
  const mtypeParam = params.get("mtype");
  const ctxParam = Number(params.get("ctx"));
  const tabParam = params.get("tab");
  const pParam = params.get("p");

  return {
    tier: VALID_TIERS.includes(tierParam as Tier) ? (tierParam as Tier) : "all",
    noCard: params.get("nocard") === "1",
    noPhone: params.get("nophone") === "1",
    noAccount: params.get("noaccount") === "1",
    protocol: protoParam === "openai" || protoParam === "anthropic" ? protoParam : "all",
    modelType: VALID_MODEL_TYPES.includes(mtypeParam as ModelType) ? (mtypeParam as ModelType) : "all",
    visionOnly: params.get("vision") === "1",
    minContext: VALID_CONTEXTS.includes(ctxParam as FinderState["minContext"])
      ? (ctxParam as FinderState["minContext"])
      : 0,
    q: params.get("q") ?? "",
    tab: tabParam === "models" ? "models" : "providers",
    providerId: hasText(pParam) ? pParam : null,
  };
}

/** Serialize non-default state with a fixed key order; returns `""` when all defaults. */
export function toQueryString(s: FinderState): string {
  const params = new URLSearchParams();
  if (s.tier !== "all") params.set("tier", s.tier);
  if (s.noCard) params.set("nocard", "1");
  if (s.noPhone) params.set("nophone", "1");
  if (s.noAccount) params.set("noaccount", "1");
  if (s.protocol !== "all") params.set("proto", s.protocol);
  if (s.modelType !== "all") params.set("mtype", s.modelType);
  if (s.visionOnly) params.set("vision", "1");
  if (s.minContext > 0) params.set("ctx", String(s.minContext));
  if (hasText(s.q)) params.set("q", s.q);
  if (s.tab !== "providers") params.set("tab", s.tab);
  if (hasText(s.providerId)) params.set("p", s.providerId as string);
  const serialized = params.toString();
  return serialized ? `?${serialized}` : "";
}
