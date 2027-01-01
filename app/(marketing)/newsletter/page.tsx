import type { Metadata } from "next";
import Link from "next/link";
import issuesData from "@/data/newsletter-issues.json";
import { NewsletterForm } from "@/components/forms/newsletter-form";

interface Issue {
  slug: string;
  issueNo: number;
  date: string;
  title: string;
  summary: string;
}

export const metadata: Metadata = {
  title: "Newsletter Archive — Craftisle Weekly",
  description: "Past issues of the Craftisle weekly email: hand-checked free tools, one practical tip, and notes on what we accepted or rejected.",
  alternates: { canonical: "https://craftisle.com/newsletter" },
};

/**
 * Newsletter 存档页（2027-01-01，v2 方案 P2-2）
 * 一期一个静态页 /newsletter/<slug>；这里列出全部期号 + 订阅框。
 * 数据源 data/newsletter-issues.json（每期只写摘要、工具 id 与两段正文，不重复抄收录数据）。
 */
export default function NewsletterArchivePage() {
  const issues = ((issuesData as { issues?: Issue[] }).issues || []).slice().sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold tracking-tight">Craftisle Weekly</h1>
      <p className="mt-2 text-muted-foreground">
        One short email a week: new hand-checked tools, one practical tip, and a note on what we accepted or turned down.
        No spam, unsubscribe in one click.
      </p>

      <div className="mt-6 rounded-xl border bg-card p-5">
        <p className="text-sm font-medium">Get the next issue by email</p>
        <div className="mt-3">
          <NewsletterForm source="newsletter-archive" />
        </div>
      </div>

      <h2 className="mt-10 text-lg font-semibold">Past issues</h2>
      <ul className="mt-4 space-y-4">
        {issues.map((it) => (
          <li key={it.slug} className="rounded-xl border bg-card p-5">
            <p className="text-xs text-muted-foreground">
              Issue #{it.issueNo} · {it.date}
            </p>
            <h3 className="mt-1 text-base font-semibold">
              <Link href={`/newsletter/${it.slug}`} className="hover:text-sky-600 hover:underline">
                {it.title}
              </Link>
            </h3>
            <p className="mt-1.5 text-sm text-muted-foreground">{it.summary}</p>
            <Link href={`/newsletter/${it.slug}`} className="mt-2 inline-block text-sm font-medium text-sky-600 hover:underline">
              Read issue →
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
