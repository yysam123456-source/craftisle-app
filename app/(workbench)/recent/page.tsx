import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/nav/Breadcrumbs";
import { SavedToolsList } from "@/components/tools/SavedToolsList";
import { constructMetadata } from "@/lib/utils";
import { toolMeta } from "@/lib/tools";

export const metadata: Metadata = constructMetadata({
  title: "Recently Used Tools",
  description: "Tools you opened recently. Stored locally in this browser — no account, no sync.",
  canonical: "https://craftisle.com/recent",
  noIndex: true,
});

/** Server-side projection of toolMeta for the local bookmark list (see §2.9). */
const savedToolIndex = Object.fromEntries(
  Object.entries(toolMeta).map(([id, m]) => [id, { title: m.title, desc: m.desc, icon: m.icon, category: m.category }]),
);

export default function RecentPage() {
  return (
    <div className="min-h-screen">
      <section className="border-b bg-muted/30 py-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <Breadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: "Tools", href: "/tools" },
              { label: "Recently Used" },
            ]}
          />
          <div className="max-w-3xl">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Recently Used</h1>
            <p className="mt-3 text-lg text-muted-foreground">
              Tools you opened, remembered in this browser only. File contents are never stored.
            </p>
          </div>
        </div>
      </section>
      <section className="py-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <SavedToolsList mode="recent" toolIndex={savedToolIndex} />
        </div>
      </section>
    </div>
  );
}
