/**
 * Local/No-upload trust signal for /tools filters.
 *
 * Design principle (mirrors lib/tool-input-types.ts):
 *   Do NOT maintain 176 rows of hand-written privacy flags — they rot.
 *   Instead infer from facts that are true of the whole tool set, and keep a
 *   short, explicit exclusion list for the exceptions.
 *
 * Fact base (verified 2026-12-17):
 *   - craftisle-app has no file-upload API route. The only user-data API is
 *     /api/translate (translation calls a remote service) → excluded below.
 *   - Every other tool runs its transform in the browser (client components
 *     in components/tools/*). Files are read via FileReader / Web APIs.
 *   - The three exceptions with runtime network calls are excluded by slug.
 *
 *   Therefore the honest, defensible claim is "Runs locally" (the transform
 *   happens in your browser), NOT an absolute "100% private" — which would
 *   overclaim and invite a TwoStrangers-style backlash.
 *
 * Wording used in UI: "Runs locally". Never render a stronger promise here.
 */

/**
 * Tools whose core transform sends user data to a remote service.
 * Verified by source — NOT merely "makes any network call":
 *   html-visual-editor DOES fetch its editor script at load, but that is code,
 *   not user data; its toolMeta states "no file is uploaded to a server", so it
 *   stays INCLUDED (a false exclusion would contradict its own page claim).
 *   png-to-svg offers an optional external link to the third-party Unlimited SVG
 *   demo (which uploads the image there), but its own built-in transform traces
 *   locally with imagetracerjs; the UI discloses the third-party upload on that
 *   link, so the "Runs locally" flag describes the built-in transform truthfully.
 */
const NETWORK_TOOLS = new Set<string>([
  // FAQ explicitly says: "requires an internet connection to call the translation API"
  "translate",
]);

/**
 * Returns true when the tool's transform runs in the browser and the user's
 * input file/text is not uploaded to a Craftisle server.
 *
 * NOTE: this is about the TRANSFORM, not about page cold-start offline.
 * Only pdf.craftisle.com has a real Service Worker; do not claim "works
 * offline" for main-site tools from this flag.
 */
export function isLocalTool(toolId: string, external?: boolean): boolean {
  if (external) return false; // links out to a sub-site / external site
  if (NETWORK_TOOLS.has(toolId)) return false;
  return true;
}

/** Count of local tools, for the filter chip label. */
export function countLocalTools(
  toolIds: string[],
  metaOf: (id: string) => { external?: boolean } | undefined,
): number {
  return toolIds.filter((id) => isLocalTool(id, metaOf(id)?.external)).length;
}
