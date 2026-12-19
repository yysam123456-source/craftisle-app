/**
 * A-05 title ≤60: root layout appends " | Craftisle" (12 chars) to every page
 * title, so a page's own title (the "subject") must stay ≤48 chars.
 *
 * Applied only at the page types the 2026-12-19 site-wide audit flagged
 * (compare / alternatives / tools / directory category / blog review) —
 * NOT globally, so already-verified metadata (e.g. /api-finder) stays byte-identical.
 */
export const TITLE_SUFFIX = " | Craftisle";
export const MAX_TITLE_SUBJECT = 48;

export function clipTitleSubject(title: string, max = MAX_TITLE_SUBJECT): string {
  const clean = String(title).replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  if (clean.includes("| Craftisle")) return clean; // already carries a brand suffix
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,:;—–-]+$/, "");
}
