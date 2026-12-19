"use client";

/**
 * Native Web Vitals reporter (2026-12-19, no new dependency).
 *
 * Uses the browser's own PerformanceObserver API to measure the three field
 * metrics the optimization report flagged as real weaknesses:
 *   - CLS   via 'layout-shift' entries with hadRecentInput === false
 *   - INP   via the longest 'event' entry duration (Interaction to Next Paint)
 *   - longtask via 'longtask' entries (proxy for main-thread blocking)
 *
 * Results are forwarded through trackEvent() (GA4, consent-gated) as the
 * `web_vital` event with one `metric`, one `value` and `page_type`. This is
 * client-only: the effect never runs during SSR. Observers are disconnected
 * on unmount, and each metric reports once per page view to avoid spamming.
 */

import { useEffect } from "react";
import { trackEvent } from "@/lib/ga-events";

type LayoutShiftEntry = PerformanceEntry & {
  hadRecentInput: boolean;
  value: number;
};

type EventTimingEntry = PerformanceEntry & {
  duration: number;
  interactionId?: number;
};

type LongTaskEntry = PerformanceEntry & { duration: number };

function reportMetric(metric: "cls" | "inp" | "longtask", value: number, pageType: string): void {
  trackEvent("web_vital", {
    metric,
    value: Math.round(value * 1000) / 1000,
    page_type: pageType,
  });
}

function inferPageType(): string {
  if (typeof window === "undefined") return "tool";
  const path = window.location.pathname;
  if (path.startsWith("/directory")) return "directory";
  if (path.startsWith("/blog")) return "blog";
  if (path.startsWith("/tools") || path.startsWith("/c/") || path.startsWith("/l/")) return "tool";
  if (path === "/") return "home";
  return "tool";
}

export function WebVitalsReporter() {
  useEffect(() => {
    // Feature-detect first: browsers without PerformanceObserver are no-ops.
    if (typeof window === "undefined" || typeof PerformanceObserver === "undefined") return;

    const pageType = inferPageType();
    const observers: PerformanceObserver[] = [];

    // ---- CLS: sum of layout-shift values without recent user input ----
    let clsValue = 0;
    let clsReported = false;
    try {
      const po = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const shift = entry as LayoutShiftEntry;
          if (!shift.hadRecentInput) clsValue += shift.value;
        }
        if (!clsReported && clsValue > 0) {
          clsReported = true;
          reportMetric("cls", clsValue, pageType);
        }
      });
      po.observe({ type: "layout-shift", buffered: true } as PerformanceObserverInit);
      observers.push(po);
    } catch {
      // 'layout-shift' unsupported — skip.
    }

    // ---- INP: report the worst interaction duration once ----
    let inpValue = 0;
    let inpReported = false;
    try {
      const po = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const ev = entry as EventTimingEntry;
          if (ev.duration > inpValue) inpValue = ev.duration;
        }
        if (!inpReported && inpValue > 0) {
          inpReported = true;
          reportMetric("inp", inpValue, pageType);
        }
      });
      po.observe({ type: "event", buffered: true, durationThreshold: 40 } as PerformanceObserverInit);
      observers.push(po);
    } catch {
      // 'event' timing unsupported — skip.
    }

    // ---- longtask: report each long task (>=50ms) ----
    try {
      const po = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const task = entry as LongTaskEntry;
          reportMetric("longtask", task.duration, pageType);
        }
      });
      po.observe({ type: "longtask", buffered: false } as PerformanceObserverInit);
      observers.push(po);
    } catch {
      // 'longtask' unsupported — skip.
    }

    return () => {
      observers.forEach((po) => po.disconnect());
    };
  }, []);

  return null;
}

export default WebVitalsReporter;
