import type { Metadata } from "next";
import { ToolsSettings } from "@/components/tools/ToolsSettings";
import { constructMetadata } from "@/lib/utils";

export const metadata: Metadata = constructMetadata({
  title: "Tool Settings",
  description: "Local preferences for Craftisle tools. Stored in this browser only.",
  canonical: "https://craftisle.com/tools/settings",
  noIndex: true,
});

export default function SettingsPage() {
  return <ToolsSettings />;
}
