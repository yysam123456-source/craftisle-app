// Types + pure helpers for public/data/radar/giveaways.json (the /directory home
// "Free Software Giveaways" block). Safe to import from RSC and CSR.

/** One active giveaway row written by scripts/sync-giveaways.mjs. */
export interface GiveawayItem {
  id: string;
  title: string;
  url: string;
  source: string; // giveawayoftheday | tickcoupon | sharewareonsale
  sourceName: string;
  publishedAt: string; // YYYY-MM-DD
  expiresAt: string | null; // YYYY-MM-DD — last valid day (inclusive); null = source states none
}

export interface GiveawayFile {
  generatedAt: string; // YYYY-MM-DD
  items: GiveawayItem[];
}

/** True while the giveaway is still valid: expiresAt is the last valid day, inclusive. */
export function isGiveawayActive(item: GiveawayItem, today: string): boolean {
  if (item.expiresAt && item.expiresAt < today) return false;
  return true;
}

/** Active items, newest first, capped to `limit`. */
export function activeGiveaways(
  items: GiveawayItem[],
  options: { today: string; limit?: number },
): GiveawayItem[] {
  const active = items.filter((item) => isGiveawayActive(item, options.today));
  return typeof options.limit === "number" ? active.slice(0, options.limit) : active;
}

/** True when `date` is in a different calendar year than `reference` (for year-aware labels). */
export function needsYear(date: string, reference: string): boolean {
  return date.slice(0, 4) !== reference.slice(0, 4);
}

/** Deterministic English date: "Dec 18" by default, "Dec 18, 2026" with `{ year: true }`. */
export function formatGiveawayDate(date: string, options: { year?: boolean } = {}): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(options.year ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
}
