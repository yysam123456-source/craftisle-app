import type { Metadata } from "next";
import Link from "next/link";
import tasksData from "@/data/task-pages.json";

interface TaskPage { slug: string; query: string; tools: string[] }

export const metadata: Metadata = {
  title: "Things you can do — Free Browser Tools by Task",
  description: "Common tasks solved in the browser: compress a PDF to 200 KB, convert HEIC to JPG, decode a JWT, test a regex and 45 more — each with the exact tool to open.",
  alternates: { canonical: "https://craftisle.com/use" },
};

/** 任务词页索引（/use）—— 按首字母分组列出全部任务，给内部链接与用户一个入口。 */
export default function TaskIndexPage() {
  const tasks = ((tasksData as { tasks?: TaskPage[] }).tasks || []).slice().sort((a, b) => a.query.localeCompare(b.query));
  const groups = new Map<string, TaskPage[]>();
  for (const t of tasks) {
    const k = t.query[0].toUpperCase();
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(t);
  }
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Things you can do</h1>
      <p className="mt-2 text-muted-foreground">
        {tasks.length} common tasks, each answered in one line and linked to the free tool that does it — no sign-up, no upload.
      </p>
      <div className="mt-6 space-y-6">
        {[...groups.entries()].map(([letter, items]) => (
          <section key={letter}>
            <h2 className="text-sm font-semibold text-muted-foreground">{letter}</h2>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {items.map((t) => (
                <li key={t.slug}>
                  <Link href={`/use/${t.slug}`} className="block rounded-lg border px-3 py-2 text-sm hover:border-primary/40 hover:bg-muted/50">
                    {t.query}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
