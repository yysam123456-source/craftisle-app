import SubmitResourcePageClient from "./client";
import { constructMetadata } from "@/lib/utils";

export const metadata = constructMetadata({
  title: "Request a Listing — Curated Tools | Craftisle",
  description:
    "Request a listing on Curated Tools: our hand-checked list of free and open-source tools. Free to submit, no account needed; every request is scanned by IndexGuard and reviewed by an editor.",
  keywords: ["request a listing", "curated tools", "free tool directory", "suggest a tool", "Craftisle curated"],
  canonical: "https://craftisle.com/directory/submit",
});

export default function SubmitResourcePage() {
  return <SubmitResourcePageClient />;
}
