import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/nav/Breadcrumbs";
import { SavedToolsList } from "@/components/tools/SavedToolsList";
import { FavoritesSyncStatus } from "@/components/tools/favorites-sync";
import { constructMetadata } from "@/lib/utils";
import { toolMeta } from "@/lib/tools";

export const metadata: Metadata = constructMetadata({
  title: "My Favorite Tools",
  description: "Your saved tools. Stored locally in this browser — no account, no sync.",
  canonical: "https://craftisle.com/favorites",
  noIndex: true,
});

/** Server-side projection of toolMeta for the local bookmark list (see §2.9). */
const savedToolIndex = Object.fromEntries(
  Object.entries(toolMeta).map(([id, m]) => [id, { title: m.title, desc: m.desc, icon: m.icon, category: m.category }]),
);

export default function FavoritesPage() {
  return (
    <div className="min-h-screen">
      <section className="border-b bg-muted/30 py-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <Breadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: "Tools", href: "/tools" },
              { label: "My Favorites" },
            ]}
          />
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-3xl">
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">My Favorites</h1>
              <p className="mt-3 text-lg text-muted-foreground">
                Tools you starred. Stored in this browser — sign in to sync them across devices.
              </p>
              <FavoritesSyncStatus />
            </div>
            <div className="flex items-center gap-3 text-sm">
              <Link href="/kit" className="inline-flex h-9 items-center rounded-full border bg-background px-4 font-medium hover:border-primary/40 hover:bg-muted/50">
                Share as a kit
              </Link>
              <Link href="/my" className="font-medium text-primary hover:underline">
                My toolkit →
              </Link>
            </div>
          </div>
        </div>
      </section>
      <section className="py-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <SavedToolsList mode="favorites" toolIndex={savedToolIndex} />
        </div>
      </section>
    </div>
  );
}
