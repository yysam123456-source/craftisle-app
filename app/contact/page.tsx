import {
  GlassCard,
  GlassCardContent,
  GlassCardDescription,
  GlassCardHeader,
  GlassCardTitle
} from "@/components/ui/glass-card";
import { Mail, MapPin, Globe, ExternalLink } from "lucide-react";
import { constructMetadata } from "@/lib/utils";
import { ContactForm } from "@/components/contact-form";

export const metadata = constructMetadata({
  title: "Contact",
  description:
    "Contact Craftisle about a broken tool, a directory listing, or a correction request. Human replies within two business days — no newsletter, no marketing list.",
  canonical: "https://craftisle.com/contact",
});

// 与页面可见 FAQ 一一对应（Google 要求结构化数据与可见内容一致）
const contactFaqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "How long does a reply take?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "We aim to answer within two business days. Bug reports with reproduction steps get priority over general suggestions.",
      },
    },
    {
      "@type": "Question",
      name: "Can I submit a tool or resource to the directory?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Yes — use the submit form at /directory/submit. Listings are free, reviewed by a human, and require a working URL plus a one-line description. Paid placement is optional and clearly labelled when used.",
      },
    },
    {
      "@type": "Question",
      name: "A tool is broken. What do you need from me?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Send the page URL, your browser and OS, and the step where it failed. If a file upload misbehaves, say the file type and approximate size.",
      },
    },
    {
      "@type": "Question",
      name: "Do you sell data or send marketing email?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "No. A message sent through the form is used only to reply to you. There is no newsletter, no list to join, and no sharing with third parties.",
      },
    },
    {
      "@type": "Question",
      name: "Can I request removal of a listing?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Yes. If you own a project listed here and want it removed or corrected, write from an address on the project's own domain and we will take it down or update it within two business days.",
      },
    },
  ],
};

export default function ContactPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(contactFaqJsonLd) }}
      />
      <main className="flex-1">
        <div className="container mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
          {/* Page header */}
          <div className="mb-10 text-center">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
              Contact Us
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">
              Have a suggestion, found a bug, or want to collaborate? We&apos;d love to hear from you.
            </p>
          </div>

          <div className="grid gap-8 md:grid-cols-3">
            {/* Contact form */}
            <div className="md:col-span-2">
              <GlassCard>
                <GlassCardHeader>
                  <GlassCardTitle>Send us a message</GlassCardTitle>
                  <GlassCardDescription>
                    We typically reply within 2 business days.
                  </GlassCardDescription>
                </GlassCardHeader>
                <GlassCardContent>
                  <ContactForm />
                </GlassCardContent>
              </GlassCard>
            </div>

            {/* Sidebar — contact info */}
            <div className="space-y-4">
              <GlassCard>
                <GlassCardHeader>
                  <GlassCardTitle className="text-base">Contact Information</GlassCardTitle>
                </GlassCardHeader>
                <GlassCardContent className="space-y-3 text-sm text-muted-foreground">
                  <div className="flex items-start gap-3">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <div>
                      <p className="font-medium text-foreground">General Inquiry</p>
                      <a
                        href="mailto:hello@craftisle.com"
                        className="hover:underline"
                      >
                        hello@craftisle.com
                      </a>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <div>
                      <p className="font-medium text-foreground">Privacy / DPO</p>
                      <a
                        href="mailto:privacy@craftisle.com"
                        className="hover:underline"
                      >
                        privacy@craftisle.com
                      </a>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <div>
                      <p className="font-medium text-foreground">Location</p>
                      <p>Operated remotely</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Globe className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <div>
                      <p className="font-medium text-foreground">Website</p>
                      <a
                        href="https://craftisle.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                      >
                        craftisle.com <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                </GlassCardContent>
              </GlassCard>

              <GlassCard>
                <GlassCardHeader>
                  <GlassCardTitle className="text-base">Report a Bug</GlassCardTitle>
                </GlassCardHeader>
                <GlassCardContent className="text-sm text-muted-foreground">
                  <p>
                    Found a broken tool? Email us directly at{" "}
                    <a
                      href="mailto:hello@craftisle.com?subject=Bug%20Report"
                      className="text-primary underline"
                    >
                      hello@craftisle.com
                    </a>{" "}
                    with steps to reproduce.
                  </p>
                </GlassCardContent>
              </GlassCard>
            </div>
          </div>

          {/* 2026-12-28：原页面正文仅 92 词，是全站最薄的公开页（质检与 AdSense
              都会按“低价值内容”看它）。补一组真实 FAQ，同时给出 FAQPage 结构化数据。 */}
          <section className="mt-12">
            <h2 className="text-2xl font-bold tracking-tight">Before you write to us</h2>
            <p className="mt-3 text-muted-foreground">
              Most questions we receive already have a self-serve answer. These five cover roughly
              nine out of ten messages.
            </p>

            <dl className="mt-6 space-y-6">
              <div>
                <dt className="font-semibold text-foreground">How long does a reply take?</dt>
                <dd className="mt-1 text-muted-foreground">
                  We aim to answer within two business days. Bug reports with reproduction steps get
                  priority over general suggestions, because they are actionable on the same day.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-foreground">Can I submit a tool or resource to the directory?</dt>
                <dd className="mt-1 text-muted-foreground">
                  Yes — use the{" "}
                  <a href="/directory/submit" className="text-primary underline">
                    submit form
                  </a>
                  . Listings are free, reviewed by a human, and require a working URL plus a one-line
                  description. Paid placement is optional and clearly labelled when used.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-foreground">A tool is broken. What do you need from me?</dt>
                <dd className="mt-1 text-muted-foreground">
                  Send the page URL, your browser and OS, and the step where it failed. If a file
                  upload misbehaves, say the file type and approximate size — most tools run entirely
                  in the browser, so file specifics are often what pins the bug down.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-foreground">Do you sell data or send marketing email?</dt>
                <dd className="mt-1 text-muted-foreground">
                  No. A message sent through this form is used only to reply to you. There is no
                  newsletter, no list to join, and no sharing with third parties. See the{" "}
                  <a href="/privacy" className="text-primary underline">
                    privacy policy
                  </a>{" "}
                  for the retention window.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-foreground">Can I request removal of a listing?</dt>
                <dd className="mt-1 text-muted-foreground">
                  Yes. If you own a project listed here and want it removed or corrected, write from
                  an address on the project&apos;s own domain and we will take it down or update it
                  within the same two-business-day window.
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </main>
    </div>
  );
}
