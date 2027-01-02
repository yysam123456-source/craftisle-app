import {
  GlassCard,
  GlassCardContent,
  GlassCardHeader,
  GlassCardTitle
} from "@/components/ui/glass-card";
import { Separator } from "@/components/ui/separator";
import { constructMetadata } from "@/lib/utils";

export const metadata = constructMetadata({
  title: "Privacy Policy",
  description: "Craftisle Privacy Policy — how we collect, use, and protect your information.",
  canonical: "https://craftisle.com/privacy",
});

export default function PrivacyPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: 'Privacy Policy',
    description: 'Craftisle Privacy Policy — how we collect, use, and protect your information. Most tools run entirely in your browser.',
    url: 'https://craftisle.com/privacy',
    isPartOf: { "@type": "WebSite", name: "Craftisle", url: "https://craftisle.com" },
    inLanguage: "en",
  };

  return (
    <div className="flex min-h-screen flex-col">      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Shared nav is inherited from (marketing)/layout */}

      <main className="flex-1">
        <div className="container mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Privacy Policy
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Last updated: June 7, 2026
            </p>
          </div>

          <div className="prose prose-gray max-w-none dark:prose-invert">
            <GlassCard className="mb-6">
              <GlassCardHeader>
                <GlassCardTitle className="text-lg">1. Information We Do Not Collect</GlassCardTitle>
              </GlassCardHeader>
              <GlassCardContent className="space-y-2 text-sm text-muted-foreground">
                <p>
                  Craftisle is a collection of client-side tools. Most tools run
                  entirely in your browser. We do <strong>not</strong> collect, store, or transmit
                  the files you process (PDFs, images, text, etc.) to any server. Your data
                  stays on your device.
                </p>
              </GlassCardContent>
            </GlassCard>

            <GlassCard className="mb-6">
              <GlassCardHeader>
                <GlassCardTitle className="text-lg">2. Information We Do Collect</GlassCardTitle>
              </GlassCardHeader>
              <GlassCardContent className="space-y-3 text-sm text-muted-foreground">
                <p>
                  We collect limited data necessary to operate and improve the site:
                </p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    <strong>Usage data:</strong> pages visited, browser type, referrer,
                    approximate location (country level only), collected via standard analytics.
                  </li>
                  <li>
                    <strong>Cookies:</strong> see Section 4 below.
                  </li>
                  <li>
                    <strong>Voluntary contact:</strong> if you email us, we receive your
                    email address and message content.
                  </li>
                </ul>
              </GlassCardContent>
            </GlassCard>

            <GlassCard className="mb-6">
              <GlassCardHeader>
                <GlassCardTitle className="text-lg">3. How We Use Information</GlassCardTitle>
              </GlassCardHeader>
              <GlassCardContent className="space-y-2 text-sm text-muted-foreground">
                <ul className="list-disc pl-5 space-y-1">
                  <li>To operate and maintain the site;</li>
                  <li>To understand how users interact with tools;</li>
                  <li>To detect and prevent technical abuse;</li>
                  <li>To display contextual advertisements (see Section 5).</li>
                </ul>
              </GlassCardContent>
            </GlassCard>

            <GlassCard className="mb-6">
              <GlassCardHeader>
                <GlassCardTitle className="text-lg">4. Cookies</GlassCardTitle>
              </GlassCardHeader>
              <GlassCardContent className="space-y-2 text-sm text-muted-foreground">
                <p>
                  We use cookies and similar browser storage for basic site functionality,
                  for analytics, and for advertising (see section 5). You can control or
                  clear them through your browser settings at any time.
                </p>
                <p>
                  For visitors in the EEA, the UK and Switzerland we use a Google-certified
                  consent message to ask for your consent before Google AdSense sets
                  advertising cookies. You can withdraw or change your choice at any time by
                  clearing site data in your browser or by using the opt-out links in
                  section 5.
                </p>
              </GlassCardContent>
            </GlassCard>

            <GlassCard className="mb-6">
              <GlassCardHeader>
                <GlassCardTitle className="text-lg">5. Advertising Partners</GlassCardTitle>
              </GlassCardHeader>
              <GlassCardContent className="space-y-2 text-sm text-muted-foreground">
                <p>
                  We use third-party advertising to keep Craftisle free. The advertising
                  partner currently serving ads on this site is:
                </p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    <strong>Google AdSense</strong> — privacy policy:{" "}
                    <a
                      href="https://policies.google.com/privacy"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary underline"
                    >
                      https://policies.google.com/privacy
                    </a>
                  </li>
                </ul>
                <p>
                  Third-party vendors, including Google, use cookies to serve ads based on
                  your prior visits to this website and other websites. Google&apos;s use of
                  advertising cookies enables it and its partners to serve ads to you based
                  on your visit to this site and/or other sites on the internet.
                </p>
                <p>
                  You can opt out of personalized advertising by visiting{" "}
                  <a
                    href="https://www.google.com/settings/ads"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline"
                  >
                    Google Ads Settings
                  </a>{" "}
                  or{" "}
                  <a
                    href="https://www.aboutads.info/choices/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline"
                  >
                    www.aboutads.info
                  </a>
                  . You can also clear any data stored by ads at any time by clearing site
                  data for craftisle.com in your browser settings.
                </p>
                <p>
                  Other ad networks may be enabled on some pages in the future. This page is
                  updated before any such network goes live, so the list above always
                  reflects what is actually running.
                </p>
              </GlassCardContent>
            </GlassCard>

            <GlassCard className="mb-6">
              <GlassCardHeader>
                <GlassCardTitle className="text-lg">6. Data Security</GlassCardTitle>
              </GlassCardHeader>
              <GlassCardContent className="space-y-2 text-sm text-muted-foreground">
                <p>
                  Because most data processing happens client-side, your files are never
                  uploaded to our servers. We follow industry-standard practices to secure
                  any data we do collect.
                </p>
              </GlassCardContent>
            </GlassCard>

            <GlassCard className="mb-6">
              <GlassCardHeader>
                <GlassCardTitle className="text-lg">7. Children&apos;s Privacy</GlassCardTitle>
              </GlassCardHeader>
              <GlassCardContent className="space-y-2 text-sm text-muted-foreground">
                <p>
                  Craftisle is not directed at children under 13. We do not knowingly
                  collect personal information from children under 13. If you believe we
                  have inadvertently collected such information, please contact us.
                </p>
              </GlassCardContent>
            </GlassCard>

            <GlassCard className="mb-6">
              <GlassCardHeader>
                <GlassCardTitle className="text-lg">8. Changes to This Policy</GlassCardTitle>
              </GlassCardHeader>
              <GlassCardContent className="space-y-2 text-sm text-muted-foreground">
                <p>
                  We may update this Privacy Policy from time to time. The latest version
                  will always be posted on this page with a revised &quot;Last updated&quot;
                  date.
                </p>
              </GlassCardContent>
            </GlassCard>

            <GlassCard className="mb-6">
              <GlassCardHeader>
                <GlassCardTitle className="text-lg">9. Local Data &amp; Honest Limits</GlassCardTitle>
              </GlassCardHeader>
              <GlassCardContent className="space-y-3 text-sm text-muted-foreground">
                <p>
                  Your favorites, recently used tools, and preferences are stored only in
                  this browser (localStorage). They are never synced or sent to us. You can
                  clear them at any time from{" "}
                  <a href="/recent" className="text-primary underline">Recently Used</a>{" "}
                  or by clearing site data in your browser.
                </p>
                <p>
                  All tools process files entirely in your browser via JavaScript, Canvas,
                  Web Workers and Web Crypto — no upload, no account, no watermark. As of
                  December 2026, the previously server-side image tools were migrated to
                  browser-local Canvas processing and the upload endpoints were removed.
                </p>
                <p className="font-medium text-foreground">Honest limits:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Browsers limit memory per tab — very large files may fail; the tool will tell you.</li>
                  <li>Some formats (HEIC, encrypted PDFs) depend on what your browser can decode.</li>
                  <li>Offline OCR is not available; scanned PDFs cannot be turned into text.</li>
                  <li>Audio editing exports 16-bit WAV; speed changes also change pitch, and loudness normalization is approximate dBFS, not certified LUFS.</li>
                  <li>PDF redaction flattens the page to an image and verifies no text remains; signatures are visual stamps, not certified digital signatures. Password-protected PDFs are rejected and the workbench cannot add or remove PDF encryption. Form filling only works on interactive AcroForm fields.</li>
                  <li>Video editing needs WebCodecs (modern browsers) and large files may exhaust browser memory; extracted frame thumbnails are reduced-resolution JPEGs.</li>
                  <li>File Toolbox holds files in browser memory, cannot rename files in place (it creates copies), supports no ZIP64 or ZIP password decryption, and its AES-256 encryption has no password recovery.</li>
                  <li>The Dev Playground code preview runs in a sandboxed iframe with no access to this site; it still executes code in your browser, so only paste code you trust. Batch image processing is sequential and limited by browser memory.</li>
                  <li>The Universal Drop identifies file types and suggests tools — it does not automatically load the file into every tool.</li>
                </ul>
              </GlassCardContent>
            </GlassCard>

            <GlassCard>
              <GlassCardHeader>
                <GlassCardTitle className="text-lg">10. Contact</GlassCardTitle>
              </GlassCardHeader>
              <GlassCardContent className="space-y-2 text-sm text-muted-foreground">
                <p>
                  If you have any questions about this Privacy Policy, please contact us at{" "}
                  <a
                    href="mailto:privacy@craftisle.com"
                    className="text-primary underline"
                  >
                    privacy@craftisle.com
                  </a>.
                </p>
              </GlassCardContent>
            </GlassCard>
          </div>
        </div>
      </main>

      {/* Footer is inherited from (marketing)/layout */}
    </div>
  );
}
