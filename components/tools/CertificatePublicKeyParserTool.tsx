"use client";

/** X.509 certificate reader: subject, issuer, validity, SAN, key and extensions. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { formatCertificate, parseCertificate } from "@/lib/tools-kit/x509";
import { ok } from "@/lib/tools-kit/types";

export default function CertificatePublicKeyParserTool() {
  return (
    <DualTextShell
      inputLabel="PEM or base64 certificate"
      outputLabel="Certificate fields"
      inputPlaceholder={"-----BEGIN CERTIFICATE-----\nMIID…\n-----END CERTIFICATE-----"}
      rows={14}
      runLabel="Read certificate"
      downloadName="certificate.txt"
      onRun={(input) => {
        const parsed = parseCertificate(input);
        if (!parsed.ok) return parsed;
        return ok(formatCertificate(parsed.value));
      }}
      footer={
        <p className="text-xs text-muted-foreground">
          The certificate is DER-decoded in this tab. Subject, issuer, validity, subjectAltName, key
          usage and CA constraints are read from the structure, so unusual extensions are ignored
          rather than misparsed.
        </p>
      }
    />
  );
}
