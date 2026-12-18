"use client";

// Data: Awesome Free AI APIs by @RitOnchain — CC BY 4.0 (data) / MIT (code)
//
// Interactive Free AI API Finder. Pure client-side filtering over a build-time
// imported snapshot — zero runtime requests to the upstream repository.

import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { toast } from "sonner";
import {
  AlertTriangle,
  ChevronDown,
  Copy,
  ExternalLink,
  Filter,
  Info,
  Search,
  X,
} from "lucide-react";

import providersJson from "@/public/data/free-ai-apis/providers.json";
import modelsJson from "@/public/data/free-ai-apis/models.json";
import metaJson from "@/public/data/free-ai-apis/meta.json";
import intelJson from "@/public/data/free-ai-apis/intel.json";
import {
  DEFAULT_FINDER_STATE,
  FLAG_META,
  INTEL_TYPE_LABELS,
  STALE_AFTER_DAYS,
  TIER_LABELS,
  buildAnthropicEnv,
  buildOpenAiCurl,
  buildOpenAiPython,
  filterModels,
  filterProviders,
  formatContext,
  formatIntelDate,
  groupModelsByFamily,
  intelForProvider,
  parseFinderState,
  staleDays,
  toQueryString,
  type ApiMeta,
  type FamilyGroup,
  type FinderState,
  type IntelFile,
  type Model,
  type ModelType,
  type Provider,
  type Tier,
} from "@/lib/free-ai-apis";

const providers = providersJson as Provider[];
const models = modelsJson as Model[];
const meta = metaJson as ApiMeta;
const intel = intelJson as IntelFile;

const TIER_ORDER: Tier[] = ["permanent", "renewable", "trial"];
const MODEL_TYPES: ModelType[] = ["chat", "embedding", "speech", "image", "video", "ocr", "moderation", "rerank"];
const MODEL_TYPE_LABELS: Record<ModelType, string> = {
  chat: "Chat",
  embedding: "Embeddings",
  speech: "Speech",
  image: "Image",
  video: "Video",
  ocr: "OCR",
  moderation: "Moderation",
  rerank: "Rerank",
};
const CONTEXT_OPTIONS: FinderState["minContext"][] = [0, 32000, 128000, 256000, 1000000];
const CONTEXT_LABELS: Record<number, string> = {
  0: "Any context",
  32000: "≥ 32K",
  128000: "≥ 128K",
  256000: "≥ 256K",
  1000000: "≥ 1M",
};
const FLAG_HELP: Record<string, string> = {
  "limited-time": "The free offer is advertised as temporary.",
  "logs-prompts": "The provider may log prompts; do not send sensitive data.",
  "amount-unpublished": "No specific free amount has been published.",
  "models-unconfirmed": "The listed models were not independently confirmed.",
  "base-url-unconfirmed": "The published base URL could not be confirmed.",
  "terms-unpublished": "Full terms were not published at verification time.",
  "not-chat": "This provider is not intended for chat completions.",
};

// ---------------------------------------------------------------------------
// Tiny presentational helpers
// ---------------------------------------------------------------------------

