"use client";

/**
 * SEO/C-01 (BUG-1 fix 2026-12-19): a client-side external-link wrapper that
 * fires the GA4 `outbound_click` key event exactly once per click.
 *
 * The /directory home sections (social-proof, free-giveaways) are Server
 * Components and cannot attach onClick handlers directly, so their external
 * links are rendered through this small client island. trackOutboundClick is
 * consent-gated (it delegates to trackEvent, which no-ops until gtag exists).
 *
 * External-link behaviour is unchanged: target="_blank" and the caller's rel
 * string are preserved verbatim.
 */

import type { AnchorHTMLAttributes, ReactNode } from "react";
import { trackOutboundClick, type GAPageType } from "@/lib/ga-events";

interface TrackedOutboundLinkProps
  extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "onClick"> {
  href: string;
  children: ReactNode;
  /** tool_slug dimension: fill when the link belongs to a specific tool, else empty. */
  toolSlug?: string;
  pageType?: GAPageType;
}

export function TrackedOutboundLink({
  href,
  children,
  toolSlug = "",
  pageType = "directory",
  rel = "nofollow noopener noreferrer",
  ...anchorProps
}: TrackedOutboundLinkProps) {
  return (
    <a
      {...anchorProps}
      href={href}
      target="_blank"
      rel={rel}
      onClick={() => trackOutboundClick(href, toolSlug, pageType)}
    >
      {children}
    </a>
  );
}

export default TrackedOutboundLink;
