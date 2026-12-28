import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/nav/Breadcrumbs";
import Link from "next/link";
import { ToolIcon } from "@/components/tools/ToolIcon";
import { notFound } from "next/navigation";
import { ArrowRight, Star } from "lucide-react";
import { CATEGORIES, CATEGORY_LIST, toolMeta, type ToolMeta } from "@/lib/tools";
import { getFeatured } from "@/lib/tool-featured";
import { STANDALONE_TOOL_PATHS } from "@/lib/tool-seo";
import { constructMetadata } from "@/lib/utils";
import { LANDING_PAGES } from "@/lib/seo/landing-pages";
import { buildBreadcrumbJsonLd } from "@/lib/breadcrumb-schema";
import { INPUT_TYPES, getInputTypes } from "@/lib/tool-input-types";
import { HeldFileBanner } from "@/components/tools/HeldFileBanner";

/**
 * 分类导语 —— 每个类目两段：这一类到底解决什么问题，以及在本类里怎么选。
 *
 * 为什么需要：类目页原先只有一行「Browse free X」+ 列表，formatter（5 个工具）、
 * other（0 个工具）这类条目少的类目正文字符掉到 700–1300，属于典型的薄页。
 * 文案按类目写实（说清工具边界与选择依据），不是套模板换名词。
 */
const CATEGORY_INTRO: Record<string, [string, string]> = {
  converter: [
    "Converters exist because formats are a negotiation between two systems that never agreed on anything: the phone writes HEIC, the upload form wants JPEG, the design tool exports SVG and the printer insists on PDF. Every tool here does that negotiation locally in the page, so the file never leaves the device.",
    "Pick by the direction of the conversion rather than by the tool name. Batch-capable converters make sense when a folder of files has to move at once; single-file converters are usually clearer about quality settings, because they can show you the result before you download.",
  ],
  dev: [
    "Developer tools here are the small decisions that cost twenty minutes each: is this JSON valid, what does this cron expression actually mean, why does this regex fail on the fourth line, what is that JWT hiding. Each one replaces a scratch file, a terminal detour or a Stack Overflow tab.",
    "Choose by input rather than by output. If you are pasting a payload, look for the validator that reports the failing line; if you are decoding something you do not control, prefer the tool that shows the structure without executing it.",
  ],
  device: [
    "Device and display tools answer questions about the screen you are looking at: how many pixels fit, what the aspect ratio really is, whether a resolution is 16:9 or something slightly off, what a viewport looks like at a given width.",
    "These are reference tools, so accuracy matters more than features. Prefer the ones that state the formula they use — a DPI figure without the assumed diagonal is a guess dressed as an answer.",
  ],
  encryption: [
    "Hashing and encryption tools split into two very different jobs: producing a digest you can compare (MD5, SHA, checksum) and transforming text you need back later (AES, Base64, JWT). Confusing the two is how people end up thinking Base64 is encryption.",
    "For anything reversible, check whether the key stays in the browser. A tool that hashes is safe to use with a real password; a tool that encrypts should be treated as if the key leaves the page unless it says otherwise.",
  ],
  formatter: [
    "Formatters take text that is technically valid but unreadable — minified JSON, a wall of CSV, a one-line SQL query — and give it back with the structure visible. Nothing is rewritten; only whitespace and line breaks change.",
    "The useful distinction is whether the tool preserves your data exactly. A formatter that also normalises keys or reorders rows is doing more than formatting, and that is worth knowing before you paste something you cannot regenerate.",
  ],
  generator: [
    "Generators produce the thing you would otherwise type by hand and get subtly wrong: UUIDs, passwords, placeholder text, sample datasets, colour palettes. The output is meant to be copied straight into whatever needs it.",
    "Look at the parameters before the output. A password generator without a length control, or a UUID generator that does not state which version it produces, is guessing on your behalf.",
  ],
  image: [
    "Image tools here handle the chores around a picture rather than editing it: converting the format, shrinking the file, stripping metadata, resizing to a target, removing a background. The editing itself belongs in a real editor.",
    "Size and quality trade against each other, so prefer tools that let you see the result before committing. Anything that compresses without showing the output is asking you to trust a number.",
  ],
  json: [
    "JSON tools deal with the format's two failure modes: it does not parse, or it parses but nobody can read it. Validators, formatters, minifiers and converters all exist to close that gap between a machine-valid document and a human-reviewable one.",
    "Choose by what broke. If the payload is rejected, you want a validator that names the offset; if it is merely unreadable, a formatter that keeps key order is enough.",
  ],
  network: [
    "Network tools answer the questions that come up when something does not connect: which subnet does this address belong to, is this port in use, what is this user agent actually saying, does this DNS record point where I think it does.",
    "These are lookups, not diagnostics. A subnet calculator tells you the range; it cannot tell you why the packet is dropped. Use them to rule out the arithmetic before you go looking at the wire.",
  ],
  text: [
    "Text tools are the transformations you do twenty times a week and never remember the exact rule for: change case, trim whitespace, deduplicate lines, count characters, replace a pattern. All of it runs locally, which matters when the text is a contract or a customer record.",
    "Sort and deduplicate are the ones worth checking twice — order and uniqueness are easy to get subtly wrong, and both change the meaning of a list rather than just its appearance.",
  ],
  time: [
    "Time tools handle the mismatch between how humans read a date and how systems store one: epoch seconds, ISO strings, timezone offsets, working-day arithmetic. Most bugs here come from assuming a timestamp is local when it is not.",
    "Always check which timezone a tool assumes before trusting the output. A converter that silently applies the browser's zone will be right half the year and wrong the other half.",
  ],
  utility: [
    "Utilities are the small instruments: counters, timers, dice, random pickers, unit conversions, quick calculations. Individually trivial, collectively the reason you do not need a spreadsheet for a two-second question.",
    "Statefulness is the thing to watch. A counter or a stopwatch that survives a refresh is worth more than one that resets, and a random picker that seeds predictably is not really random.",
  ],
  other: [
    "This category collects tools that do not fit the twelve main groups. It is intentionally empty until enough of them accumulate to justify their own section.",
    "If you arrived here looking for something specific, the main Tools index and its category filter will get you there faster than this page will.",
  ],
};

