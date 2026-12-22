/**
 * Tool category constants — split out of `lib/tools.ts` (2026-12, architecture
 * doc §2.9) so that client components can import category data without pulling
 * the whole `toolMeta` record (≈500 KB of FAQ/prose) into their bundle.
 *
 * `lib/tools.ts` re-exports all three symbols, so every existing
 * `import { CATEGORIES } from "@/lib/tools"` keeps working unchanged.
 */

export const CATEGORIES = {
  encryption: "Encryption & Hashing",
  formatter: "Formatters",
  converter: "Converters",
  dev: "Developer Tools",
  generator: "Generators",
  text: "Text Tools",
  json: "JSON Tools",
  time: "Time Tools",
  network: "Network Tools",
  image: "Image",
  device: "Device & Display",
  utility: "Utilities",
  other: "Other",
} as const;

export type CategoryKey = keyof typeof CATEGORIES;

export const CATEGORY_LIST = Object.entries(CATEGORIES).map(([key, label]) => ({
  key,
  label,
})) as { key: CategoryKey; label: string }[];

/** Resolve a category label back to its key ("Utilities" → "utility"). */
export function categoryKeyOf(label: string): CategoryKey {
  const found = (Object.keys(CATEGORIES) as CategoryKey[]).find(
    (key) => CATEGORIES[key] === label
  );
  return found ?? "utility";
}