function hasValue(value: string | null | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function baseUrlOf(p: Provider): string {
  return hasValue(p.base_url) ? p.base_url.trim().replace(/\/+$/, "") : "";
}

function badgeForFlag(flag: string): ReactNode {
  const info = FLAG_META[flag] ?? { label: flag.replace(/-/g, " "), tone: "info" as const };
  // 语义 token（见 styles/globals.css 的 --warning-* / --info-*）：不再硬编码调色板色阶
  //（旧写法把浅色与暗色各写一份 Tailwind 固定色阶），浅深色由 token 自己反转。
  const className = info.tone === "warn"
    ? "border-warning-border bg-warning-surface text-warning"
    : "border-info-border bg-info-surface text-info";
  return (
    <Badge key={flag} variant="outline" className={className} title={FLAG_HELP[flag] ?? info.label}>
      {info.label}
    </Badge>
  );
}

function ToggleChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Button
      type="button"
      size="sm"
      variant={active ? "default" : "outline"}
      aria-pressed={active}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

/**
 * 布尔筛选项。用 Switch（role="switch"）而不是 aria-pressed 按钮：
 * 这四个是「开/关某一约束」，读屏应播报「开关，已开启」，而不是「按钮，已按下」。
 * tier / protocol 保持 ToggleChip —— 它们的语义本来就是 toggle button。
 */
function SwitchFilter({ checked, onChange, children }: {
  checked: boolean;
  onChange: (value: boolean) => void;
  children: string;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-2 rounded-lg border bg-muted/30 px-3 py-1.5">
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
      <label htmlFor={id} className="cursor-pointer select-none text-sm">{children}</label>
    </div>
  );
}

function detailRow(label: string, value: string | null | undefined): ReactNode {
  if (!hasValue(value)) return null;
  return (
    <div className="rounded-lg bg-muted/30 p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-sm">{value}</dd>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Snapshot bar + freshness warning
// ---------------------------------------------------------------------------

function SnapshotBar() {
  const age = staleDays(meta.lastVerified);
  const stale = age > STALE_AFTER_DAYS;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-muted/30 px-4 py-3 text-sm">
        <Info className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="font-medium">
          Data snapshot: <time dateTime={meta.lastVerified}>{meta.lastVerified}</time> · {meta.counts.providers} providers ·{" "}
          {meta.counts.models} models
        </span>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="ml-auto rounded-full p-1 text-muted-foreground transition hover:text-foreground"
              aria-label="When this snapshot was last checked"
            >
              <Info className="h-4 w-4" aria-hidden="true" />
            </button>
          </TooltipTrigger>
          <TooltipContent>
            Last checked {meta.fetchedAt} from the source repository. Verification date is shown above.
          </TooltipContent>
        </Tooltip>
      </div>

      {stale ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-warning-border bg-warning-surface p-3 text-sm text-warning"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Data snapshot is older than 90 days — verify at the provider</span>
        </div>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Filter bar
// ---------------------------------------------------------------------------

function FilterBar({ state, update, onClear }: {
  state: FinderState;
  update: (patch: Partial<FinderState>) => void;
  onClear: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <Collapsible open={expanded} onOpenChange={setExpanded}>
      <section className="rounded-xl border bg-card p-4 sm:p-5" aria-label="Finder filters">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Filter className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            Filters
          </h2>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onClear} className="text-muted-foreground">
              <X className="mr-1 h-3.5 w-3.5" aria-hidden="true" /> Clear all filters
            </Button>
            <CollapsibleTrigger asChild>
              <Button type="button" variant="outline" size="sm" className="md:hidden" aria-label="Toggle filters">
                Options
                <ChevronDown className={`ml-1 h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
              </Button>
            </CollapsibleTrigger>
          </div>
        </div>

        <CollapsibleContent forceMount className="data-[state=closed]:hidden md:!block">
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Free type">
              <span className="w-24 shrink-0 text-xs text-muted-foreground">Free type</span>
              <ToggleChip active={state.tier === "all"} onClick={() => update({ tier: "all" })}>All</ToggleChip>
              {TIER_ORDER.map((tier) => (
                <ToggleChip key={tier} active={state.tier === tier} onClick={() => update({ tier })}>
                  {TIER_LABELS[tier]}
                </ToggleChip>
              ))}
            </div>

            <Separator />

            <div className="flex flex-wrap items-center gap-2">
              <span className="w-24 shrink-0 text-xs text-muted-foreground">Signup</span>
              <SwitchFilter checked={state.noCard} onChange={(value) => update({ noCard: value })}>No card</SwitchFilter>
              <SwitchFilter checked={state.noPhone} onChange={(value) => update({ noPhone: value })}>No phone</SwitchFilter>
              <SwitchFilter checked={state.noAccount} onChange={(value) => update({ noAccount: value })}>No account</SwitchFilter>
            </div>

            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Protocol">
              <span className="w-24 shrink-0 text-xs text-muted-foreground">Protocol</span>
              <ToggleChip active={state.protocol === "openai"} onClick={() => update({ protocol: state.protocol === "openai" ? "all" : "openai" })}>
                OpenAI-compatible
              </ToggleChip>
              <ToggleChip active={state.protocol === "anthropic"} onClick={() => update({ protocol: state.protocol === "anthropic" ? "all" : "anthropic" })}>
                Anthropic API
              </ToggleChip>
            </div>

            <Separator />

            <div className="flex flex-wrap items-center gap-3">
              <span className="w-24 shrink-0 text-xs text-muted-foreground">Model</span>
              <Select value={state.modelType} onValueChange={(value) => update({ modelType: value as FinderState["modelType"] })}>
                <SelectTrigger className="h-9 w-[160px] text-sm" aria-label="Model type">
                  <SelectValue placeholder="Model type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All model types</SelectItem>
                  {MODEL_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>{MODEL_TYPE_LABELS[type]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <SwitchFilter checked={state.visionOnly} onChange={(value) => update({ visionOnly: value })}>
                Vision only
              </SwitchFilter>

              <Select
                value={String(state.minContext)}
                onValueChange={(value) => update({ minContext: Number(value) as FinderState["minContext"] })}
              >
                <SelectTrigger className="h-9 w-[150px] text-sm" aria-label="Minimum context window">
                  <SelectValue placeholder="Context" />
                </SelectTrigger>
                <SelectContent>
                  {CONTEXT_OPTIONS.map((value) => (
                    <SelectItem key={value} value={String(value)}>{CONTEXT_LABELS[value]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Separator />

            <div className="flex flex-wrap items-start gap-2">
              <span className="w-24 shrink-0 pt-2 text-xs text-muted-foreground">Search</span>
              <div className="min-w-[220px] flex-1">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input
                    aria-label={state.tab === "providers" ? "Search providers" : "Search models and families"}
                    value={state.q}
                    onChange={(event) => update({ q: event.target.value })}
                    placeholder={state.tab === "providers"
                      ? "Provider name, id or website…"
                      : "Model, family or id…"}
                    className="pl-9"
                  />
                </div>
                {/* 为什么给提示而不是把 provider 搜索扩到模型名：filterProviders 是
                    provider 维度的过滤，扩到模型名会让 Providers / Models 两个结果数
                    互相污染。提示成本最低且语义正确。 */}
                {state.tab === "providers" ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Providers search covers provider name, id and website. Model names are searchable on the Models tab.
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </CollapsibleContent>
      </section>
    </Collapsible>
  );
}

// ---------------------------------------------------------------------------
// Provider card
// ---------------------------------------------------------------------------

function ProviderCard({ provider, onOpen, onCopy }: {
  provider: Provider;
  onOpen: (id: string) => void;
  onCopy: (text: string) => void;
}) {
  const base = baseUrlOf(provider);

  return (
    <article className="flex h-full flex-col rounded-xl border bg-card p-4 transition hover:shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="break-words font-semibold text-foreground">{provider.name}</h3>
          <p className="truncate text-xs text-muted-foreground">{provider.id}</p>
        </div>
        <div className="flex flex-wrap justify-end gap-1">
          <Badge variant={provider.tier === "permanent" ? "default" : "secondary"}>
            {TIER_LABELS[provider.tier]}
          </Badge>
          {provider.new ? <Badge variant="secondary">New</Badge> : null}
          {provider.anthropic ? <Badge variant="outline">Anthropic</Badge> : null}
        </div>
      </div>

      <dl className="mt-3 space-y-1.5 text-sm">
        {detailRow("Free offer", provider.free_offer)}
        {detailRow("Rate limit", provider.rate_limit)}
        {detailRow("Quota", provider.quota)}
        {detailRow("Signup", provider.signup)}
      </dl>

      {provider.flags.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1" aria-label="Risk flags">
          {provider.flags.map((flag) => badgeForFlag(flag))}
        </div>
      ) : null}

      <p className="mt-3 text-xs text-muted-foreground">
        Verified <time dateTime={provider.verified}>{provider.verified}</time>
      </p>

      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        {hasValue(provider.key_url) ? (
          <a href={provider.key_url} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "sm" })}>
            Get key <ExternalLink className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
          </a>
        ) : null}
        {base ? (
          <Button size="sm" variant="outline" onClick={() => onCopy(base)}>
            <Copy className="mr-1 h-3.5 w-3.5" aria-hidden="true" /> Copy base URL
          </Button>
        ) : (
          <Badge variant="outline" className="text-muted-foreground">No base URL published</Badge>
        )}
        <Button size="sm" variant="ghost" onClick={() => onOpen(provider.id)}>Details</Button>
      </div>
    </article>
  );
}

// ---------------------------------------------------------------------------
// Models tab — family aggregate rows
// ---------------------------------------------------------------------------

function FamilyRow({ group, onOpen }: { group: FamilyGroup; onOpen: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const displayName = group.models[0]?.name ?? group.family;

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-xl border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-3 p-4">
        <div className="min-w-0">
          <h3 className="break-words font-semibold text-foreground">{displayName}</h3>
          <p className="break-all text-xs text-muted-foreground">{group.family}</p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <Badge variant="secondary">{group.providerCount} #free providers</Badge>
          <Badge variant="outline">
            {formatContext(group.maxContext)} ctx
          </Badge>
          {group.vision ? <Badge variant="outline">Vision</Badge> : null}
          {group.types.map((type) => (
            <Badge key={type} variant="outline" className="text-muted-foreground">{MODEL_TYPE_LABELS[type]}</Badge>
          ))}
          <CollapsibleTrigger asChild>
            <Button size="sm" variant="ghost" aria-label={`Show models in ${group.family}`}>
              <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
            </Button>
          </CollapsibleTrigger>
        </div>
      </div>

      <CollapsibleContent>
        <div className="border-t px-4 py-3">
          <ul className="space-y-2 text-sm">
            {group.models.map((model) => {
              const local = model.provider.startsWith("local-");
              const host = providers.find((p) => p.id === model.provider);
              return (
                <li key={`${model.provider}\u0000${model.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/30 px-3 py-2">
                  <span className="min-w-0">
                    <span className="font-medium">{model.name}</span>
                    <code className="ml-2 break-all text-xs text-muted-foreground">{model.id || "<model-id>"}</code>
                  </span>
                  <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {local ? (
                      <Badge variant="outline">Local runtime</Badge>
                    ) : host ? (
                      <button
                        type="button"
                        onClick={() => onOpen(host.id)}
                        className="underline-offset-4 transition hover:text-primary hover:underline"
                      >
                        {host.name}
                      </button>
                    ) : (
                      <span>{model.provider}</span>
                    )}
                    <span>{formatContext(model.context)}</span>
                    {model.vision ? <Badge variant="outline">Vision</Badge> : null}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

// ---------------------------------------------------------------------------
// Snippet tabs inside the detail drawer — placeholders only, never a real key
// ---------------------------------------------------------------------------

function SnippetPanel({ provider, modelId, onCopy }: {
  provider: Provider;
  modelId: string;
  onCopy: (text: string) => void;
}) {
  const base = baseUrlOf(provider);
  const snippets: Array<{ key: string; label: string; text: string }> = [];
  if (base) {
    snippets.push({ key: "curl", label: "cURL", text: buildOpenAiCurl(provider, modelId) });
    snippets.push({ key: "python", label: "Python", text: buildOpenAiPython(provider, modelId) });
  }
  const anthropicEnv = buildAnthropicEnv(provider);
  if (provider.anthropic && anthropicEnv) {
    snippets.push({ key: "anthropic", label: "Claude Code", text: anthropicEnv });
  }
  const [active, setActive] = useState(snippets[0]?.key ?? "none");
  const current = snippets.find((s) => s.key === active) ?? snippets[0];

  if (!current) {
    return (
      <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
        No base URL published — copyable snippets are unavailable for this provider.
      </p>
    );
  }

  return (
    <Tabs value={current.key} onValueChange={setActive}>
      <TabsList>
        {snippets.map((snippet) => (
          <TabsTrigger key={snippet.key} value={snippet.key}>{snippet.label}</TabsTrigger>
        ))}
      </TabsList>
      {snippets.map((snippet) => (
        <TabsContent key={snippet.key} value={snippet.key} className="space-y-2">
          {snippet.key === "anthropic" && !hasValue(provider.anthropic_url) && base ? (
            <p className="text-xs text-muted-foreground">
              anthropic_url is not published; the snippet falls back to base_url. Confirm compatibility with the provider.
            </p>
          ) : null}
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">Template only — replace the placeholder with your own key.</p>
            <Button size="sm" variant="outline" onClick={() => onCopy(snippet.text)}>
              <Copy className="mr-1 h-3.5 w-3.5" aria-hidden="true" /> Copy
            </Button>
          </div>
          <pre className="max-h-64 overflow-auto rounded-lg bg-muted/30 p-3 text-xs leading-6">
            <code>{snippet.text}</code>
          </pre>
        </TabsContent>
      ))}
    </Tabs>
  );
}

// ---------------------------------------------------------------------------
// Detail drawer (Sheet supplies dialog semantics, Esc and overlay close)
// ---------------------------------------------------------------------------

function ProviderDrawer({ provider, onClose, onCopy }: {
  provider: Provider | null;
  onClose: () => void;
  onCopy: (text: string) => void;
}) {
  const modelId = provider
    ? models.find((m) => m.provider === provider.id && m.type === "chat" && hasValue(m.id))?.id ?? "<model-id>"
    : "<model-id>";
  // Same intel.json as the SSR "Recent changes" fold-out — newest 3 items for this provider.
  const recentUpdates = provider ? intelForProvider(intel.items ?? [], provider.id, 3) : [];

  return (
    <Sheet open={provider !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        {provider ? (
          <div className="space-y-5">
            <SheetHeader className="text-left">
              <SheetTitle>{provider.name}</SheetTitle>
              <SheetDescription>
                Snapshot details from the Awesome Free AI APIs directory · verified {provider.verified}
              </SheetDescription>
            </SheetHeader>

            <div className="flex flex-wrap gap-1.5">
              <Badge>{TIER_LABELS[provider.tier]}</Badge>
              {provider.new ? <Badge variant="secondary">New</Badge> : null}
              {provider.anthropic ? <Badge variant="outline">Anthropic</Badge> : null}
              {provider.openai_compatible ? <Badge variant="outline">OpenAI-compatible</Badge> : null}
            </div>

            <div className="flex flex-wrap gap-2">
              {hasValue(provider.website) ? (
                <a href={provider.website} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "sm", variant: "outline" })}>
                  Website <ExternalLink className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : null}
              {hasValue(provider.key_url) ? (
                <a href={provider.key_url} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "sm" })}>
                  Get key <ExternalLink className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : null}
            </div>

            <Separator />

            <div>
              <h3 className="mb-2 text-sm font-semibold">Published terms</h3>
              <dl className="grid gap-2 sm:grid-cols-2">
                {detailRow("Free offer", provider.free_offer)}
                {detailRow("Rate limit", provider.rate_limit)}
                {detailRow("Quota", provider.quota)}
                {detailRow("Signup", provider.signup)}
                {detailRow("Base URL", provider.base_url)}
                {detailRow("Native URL", provider.native_url)}
                {detailRow("Anthropic URL", provider.anthropic_url)}
                {detailRow("Extra setup", provider.extra_setup)}
              </dl>
              {!baseUrlOf(provider) ? (
                <p className="mt-2 text-xs text-muted-foreground">No base URL published</p>
              ) : null}
            </div>

            {hasValue(provider.notes) ? (
              <div>
                <h3 className="mb-1 text-sm font-semibold">Notes</h3>
                <p className="whitespace-pre-line text-sm text-muted-foreground">{provider.notes}</p>
              </div>
            ) : null}

            {hasValue(provider.verification) ? (
              <div>
                <h3 className="mb-1 text-sm font-semibold">Verification notes</h3>
                <p className="whitespace-pre-line text-sm text-muted-foreground">{provider.verification}</p>
              </div>
            ) : null}

            {provider.flags.length > 0 ? (
              <div>
                <h3 className="mb-2 text-sm font-semibold">Risk flags</h3>
                <div className="flex flex-wrap gap-1.5">
                  {provider.flags.map((flag) => badgeForFlag(flag))}
                </div>
                <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                  {provider.flags.map((flag) => (
                    <li key={flag}>
                      <span className="font-medium">{FLAG_META[flag]?.label ?? flag.replace(/-/g, " ")}:</span>{" "}
                      {FLAG_HELP[flag] ?? "See the source dataset for details."}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {recentUpdates.length > 0 ? (
              <>
                <Separator />
                <div>
                  <h3 className="mb-2 text-sm font-semibold">Recent updates</h3>
                  <ul className="space-y-2">
                    {recentUpdates.map((item) => (
                      <li key={item.id} className="rounded-lg bg-muted/30 p-3 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline">{INTEL_TYPE_LABELS[item.type] ?? item.type}</Badge>
                          <time dateTime={item.publishedAt} className="text-xs text-muted-foreground">
                            {formatIntelDate(item.publishedAt)}
                          </time>
                        </div>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 block break-words text-foreground underline-offset-4 transition hover:text-primary hover:underline"
                        >
                          {item.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            ) : null}

            <Separator />

            <div>
              <h3 className="mb-2 text-sm font-semibold">Copy a starter snippet</h3>
              <SnippetPanel key={provider.id} provider={provider} modelId={modelId} onCopy={onCopy} />
            </div>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Compliance footer
// ---------------------------------------------------------------------------

function ComplianceFooter() {
  return (
    <footer className="space-y-2 rounded-xl border bg-muted/30 p-4 text-xs text-muted-foreground">
      <p>
        Data © RitOnchain — Awesome Free AI APIs · CC BY 4.0 ·{" "}
        <a
          href={meta.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="underline-offset-4 transition hover:text-foreground hover:underline"
        >
          Source ↗
        </a>
      </p>
      <p>Awesome Free AI APIs by @RitOnchain - https://github.com/RitOnchain/awesome-free-ai-apis</p>
      <p>
        Free tiers change without notice; verify terms at the provider. This is a directory, not a service provider.
        Not affiliated with or endorsed by any provider.
      </p>
    </footer>
  );
}

/**
 * 首帧骨架。SSR 输出它（而不是 89 张卡），hydration 后换成真实筛选区。
 *
 * 为什么需要：过滤器状态来自 `?proto=anthropic` 这类 URL 参数，只有挂载后才能
 * 读到。此前直接 SSR 全部 89 张卡，深链进入时会先闪一屏全量再塌成 10 张
 * （旧 ToolLoader 用一句空洞的 "Loading..." 掩盖了这个跳动）。
 * `role="status"` + sr-only 文案让读屏也知道「正在加载」。
 */
function FinderSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <span className="sr-only">Loading the finder…</span>
      <Skeleton className="h-24 w-full rounded-xl" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-10 w-56 rounded-lg" />
        <Skeleton className="h-4 w-40" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-56 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

/**
 * Free AI API Finder — interactive, client-only filtering over a static snapshot.
 * `children` is a server-rendered slot (the "Recent changes" fold-out) placed
 * between the snapshot bar and the filter bar; passing it as children keeps the
 * intel component a server component (no intel JSON in this client bundle twice).
 */
export default function FreeAiApiFinderTool({ children }: { children?: ReactNode }) {
  const [state, setState] = useState<FinderState>(DEFAULT_FINDER_STATE);
  const [hydrated, setHydrated] = useState(false);
  const lastCopyRef = useRef<{ text: string; at: number } | null>(null);

  // Restore shareable state on mount and follow back/forward navigation.
  useEffect(() => {
    setState(parseFinderState(typeof window !== "undefined" ? window.location.search : ""));
    setHydrated(true);
    const onPopState = () => setState(parseFinderState(window.location.search));
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Reflect state into the URL without adding history entries.
  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    const url = `${window.location.pathname}${toQueryString(state)}`;
    if (url !== `${window.location.pathname}${window.location.search}`) {
      window.history.replaceState(null, "", url);
    }
  }, [state, hydrated]);

  const update = useCallback((patch: Partial<FinderState>) => {
    setState((previous) => ({ ...previous, ...patch }));
  }, []);

  const clearAll = useCallback(() => setState(DEFAULT_FINDER_STATE), []);

  const copy = useCallback(async (text: string) => {
    const now = Date.now();
    if (lastCopyRef.current?.text === text && now - lastCopyRef.current.at < 1500) return;
    lastCopyRef.current = { text, at: now };
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied");
    } catch {
      toast.error("Copy failed");
    }
  }, []);

  const visibleProviders = useMemo(() => filterProviders(providers, state, models), [state]);
  const visibleModels = useMemo(() => filterModels(models, state, providers), [state]);
  const families = useMemo(() => groupModelsByFamily(visibleModels, providers), [visibleModels]);
  const activeProvider = state.providerId
    ? providers.find((p) => p.id === state.providerId) ?? null
    : null;

  return (
    <TooltipProvider delayDuration={250}>
      <div className="space-y-6">
        {/* 纯静态 meta ⇒ SSR 直接输出，首帧就有「数据快照」说明 */}
        <SnapshotBar />

        {/* server slot：Recent changes 折叠条（无更新时组件自身返回 null） */}
        {children}

        {/* 交互区依赖 URL 查询参数（只有挂载后能读到）⇒ 首帧只上骨架 */}
        {hydrated ? (
          <>
            <FilterBar state={state} update={update} onClear={clearAll} />

            <Tabs
              value={state.tab}
              onValueChange={(value) => update({ tab: value as FinderState["tab"] })}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <TabsList>
                  <TabsTrigger value="providers">Providers · {providers.length}</TabsTrigger>
                  <TabsTrigger value="models">Models · {models.length}</TabsTrigger>
                </TabsList>
                <p className="text-sm text-muted-foreground" aria-live="polite">
                  Showing{" "}
                  {state.tab === "providers" ? visibleProviders.length : visibleModels.length} of{" "}
                  {state.tab === "providers" ? providers.length : models.length}{" "}
                  {state.tab === "providers" ? "providers" : "models"}
                </p>
              </div>

              <TabsContent value="providers" className="mt-4">
                {visibleProviders.length > 0 ? (
                  <div className="grid gap-4 md:grid-cols-2">
                    {visibleProviders.map((provider) => (
                      <ProviderCard
                        key={provider.id}
                        provider={provider}
                        onOpen={(id) => update({ providerId: id })}
                        onCopy={(text) => void copy(text)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed p-10 text-center">
                    <p className="text-sm font-medium">No providers match these filters</p>
                    <p className="mt-1 text-xs text-muted-foreground">Try relaxing a constraint or clearing all filters.</p>
                    <Button size="sm" variant="outline" className="mt-4" onClick={clearAll}>Clear all filters</Button>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="models" className="mt-4">
                {families.length > 0 ? (
                  <div className="space-y-3">
                    {families.map((group) => (
                      <FamilyRow
                        key={group.family}
                        group={group}
                        onOpen={(id) => update({ providerId: id })}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed p-10 text-center">
                    <p className="text-sm font-medium">No models match these filters</p>
                    <p className="mt-1 text-xs text-muted-foreground">Local runtimes are grouped separately and never count as free providers.</p>
                    <Button size="sm" variant="outline" className="mt-4" onClick={clearAll}>Clear all filters</Button>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </>
        ) : (
          <FinderSkeleton />
        )}

        {/* 纯静态 ⇒ SSR 也输出，合规文本（CC BY 4.0 / 免责）必进 HTML */}
        <ComplianceFooter />
      </div>

      <ProviderDrawer provider={activeProvider} onClose={() => update({ providerId: null })} onCopy={(text) => void copy(text)} />
    </TooltipProvider>
  );
}
