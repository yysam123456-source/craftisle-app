"use client";

/** Certificate chain analysis: link a bundle and report where it breaks. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { analyseChain, formatChain } from "@/lib/tools-kit/x509";
import { ok } from "@/lib/tools-kit/types";

export default function X509CertificateChainAnalyzerTool() {
  return (
    <DualTextShell
      inputLabel="Certificate bundle (one or more PEM blocks)"
      outputLabel="Chain analysis"
      inputPlaceholder={"-----BEGIN CERTIFICATE-----\n…leaf…\n-----END CERTIFICATE-----\n-----BEGIN CERTIFICATE-----\n…intermediate…\n-----END CERTIFICATE-----"}
      rows={16}
      runLabel="Analyse chain"
      downloadName="chain.txt"
      onRun={(input) => {
        const report = analyseChain(input);
        if (!report.ok) return report;
        return ok(formatChain(report.value));
      }}
      footer={
        <p className="text-xs text-muted-foreground">
          Certificates are linked by matching each issuer name to a subject in the bundle, and the leaf
          is the one nothing else issues. A missing root is reported rather than treated as an error —
          served bundles normally stop at an intermediate, and trust comes from the client store.
        </p>
      }
    />
  );
}
