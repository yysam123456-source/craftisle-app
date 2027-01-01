import { constructMetadata } from "@/lib/utils";
import { MyClient } from "./client";

export const metadata = constructMetadata({
  title: "My Toolkit — Favorites, Recent & Submissions",
  description: "Your saved tools, recently used tools and directory submissions — stored in this browser, no account needed.",
  canonical: "https://craftisle.com/my",
  noIndex: true,
});

export default function MyPage() {
  return <MyClient />;
}
