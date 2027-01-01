import type { Metadata } from "next";
import Link from "next/link";
import { PromoteForm } from "@/components/forms/promote-form";

export const metadata: Metadata = {
  title: "Promote a Tool — Craftisle",
  description: "Three ways to put a tool in front of Craftisle visitors: a featured listing, a 24-hour priority review, or a homepage spotlight. Send a request; we reply within one business day.",
  alternates: { canonical: "https://craftisle.com/promote" },
};

const PACKAGES = [
  { name: "Featured listing", price: "$29", unit: "/ month", blurb: "Pinned in Featured Tools and at the top of its category for 30 days.", points: ["Homepage Featured Tools slot", "Category top placement", "Editor-written one-line note"] },
  { name: "Priority review", price: "$19", unit: "one-off", blurb: "Your submission is reviewed within 24 hours instead of the normal 7-day queue.", points: ["Decision within 24 hours", "Same editorial standard", "Refunded if we reject it"] },
  { name: "Homepage spotlight", price: "$79", unit: "/ month", blurb: "A card in the homepage Featured Sites strip for 30 days.", points: ["Homepage Featured Sites card", "Included in the weekly issue", "Performance summary after 30 days"] },
];

export default function PromotePage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <p className="text-sm font-medium text-primary">Promote a tool</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Put your tool in front of people looking for it</h1>
      <p className="mt-3 text-muted-foreground">
        Craftisle is a directory of free browser tools. Paid placements are labelled as sponsored, never mixed into editorial picks, and never change a review decision.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {PACKAGES.map((p) => (
          <div key={p.name} className="flex flex-col rounded-xl border bg-card p-5">
            <h2 className="text-base font-semibold">{p.name}</h2>
            <p className="mt-2 text-2xl font-bold">{p.price}<span className="ml-1 text-sm font-normal text-muted-foreground">{p.unit}</span></p>
            <p className="mt-2 text-sm text-muted-foreground">{p.blurb}</p>
            <ul className="mt-3 space-y-1 text-sm">
              {p.points.map((pt) => <li key={pt}>· {pt}</li>)}
            </ul>
          </div>
        ))}
      </div>

      <h2 className="mt-10 text-lg font-semibold">Send a request</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Not sure this is for you? Submitting to the directory is always free — <Link href="/directory/submit" className="text-primary hover:underline">list your tool first</Link>.
      </p>
      <div className="mt-4">
        <PromoteForm />
      </div>

      <div className="mt-8 rounded-lg border bg-muted/30 p-4 text-xs text-muted-foreground">
        What we do not sell: do-follow links to unrelated sites, fake reviews, or removal of a competitor. Requests that ask for those are declined and refunded.
      </div>
    </div>
  );
}
