import { constructMetadata } from "@/lib/utils";
import { KitClient } from "./client";

export const metadata = constructMetadata({
  title: "Share a Tool Kit — Craftisle",
  description: "Turn your saved tools into a public read-only link. Anyone can open it and save the whole kit in one click.",
  canonical: "https://craftisle.com/kit",
  noIndex: true,
});

export default function KitPage() {
  return <KitClient />;
}
