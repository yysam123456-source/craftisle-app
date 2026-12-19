/**
 * GA4 Custom Event Tracking Utility
 * 
 * Usage:
 *   trackEvent("resource_click", { resource_id: "fmhy-123", resource_name: "Vercel" });
 *   trackEvent("favorite_toggle", { resource_id: "fmhy-123", action: "add" });
 *   trackEvent("external_link", { url: "https://example.com", source_page: "/directory" });
 */

declare global {
  interface Window {
    gtag: (...args: unknown[]) => void;
    dataLayer: unknown[];
  }
}

type EventParams = Record<string, string | number | boolean | undefined>;

function gtagAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.gtag === "function";
}

export function trackEvent(eventName: string, params?: EventParams): void {
  if (!gtagAvailable()) return;
  window.gtag("event", eventName, params);
}

// Predefined events for consistency
export function trackResourceClick(resourceId: string, resourceName: string, source?: string) {
  trackEvent("resource_click", {
    resource_id: resourceId,
    resource_name: resourceName,
    source: source || "",
  });
}

export function trackExternalLink(url: string, sourcePage: string) {
  trackEvent("external_link", {
    url,
    source_page: sourcePage,
  });
}

export function trackFavoriteToggle(resourceId: string, action: "add" | "remove") {
  trackEvent("favorite_toggle", {
    resource_id: resourceId,
    action,
  });
}

export function trackSearch(query: string, resultsCount: number) {
  trackEvent("search", {
    search_term: query,
    results_count: resultsCount,
  });
}

export function trackCategoryView(categoryId: string, categoryName: string) {
  trackEvent("category_view", {
    category_id: categoryId,
    category_name: categoryName,
  });
}

export function trackSourceSwitch(sourceId: string, sourceName: string) {
  trackEvent("source_switch", {
    source_id: sourceId,
    source_name: sourceName,
  });
}

export function trackBlogView(slug: string, title: string) {
  trackEvent("blog_view", {
    slug,
    title,
  });
}

/**
 * GA4 key events (2026-12-19). Each fires exactly once per user action from a
 * real UI handler. All carry the two custom dimensions registered in GA4:
 * `page_type` (directory/tool/blog/game/pdf) and `tool_slug`.
 * trackEvent is consent-gated: gtag() only exists after cookie consent, so
 * these are safe no-ops until consent is granted.
 */
export type GAPageType = "directory" | "tool" | "blog" | "game" | "pdf";

/** A tool produced/downloaded a result — fire once per successful generation. */
export function trackToolUse(toolSlug: string, pageType: GAPageType = "tool") {
  trackEvent("tool_use", { tool_slug: toolSlug, page_type: pageType });
}

/** A game was started — fire once when the user presses START/PLAY. */
export function trackGameStart(gameSlug: string) {
  trackEvent("game_start", { tool_slug: gameSlug, page_type: "game" });
}

/** A result was copied to clipboard — fire once per explicit copy action. */
export function trackCopyResult(toolSlug: string, pageType: GAPageType = "tool") {
  trackEvent("copy_result", { tool_slug: toolSlug, page_type: pageType });
}

/**
 * An outbound link was clicked — fire once per external navigation.
 * `toolSlug` is the custom dimension: fill it only when the link belongs to a
 * specific tool/resource, otherwise leave it empty.
 */
export function trackOutboundClick(url: string, toolSlug: string = "", pageType: GAPageType = "directory") {
  trackEvent("outbound_click", { tool_slug: toolSlug, page_type: pageType, url });
}
