import {
  GlassCard,
  GlassCardContent,
  GlassCardHeader,
  GlassCardTitle
} from "@/components/ui/glass-card";
import { constructMetadata } from "@/lib/utils";

export const metadata = constructMetadata({
  title: "Cookie Policy",
  description: "Craftisle Cookie Policy — how we use cookies and similar tracking technologies.",
  canonical: "https://craftisle.com/cookie-policy",
});

export default function CookiePolicyPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <main className="flex-1">
        <div className="container mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Cookie Policy</h1>
            <p className="mt-2 text-sm text-muted-foreground">Last updated: June 9, 2026</p>
          </div>

          <div className="space-y-6">
            <GlassCard>
              <GlassCardHeader>
                <GlassCardTitle className="text-lg">What Are Cookies?</GlassCardTitle>
              </GlassCardHeader>
              <GlassCardContent className="text-muted-foreground text-sm leading-relaxed">
                <p>
                  Cookies are small text files placed on your device when you visit a website. They help websites remember your preferences and improve your experience. This policy explains how Craftisle uses cookies and similar technologies.
                </p>
              </GlassCardContent>
            </GlassCard>

            <GlassCard>
              <GlassCardHeader>
                <GlassCardTitle className="text-lg">Cookies We Use</GlassCardTitle>
              </GlassCardHeader>
              <GlassCardContent className="text-muted-foreground text-sm leading-relaxed space-y-4">
                <div>
                  <p className="font-medium text-foreground mb-1">1. Essential Cookies</p>
                  <p>
                    Required for the website to function properly. These include session cookies for authentication and security tokens. These cannot be disabled.
                  </p>
                  <ul className="list-disc list-inside mt-2 space-y-1">
                    <li><code className="text-xs bg-muted px-1 rounded">next-auth.session-token</code> — Authentication session (httpOnly)</li>
                    <li><code className="text-xs bg-muted px-1 rounded">__Secure-next-auth.*</code> — Secure auth cookies</li>
                  </ul>
                </div>
                <div>
                  <p className="font-medium text-foreground mb-1">2. Preference Cookies</p>
                  <p>
                    Store your preferences to improve your experience. Stored in localStorage (not cookies technically, but similar in purpose).
                  </p>
                  <ul className="list-disc list-inside mt-2 space-y-1">
                    <li><code className="text-xs bg-muted px-1 rounded">craftisle-tool-favorites</code> — Your saved favorite resources (localStorage)</li>
                    <li><code className="text-xs bg-muted px-1 rounded">theme</code> — Light/dark mode preference (localStorage)</li>
                  </ul>
                </div>
                <div>
                  <p className="font-medium text-foreground mb-1">3. Anonymous Usage Analytics (first-party)</p>
                  <p>
                    Helps us understand how visitors use the site so we can fix broken tools and improve pages. Our own
                    first-party analytics script (served from mw.craftisle.com) and our anonymous event endpoint (/api/e)
                    record page views, dwell time, tool interactions (view / start / complete / rating / favourite),
                    search terms typed into the site search, outbound link clicks, copy actions and Core Web Vitals.
                  </p>
                  <p className="mt-2">
                    These records are <strong>anonymous</strong>: they use a random ID stored in your browser, never store your
                    IP address, user agent, email address or file contents, are not used for advertising or profiling, and
                    are kept for 180 days. We honor the browser&apos;s Do Not Track (DNT) setting — when it is on, our
                    event endpoint records nothing. Because this is first-party, aggregate-only measurement needed to
                    operate and improve the site, it runs without requiring advertising consent; Google Analytics 4
                    and advertising scripts, when enabled, still load only after you click &quot;Accept All&quot;.
                  </p>
                  <ul className="list-disc list-inside mt-2 space-y-1">
                    <li><code className="text-xs bg-muted px-1 rounded">craftisle-anon-id</code> — random anonymous ID (localStorage, not a cookie)</li>
                    <li><code className="text-xs bg-muted px-1 rounded">_ga, _ga_*</code> — Google Analytics 4 (only if GA4 is configured and you accepted)</li>
                  </ul>
                </div>
                <div>
                  <p className="font-medium text-foreground mb-1">4. Advertising Cookies</p>
                  <p>
                    Google AdSense sets advertising cookies to show relevant ads. These cookies may track browsing activity across sites.
                  </p>
                  <ul className="list-disc list-inside mt-2 space-y-1">
                    <li><code className="text-xs bg-muted px-1 rounded">IDE, DSID</code> — Google DoubleClick advertising cookies</li>
                    <li><code className="text-xs bg-muted px-1 rounded">__gads</code> — Google Ads performance cookies</li>
                  </ul>
                  <p className="mt-2">
                    You can opt out of Google advertising cookies at{" "}
                    <a
                      href="https://adssettings.google.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary underline"
                    >
                      adssettings.google.com
                    </a>.
                  </p>
                </div>
              </GlassCardContent>
            </GlassCard>

            <GlassCard>
              <GlassCardHeader>
                <GlassCardTitle className="text-lg">Managing Cookies</GlassCardTitle>
              </GlassCardHeader>
              <GlassCardContent className="text-muted-foreground text-sm leading-relaxed space-y-2">
                <p>You can control cookies through your browser settings:</p>
                <ul className="list-disc list-inside space-y-1 mt-2">
                  <li><strong>Chrome:</strong> Settings → Privacy and Security → Cookies</li>
                  <li><strong>Firefox:</strong> Options → Privacy &amp; Security → Cookies</li>
                  <li><strong>Safari:</strong> Preferences → Privacy → Cookies</li>
                  <li><strong>Edge:</strong> Settings → Privacy, search, and services → Cookies</li>
                </ul>
                <p className="mt-3">
                  Note: Disabling essential cookies may prevent some features from working correctly.
                </p>
              </GlassCardContent>
            </GlassCard>

            <GlassCard>
              <GlassCardHeader>
                <GlassCardTitle className="text-lg">GDPR &amp; CCPA Rights</GlassCardTitle>
              </GlassCardHeader>
              <GlassCardContent className="text-muted-foreground text-sm leading-relaxed space-y-2">
                <p>
                  If you are in the EU/EEA (GDPR) or California (CCPA), you have the right to:
                </p>
                <ul className="list-disc list-inside space-y-1 mt-2">
                  <li>Know what personal data we collect</li>
                  <li>Request deletion of your data</li>
                  <li>Opt out of data sale (we do not sell personal data)</li>
                  <li>Withdraw consent for non-essential cookies</li>
                </ul>
                <p className="mt-3">
                  To exercise these rights, contact us via our{" "}
                  <a href="/contact" className="text-primary underline">Contact page</a>.
                </p>
              </GlassCardContent>
            </GlassCard>

            <GlassCard>
              <GlassCardHeader>
                <GlassCardTitle className="text-lg">Changes to This Policy</GlassCardTitle>
              </GlassCardHeader>
              <GlassCardContent className="text-muted-foreground text-sm leading-relaxed">
                <p>
                  We may update this Cookie Policy from time to time. Changes will be posted on this page with an updated revision date.
                </p>
              </GlassCardContent>
            </GlassCard>
          </div>
        </div>
      </main>
    </div>
  );
}