interface PageProps {
  params: Promise<{ key: string }>;
}

/** 12 个类目页全部静态预渲染。 */
export function generateStaticParams() {
  // 0 个工具的分类不产页：生成出来就是「有标题、无内容」的空壳，
  // 既进不了 sitemap 也过不了 AdSense 的内容质量线。
  const hasTools = (label: string) =>
    Object.values(toolMeta).some((m) => m.category === label);
  return CATEGORY_LIST.filter(({ label }) => hasTools(label)).map(({ key }) => ({ key }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { key } = await params;
  const label = CATEGORIES[key as keyof typeof CATEGORIES];
  if (!label) return {};
  // 2026-12-28：/l/<key>-tools 已 301 到本页（见 CATEGORY_MERGED_SLUGS），
  // 那批页面原有的 140–160 字 description 比这里的通用句式更具体，直接用。
  const merged = LANDING_PAGES[`${key}-tools`];
  const description = merged?.description
    ? merged.description.slice(0, 157)
    : `Browse free ${label.toLowerCase()} that run in your browser. No signup, no upload.`;
  return constructMetadata({
    title: `${label} — Free Online Tools`,
    description,
    path: `/categories/${key}`,
  });
}

export default async function CategoryPage({ params }: PageProps) {
  const { key } = await params;
  const label = CATEGORIES[key as keyof typeof CATEGORIES];
  if (!label) notFound();

  // 该类目下全部工具（tools.ts 中 category 可能是 CATEGORIES.x 常量或硬编码 label）
  //
  // 🔴 2026-12-17（v2 收口）：排除已升为顶层独立页的工具（free-ai-api-finder →
  //    /api-finder），否则 /categories/dev 的 Featured / Popular / All 三张榜和
  //    「N tools」文案仍把它当一个 Developer Tool 展示。与 app/tools/page.tsx
  //    共用同一事实源（lib/tool-seo.ts 的 STANDALONE_TOOL_PATHS），不另立名单。
  const standaloneToolIds = new Set(Object.keys(STANDALONE_TOOL_PATHS));
  const ids = Object.keys(toolMeta).filter((id) => {
    if (standaloneToolIds.has(id)) return false;
    const c = toolMeta[id].category;
    return c === label || c === key;
  });
  // 同义落地页的正文（2026-12-28 并入）。这些页已 301 到本页，正文不并进来就白写了。
  const landing = LANDING_PAGES[`${key}-tools`];
  const isValid = (slug: string) => ids.includes(slug);
  const featured = getFeatured(label, isValid);
  const popular = [...ids]
    .sort((a, b) => (toolMeta[b].stars || 0) - (toolMeta[a].stars || 0))
    .slice(0, 8);
  const all = [...ids].sort((a, b) => a.localeCompare(b));

  // 「手里的文件」信号：本类目里每种输入类型各有多少工具。
  // 客户端组件只读 FileStore，不把这个映射塞进全局状态。
  const kindCounts: Record<string, number> = {};
  for (const id of ids) {
    for (const kind of getInputTypes(id, toolMeta[id].category)) {
      kindCounts[kind] = (kindCounts[kind] ?? 0) + 1;
    }
  }
  // INPUT_TYPES 只用来固定键顺序，避免序列化顺序影响 hydration。
  const counts = Object.fromEntries(INPUT_TYPES.map((kind) => [kind, kindCounts[kind] ?? 0]));

  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Tools", path: "/tools" },
    { name: label, path: `/categories/${key}` },
  ]);
  const faqLd = landing && landing.faq.length > 0
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: landing.faq.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      }
    : null;

  return (
    <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />
      {faqLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      )}
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Tools", href: "/tools" },
          { label },
        ]}
      />

      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{label}</h1>
      <p className="mt-3 text-lg text-muted-foreground">
        Edit, convert and explore {label.toLowerCase()} locally in your browser. {ids.length} tools, everything runs locally.
      </p>

      {CATEGORY_INTRO[key] && (
        <div className="mt-6 space-y-3 text-[15px] leading-relaxed text-muted-foreground">
          {CATEGORY_INTRO[key].map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </div>
      )}

      {landing && (
        <section className="mt-10">
          <h2 className="text-2xl font-bold">About these {label.toLowerCase()} tools</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{landing.intro[0]}</p>
          <div className="mt-8 space-y-6">
            {landing.sections.map((section) => (
              <div key={section.heading}>
                <h3 className="text-lg font-semibold">{section.heading}</h3>
                <div className="mt-2 space-y-2 text-[15px] leading-relaxed text-muted-foreground">
                  {section.paragraphs.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <HeldFileBanner counts={counts} />

      {featured.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">Featured</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {featured.map((id) => {
              const m: ToolMeta = toolMeta[id];
              return (
                <Link
                  key={id}
                  href={`/tools/${id}`}
                  className="group rounded-xl border bg-card p-5 transition hover:shadow-md"
                >
                  <ToolIcon toolId={id} category={m.category} size="md" />
                  <h3 className="mt-2 font-semibold group-hover:underline">{m.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{m.desc}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary">
                    Open <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {popular.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">Popular</h2>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {popular.map((id) => (
              <li key={id}>
                <Link
                  href={`/tools/${id}`}
                  className="flex items-center justify-between gap-2 rounded-lg border bg-card px-4 py-3 text-sm hover:bg-accent"
                >
                  <span className="min-w-0">
                    <span className="font-medium">{toolMeta[id].title}</span>
                    <span className="ml-2 text-muted-foreground">{toolMeta[id].desc}</span>
                  </span>
                  {toolMeta[id].stars && (
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-amber-500">
                      <Star className="h-3 w-3 fill-current" />
                      {toolMeta[id].stars}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold">All {label} tools ({all.length})</h2>
          <Link
            href={`/tools?category=${encodeURIComponent(label)}`}
            className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            Sort &amp; filter in Tools <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {all.map((id) => (
            <li key={id}>
              <Link
                href={`/tools/${id}`}
                className="block rounded-lg border bg-card px-4 py-3 text-sm hover:bg-accent"
              >
                <span className="font-medium">{toolMeta[id].title}</span>
                <span className="ml-2 text-muted-foreground">{toolMeta[id].desc}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {landing && landing.internalLinks.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">Related tools and comparisons</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {landing.internalLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-full border px-3 py-1.5 text-sm transition-colors hover:border-primary hover:text-primary"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </section>
      )}

      {landing && landing.faq.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">Frequently asked</h2>
          <div className="mt-4 space-y-4">
            {landing.faq.map((f) => (
              <div key={f.q}>
                <h3 className="font-semibold">{f.q}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
