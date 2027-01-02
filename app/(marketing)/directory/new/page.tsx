import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { getNewListings } from "@/components/directory/new-listings";

/**
 * /directory/new —— 新收录归档页（2027-01-01）
 * 首页只放最近 5 条，这里给全部；每条都带编辑点评 + 站内最接近的替代工具，
 * 出站链接 nofollow。收录标准见 /directory/submit。
 */
export const metadata: Metadata = {
  title: "New in the Directory — Recently Added Free Tools",
  description: "Hand-checked free tools recently added to the Craftisle directory, each with a short editor note on who it is for and the closest Craftisle alternative.",
  alternates: { canonical: "https://craftisle.com/directory/new" },
};

export default function NewListingsPage() {
  const listings = getNewListings();
  const lastUpdated = listings.reduce((m, l) => (l.addedAt > m ? l.addedAt : m), "");
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <Link href="/directory" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Directory
      </Link>
      <h1 className="mt-4 text-3xl font-bold tracking-tight">New in the Directory</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        Free tools we checked by hand and added recently. Every entry says who it is for, who should skip it, and which
        Craftisle tool is the closest alternative. Want yours listed?{" "}
        <Link href="/directory/submit" className="font-medium text-sky-600 hover:underline">
          Submit it free
        </Link>
        .
      </p>
      <div className="mt-6 flex flex-wrap gap-2 text-xs text-muted-foreground">
        <span className="rounded-full bg-muted px-2.5 py-1">{listings.length} listings</span>
        <span className="rounded-full bg-muted px-2.5 py-1">Last updated {lastUpdated || "—"}</span>
      </div>

      <ul className="mt-8 space-y-5">
        {listings.map((l) => (
          <li key={l.id} id={l.id} className="scroll-mt-24 rounded-xl border border-border/70 bg-card p-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="rounded-full bg-muted px-2 py-0.5">{l.category}</span>
              <span>Added {l.addedAt}</span>
            </div>
            <h2 className="mt-2 text-lg font-semibold">
              <a href={l.url} target="_blank" rel="nofollow noopener noreferrer" className="inline-flex items-center gap-1 hover:text-sky-600 hover:underline">
                {l.name} <ArrowUpRight className="h-4 w-4" />
              </a>
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{l.tagline}</p>
            <p className="mt-3 text-sm leading-relaxed">{l.editorNote}</p>
          </li>
        ))}
      </ul>

      <p className="mt-8 text-sm text-muted-foreground">
        Looking for something specific?{" "}
        <Link href="/tools" className="font-medium text-sky-600 hover:underline">Browse 600+ browser tools</Link> or{" "}
        <Link href="/directory/categories" className="font-medium text-sky-600 hover:underline">browse directory categories</Link>.
      </p>
    </div>
  );
}
