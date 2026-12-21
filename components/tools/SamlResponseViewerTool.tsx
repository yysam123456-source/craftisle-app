"use client";

/** Decode a SAML response for inspection — explicitly NOT a validator. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { parseSaml } from "@/lib/tools-kit/xml-tools";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function SamlResponseViewerTool() {
  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const outcome = parseSaml(input);
    if (!outcome.ok) return outcome;
    const info = outcome.value;
    const lines = [
      "⚠️ This is a viewer, not a SAML validator. Signatures, time windows and replay are NOT checked.",
      "",
      `Status: ${info.status}`,
      `Issuer: ${info.issuer || "(not present)"}`,
      `Audience: ${info.audience || "(not present)"}`,
      `Recipient: ${info.recipient || "(not present)"}`,
      `NotBefore: ${info.notBefore || "(not present)"}`,
      `NotOnOrAfter: ${info.notOnOrAfter || "(not present)"}`,
      "",
      "Attributes:",
      ...(info.attributes.length > 0
        ? info.attributes.map((attribute) => `  ${attribute.name} = ${attribute.value}`)
        : ["  (no attributes found)"]),
      "",
      "# Decoded locally from the pasted Base64 or XML. No request was sent.",
    ];
    return ok(lines.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="Base64 SAML response or XML"
      outputLabel="Decoded fields"
      inputPlaceholder="PHNhbWxwOlJlc3BvbnNlIHhtbG5z…"
      onRun={run}
      runLabel="Decode"
      downloadName="saml-view.txt"
      footer={() => (
        <p>
          A displayed field is not a verified assertion. This page does not check the XML signature,
          certificate chain, audience, expiry or replay status, and it must never be used to make an
          authentication decision. No data is sent anywhere.
        </p>
      )}
    />
  );
}
