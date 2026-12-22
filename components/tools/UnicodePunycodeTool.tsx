"use client";

/** Unicode ↔ Punycode (IDN) converter — shows the xn-- form of every label. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { domainToAscii, domainToUnicode } from "@/lib/tools-kit/punycode";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function UnicodePunycodeTool() {
  const run = (input: string): ToolOutcome<string> => {
    const domains = input.split(/[\s,]+/).map((token) => token.trim()).filter(Boolean);
    if (domains.length === 0) return fail("Type at least one domain name.");

    const out: string[] = [];
    for (const domain of domains) {
      try {
        const ascii = domainToAscii(domain);
        const unicode = domainToUnicode(domain);
        out.push(`# ${domain}`);
        out.push(`ASCII     ${ascii}`);
        out.push(`Unicode   ${unicode}`);
        const labels = domain.replace(/\.$/, "").split(".");
        const converted = labels.filter(
          (label) => /[^\x20-\x7e]/.test(label) || label.toLowerCase().startsWith("xn--")
        );
        out.push(`labels    ${labels.length} total, ${converted.length} converted`);
        if (converted.length) {
          const pairs = converted.map((label) =>
            label.toLowerCase().startsWith("xn--")
              ? `${domainToUnicode(label)}=${label.toLowerCase()}`
              : `${label}=${domainToAscii(label)}`
          );
          out.push(`mapping   ${pairs.join(", ")}`);
        }
        out.push("");
      } catch (error) {
        return fail(`"${domain}" could not be converted: ${(error as Error).message}`, domain);
      }
    }
    return ok(out.join("\n").trimEnd());
  };

  return (
    <DualTextShell
      inputLabel="Domains"
      outputLabel="ASCII and Unicode forms"
      inputPlaceholder={"münchen.de\n例え.jp\nxn--mnchen-3ya.de"}
      onRun={run}
      runLabel="Convert"
      downloadName="idn.txt"
      rows={4}
      footer={() => (
        <p>
          Internationalised domain names travel over DNS as ASCII: each non-ASCII label is encoded with Punycode and
          prefixed <span className="font-mono">xn--</span>, per RFC 3492 as applied to host names by RFC 5891. Conversion
          runs label by label, so <span className="font-mono">münchen.example</span> becomes{" "}
          <span className="font-mono">xn--mnchen-3ya.example</span> while ASCII-only labels stay untouched. Two domains that
          look identical in Unicode but differ in code point order are kept apart on purpose — this is a converter, not a
          homograph detector, so check the ASCII column before trusting a lookalike. Everything runs in your browser and no
          DNS query is made.
        </p>
      )}
    />
  );
}
