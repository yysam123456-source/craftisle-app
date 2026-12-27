import type { Metadata } from "next";
import Link from "next/link";
import { ToolIcon } from "@/components/tools/ToolIcon";
import { notFound } from "next/navigation";
import { toolMeta } from "@/lib/tools";
import { INPUT_TYPES, getInputTypes, type InputType } from "@/lib/tool-input-types";
import { constructMetadata } from "@/lib/utils";
import { buildBreadcrumbJsonLd } from "@/lib/breadcrumb-schema";

/**
 * /tools/input/<type> ——「我有这种文件，能拿它做什么」的落地页。
 *
 * 为什么需要它：⌘K 面板和 Universal Drop 都知道用户手里是什么文件，但给出的是
 * 前五个推荐；用户想在同一个话题里继续看，站内此前没有下一步可点（/tools 不读
 * searchParams，为的是保住 ISR）。十个静态页把这条意图闭环补齐：
 * 面板 → 这类文件的全部工具 → 具体工具。
 *
 * 分类来自 getInputTypes()，和面板、拖拽推荐同一份判定，不另起一套标签。
 */

export const dynamicParams = false;
export const revalidate = 86400;

const TYPE_COPY: Record<InputType, { title: string; blurb: string }> = {
  Image: {
    title: "Image file tools",
    blurb:
      "Resize, convert, compress, crop, remove backgrounds and turn photos into PDFs — every operation runs on your device.",
  },
  PDF: {
    title: "PDF file tools",
    blurb:
      "Merge, split, compress, crop, redact, extract text or images, and rebuild a PDF page by page without uploading it.",
  },
  CSV: {
    title: "CSV file tools",
    blurb:
      "Convert, transpose, merge, join or inspect CSV and TSV files, with a preview of what the parser actually sees.",
  },
  JSON: {
    title: "JSON file tools",
    blurb: "Format, minify, validate, compare and convert JSON to CSV or YAML in the browser.",
  },
  Text: {
    title: "Text file tools",
    blurb:
      "Clean up, count, convert case, remove duplicates and diff plain text — no line ever leaves the tab.",
  },
  Video: {
    title: "Video file tools",
    blurb:
      "Compress, trim, merge and turn clips into GIFs or contact sheets, using the browser's own decoders.",
  },
  Audio: {
    title: "Audio file tools",
    blurb: "Trim, convert, normalise and generate speech audio locally, without an upload queue.",
  },
  HTML: {
    title: "HTML & markup tools",
    blurb: "Format, escape, preview and convert HTML, XML, YAML and Markdown.",
  },
  SVG: {
    title: "SVG file tools",
    blurb: "Edit, optimise, trace and convert vector files, keeping them as vectors where it matters.",
  },
  Data: {
    title: "Data file tools",
    blurb:
      "Inspect, convert and zip binary and structured files — base64, hashes, encodings, archives and workbooks.",
  },
};

export function generateStaticParams() {
  return INPUT_TYPES.map((type) => ({ type: type.toLowerCase() }));
}

function resolveType(param: string): InputType | null {
  return INPUT_TYPES.find((type) => type.toLowerCase() === param.toLowerCase()) ?? null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ type: string }>;
}): Promise<Metadata> {
  const { type: param } = await params;
  const type = resolveType(param);
  if (!type) return {};
  const copy = TYPE_COPY[type];
  const count = toolsFor(type).length;
  return constructMetadata({
    title: `${copy.title} — ${count} free tools`,
    description: `${copy.blurb} ${count} tools that take ${type} input, all client-side.`,
    canonical: `https://craftisle.com/tools/input/${type.toLowerCase()}`,
  });
}

function toolsFor(type: InputType) {
  return Object.entries(toolMeta)
    .filter(([id, meta]) => getInputTypes(id, meta.category).includes(type))
    .map(([id, meta]) => ({ id, meta }))
    .sort((a, b) => a.meta.title.localeCompare(b.meta.title));
}

export default async function InputTypePage({ params }: { params: Promise<{ type: string }> }) {
  const { type: param } = await params;
  const type = resolveType(param);
  if (!type) notFound();

  const copy = TYPE_COPY[type];
  const tools = toolsFor(type);
  const byCategory = new Map<string, typeof tools>();
  for (const tool of tools) {
    const list = byCategory.get(tool.meta.category) ?? [];
    list.push(tool);
    byCategory.set(tool.meta.category, list);
  }
  const categories = [...byCategory.entries()].sort(
    (a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]),
  );

  const jsonLd = [
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Tools", path: "/tools" },
      { name: `${type} files`, path: `/tools/input/${type.toLowerCase()}` },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: copy.title,
      numberOfItems: tools.length,
      itemListElement: tools.slice(0, 50).map((tool, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: tool.meta.title,
        url: `https://craftisle.com/tools/${tool.id}`,
      })),
    },
  ];

  return (
    <>
      <nav className="mx-auto flex max-w-5xl items-center gap-1 px-4 pt-6 text-sm text-muted-foreground">
        <Link href="/" className="hover:text-foreground">
          Home
        </Link>
        <span className="opacity-50">/</span>
        <Link href="/tools" className="hover:text-foreground">
          Tools
        </Link>
        <span className="opacity-50">/</span>
        <span className="font-medium text-foreground">{type} files</span>
      </nav>

      <section className="container mx-auto px-4 py-10 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold tracking-tight">{copy.title}</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">{copy.blurb}</p>
        <p className="mt-2 text-sm text-muted-foreground">
          {tools.length} tools take {type} input · files never leave your browser.
        </p>
      </section>

      <section className="container mx-auto px-4 pb-12 sm:px-6 lg:px-8">
        {categories.map(([category, list]) => (
          <div key={category} className="mb-8">
            <h2 className="mb-3 text-lg font-semibold">
              {category} <span className="text-sm font-normal text-muted-foreground">({list.length})</span>
            </h2>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((tool) => (
                <li key={tool.id}>
                  <Link
                    href={`/tools/${tool.id}`}
                    className="flex h-full gap-3 rounded-lg border p-3 transition hover:border-primary"
                  >
                    <ToolIcon toolId={tool.id} category={tool.meta.category} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{tool.meta.title}</span>
                      <span className="mt-0.5 block text-sm text-muted-foreground">{tool.meta.desc}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="container mx-auto px-4 pb-12 sm:px-6 lg:px-8">
        <h2 className="text-lg font-semibold">Other input types</h2>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
          {INPUT_TYPES.filter((item) => item !== type).map((item) => (
            <li key={item}>
              <Link
                href={`/tools/input/${item.toLowerCase()}`}
                className="text-primary underline underline-offset-2 hover:no-underline"
              >
                {item} tools
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
    </>
  );
}
