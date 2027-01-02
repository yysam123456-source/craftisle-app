import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import tasksData from "@/data/task-pages.json";
import { getToolMeta } from "@/lib/tools";

/**
 * 任务词页 /use/<slug>（2027-01-01，v2 方案 P2-3 「50 个任务词页」）
 *
 * 与 /tools/<id> 的区别：工具页回答「这个工具有什么」，任务页回答「怎么把这件事做掉」——
 * H1 是用户原话（Compress a PDF to 200 KB or less），先给一句话解法，再给能立刻用的工具卡片与三步。
 * 数据在 data/task-pages.json（每个 slug 的查询句、回答、站内工具 id）；
 * 工具卡片一切信息都取自 toolMeta，不重复抄、不写死数量。
 */
interface TaskPage {
  slug: string;
  query: string;
  answer: string;
  tools: string[];
}
interface TaskFile {
  tasks?: TaskPage[];
}

function allTasks(): TaskPage[] {
  return ((tasksData as TaskFile).tasks || []).filter((t) => t.tools.some((id) => getToolMeta(id).title !== id));
}

export function generateStaticParams() {
  return allTasks().map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const task = allTasks().find((t) => t.slug === slug);
  if (!task) return { title: "Task not found" };
  return {
    title: task.query,
    description: task.answer.slice(0, 155),
    alternates: { canonical: `https://craftisle.com/use/${task.slug}` },
  };
}

export default async function TaskPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const task = allTasks().find((t) => t.slug === slug);
  if (!task) notFound();

  const tools = task.tools.map((id) => ({ id, meta: getToolMeta(id) }));
  const first = tools[0];
  const related = allTasks()
    .filter((t) => t.slug !== task.slug && t.tools.some((id) => task.tools.includes(id)))
    .slice(0, 4);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <nav className="text-sm text-muted-foreground" aria-label="Breadcrumb">
        <Link href="/tools" className="hover:text-foreground">Tools</Link>
        <span className="mx-1.5">/</span>
        <Link href="/use" className="hover:text-foreground">Tasks</Link>
        <span className="mx-1.5">/</span>
        <span className="text-foreground">{task.query}</span>
      </nav>

      <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">{task.query}</h1>
      <p className="mt-3 text-base text-muted-foreground">{task.answer}</p>

      <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
        <li className="inline-flex items-center gap-1.5"><Check className="h-4 w-4 text-emerald-600" /> No sign-up</li>
        <li className="inline-flex items-center gap-1.5"><Check className="h-4 w-4 text-emerald-600" /> Runs in your browser</li>
        <li className="inline-flex items-center gap-1.5"><Check className="h-4 w-4 text-emerald-600" /> Free, no watermark</li>
      </ul>

      <h2 className="mt-8 text-lg font-semibold">Tools that do this</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {tools.map(({ id, meta }) => (
          <Link
            key={id}
            href={`/tools/${id}`}
            className="group flex flex-col rounded-xl border border-border/70 bg-card p-4 transition-colors hover:border-primary/40 hover:bg-muted/40"
          >
            <span className="flex items-center gap-2 text-base font-semibold">
              <span aria-hidden>{meta.icon}</span> {meta.title}
            </span>
            <span className="mt-1.5 flex-1 text-sm text-muted-foreground">{meta.desc}</span>
            <span className="mt-2 inline-flex items-center text-sm font-medium text-primary">
              Open tool <ArrowRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </div>

      <h2 className="mt-8 text-lg font-semibold">How to do it</h2>
      <ol className="mt-3 space-y-2 text-sm">
        <li className="rounded-lg border bg-muted/30 px-3 py-2"><strong>1.</strong> Open <Link href={`/tools/${first.id}`} className="font-medium text-primary hover:underline">{first.meta.title}</Link> — it loads in the tab, nothing to install.</li>
        <li className="rounded-lg border bg-muted/30 px-3 py-2"><strong>2.</strong> Paste your text or drop the file in. Processing happens in your browser, so the file is not uploaded.</li>
        <li className="rounded-lg border bg-muted/30 px-3 py-2"><strong>3.</strong> Copy or download the result. Your recent tools are kept on <Link href="/my" className="font-medium text-primary hover:underline">your toolkit</Link>.</li>
      </ol>

      <h2 className="mt-8 text-lg font-semibold">Frequently asked</h2>
      <div className="mt-3 space-y-3 text-sm">
        <div><p className="font-medium">Is it really free?</p><p className="mt-0.5 text-muted-foreground">Yes — every tool linked here is free with no account and no watermark.</p></div>
        <div><p className="font-medium">Are my files uploaded?</p><p className="mt-0.5 text-muted-foreground">No. The tools run in your browser tab; the file you drop in stays on your device.</p></div>
        <div><p className="font-medium">Can I use it on a phone?</p><p className="mt-0.5 text-muted-foreground">Yes, the pages work in mobile browsers; larger files are easier on a desktop.</p></div>
      </div>

      {related.length > 0 && (
        <div className="mt-8">
          <h2 className="text-lg font-semibold">Related tasks</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {related.map((r) => (
              <li key={r.slug}>
                <Link href={`/use/${r.slug}`} className="inline-block rounded-full border px-3 py-1 text-sm hover:border-primary/40 hover:bg-muted/50">
                  {r.query}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
