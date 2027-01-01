import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import issuesData from "@/data/newsletter-issues.json";
import listingsData from "@/data/new-listings.json";
import { NewsletterForm } from "@/components/forms/newsletter-form";
import { getToolMeta } from "@/lib/tools";

interface Issue {
  slug: string;
  issueNo: number;
  date: string;
  title: string;
  summary: string;
  toolIds: string[];
  tip: { title: string; body: string };
  editorial: { title: string; body: string };
}
interface Listing {
  id: string;
  name: string;
  url: string;
  category: string;
  tagline: string;
  editorNote: string;
  altTool: string;
}

function allIssues(): Issue[] {
  return ((issuesData as { issues?: Issue[] }).issues || []).slice();
}

export function generateStaticParams() {
  return allIssues().map((i) => ({ slug: i.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const issue = allIssues().find((i) => i.slug === slug);
  if (!issue) return { title: "Issue not found" };
  return {
    title: `${issue.title} — Craftisle Weekly`,
    description: issue.summary,
    alternates: { canonical: `https://craftisle.com/newsletter/${issue.slug}` },
  };
}

export default async function NewsletterIssuePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const issues = allIssues().sort((a, b) => b.date.localeCompare(a.date));
  const issue = issues.find((i) => i.slug === slug);
  if (!issue) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-2xl font-bold">Issue not found</h1>
        <Link href="/newsletter" className="mt-4 inline-block text-sky-600 hover:underline">← All issues</Link>
      </div>
    );
  }
  const idx = issues.findIndex((i) => i.slug === slug);
  const older = issues[idx + 1];
  const newer = issues[idx - 1];
  const listings = ((listingsData as { listings?: Listing[] }).listings || []).filter((l) => issue.toolIds.includes(l.id));

  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <Link href="/newsletter" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> All issues
      </Link>
      <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-sky-600">
        Craftisle Weekly · Issue #{issue.issueNo} · {issue.date}
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">{issue.title}</h1>
      <p className="mt-3 text-lg text-muted-foreground">{issue.summary}</p>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">This week&apos;s listings</h2>
        <ul className="mt-4 space-y-4">
          {listings.map((l) => (
            <li key={l.id} className="rounded-xl border bg-card p-5">
              <div className="text-xs text-muted-foreground">{l.category}</div>
              <h3 className="mt-1 text-base font-semibold">
                <a href={l.url} target="_blank" rel="nofollow noopener noreferrer" className="inline-flex items-center gap-1 hover:text-sky-600 hover:underline">
                  {l.name} <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">{l.tagline}</p>
              <p className="mt-2 text-sm leading-relaxed">{l.editorNote}</p>
              <Link href={`/tools/${l.altTool}`} className="mt-2 inline-block text-xs font-medium text-sky-600 hover:underline">
                Closest Craftisle tool: {getToolMeta(l.altTool).title} →
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8 rounded-xl border bg-muted/40 p-5">
        <h2 className="text-lg font-semibold">Tip of the week: {issue.tip.title}</h2>
        <p className="mt-2 text-sm leading-relaxed">{issue.tip.body}</p>
      </section>

      <section className="mt-6 rounded-xl border bg-card p-5">
        <h2 className="text-lg font-semibold">{issue.editorial.title}</h2>
        <p className="mt-2 text-sm leading-relaxed">{issue.editorial.body}</p>
      </section>

      <div className="mt-8 rounded-xl border bg-card p-5">
        <p className="text-sm font-medium">Get the next issue by email</p>
        <div className="mt-3">
          <NewsletterForm source={`newsletter-${issue.slug}`} />
        </div>
      </div>

      <nav className="mt-10 flex justify-between text-sm">
        <span>{older ? <Link href={`/newsletter/${older.slug}`} className="text-sky-600 hover:underline">← Issue #{older.issueNo}</Link> : null}</span>
        <span>{newer ? <Link href={`/newsletter/${newer.slug}`} className="text-sky-600 hover:underline">Issue #{newer.issueNo} →</Link> : null}</span>
      </nav>
    </article>
  );
}
