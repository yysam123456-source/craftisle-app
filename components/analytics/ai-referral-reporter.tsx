"use client";

/**
 * GEO（生成式引擎优化）效果衡量：识别来自 AI 搜索 / 助手的引荐流量（2027-01-02）。
 * 只上报 source 与落地页路径到 GA4 自定义事件 `ai_referral`，不采集任何个人信息；
 * 与 WebVitalsReporter 一样是 consent-gated（依赖 gtag 是否加载）。
 */
import { useEffect } from "react";
import { trackEvent } from "@/lib/ga-events";

const AI_SOURCES: Record<string, string> = {
  "chatgpt.com": "chatgpt",
  "chat.openai.com": "chatgpt",
  "perplexity.ai": "perplexity",
  "www.perplexity.ai": "perplexity",
  "claude.ai": "claude",
  "gemini.google.com": "gemini",
  "bard.google.com": "gemini",
  "copilot.microsoft.com": "copilot",
  "www.bing.com": "copilot-bing",
  "you.com": "you",
  "poe.com": "poe",
  "kimi.moonshot.cn": "kimi",
  "doubao.com": "doubao",
  "chat.deepseek.com": "deepseek",
};

function detectAiSource(): string | null {
  try {
    const ref = document.referrer || "";
    if (ref) {
      const host = new URL(ref).hostname.replace(/^www\./, "").toLowerCase();
      const hit = AI_SOURCES[host] || AI_SOURCES["www." + host];
      if (hit) return hit;
      if (host.endsWith(".perplexity.ai")) return "perplexity";
      if (host.endsWith(".chatgpt.com")) return "chatgpt";
    }
    const usp = new URLSearchParams(window.location.search);
    const utm = (usp.get("utm_source") || "").toLowerCase();
    if (/chatgpt|openai|perplexity|claude|gemini|copilot|doubao|deepseek|kimi/.test(utm)) return utm.slice(0, 24);
  } catch {}
  return null;
}

export function AiReferralReporter() {
  useEffect(() => {
    const source = detectAiSource();
    if (!source) return;
    trackEvent("ai_referral", {
      source,
      landing: window.location.pathname.slice(0, 120),
    });
  }, []);
  return null;
}
