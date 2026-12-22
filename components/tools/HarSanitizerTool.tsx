"use client";

/** HAR sanitiser: strip credentials so a capture can be shared. */

import { useEffect, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { sanitiseHar } from "@/lib/tools-kit/har";
import { MAX_BYTES } from "@/lib/tools-kit/types";

function SanitisedView({ file }: { file: File }) {
  const [output, setOutput] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void file
      .text()
      .then((text) => {
        const outcome = sanitiseHar(text);
        if (cancelled) return;
        if (!outcome.ok) {
          setError(outcome.issues[0].message);
          return;
        }
        const { stats } = outcome.value;
        setOutput(outcome.value.text);
        setSummary(
          stats.total === 0
            ? "Nothing matched the redaction rules. Check that this is a HAR with request and response headers."
            : `Redacted ${stats.total} values: ${stats.headers} headers, ${stats.cookies} cookies, ${stats.query} query parameters, ${stats.bodies} bodies.`
        );
      })
      .catch(() => {
        if (!cancelled) setError("The file could not be read in this browser.");
      });
    return () => {
      cancelled = true;
    };
  }, [file]);

  if (error) return <p className="text-sm text-amber-700">{error}</p>;
  if (!output) return <p className="text-sm text-muted-foreground">Redacting the capture locally…</p>;
  return (
    <div className="space-y-3 rounded-xl border bg-card p-4">
      <p className="text-sm">{summary}</p>
      <pre className="max-h-72 overflow-auto rounded bg-muted p-3 text-xs">{output.slice(0, 4000)}{output.length > 4000 ? "\n…" : ""}</pre>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => { void copyText(output).then(() => setCopied(true)); }}>
          {copied ? "Copied" : "Copy HAR"}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => downloadText(output, "sanitised.har", "application/json")}>
          Download .har
        </Button>
      </div>
    </div>
  );
}

export default function HarSanitizerTool() {
  return (
    <div className="space-y-5">
      <FileDropShell
        accept=".har,.json,application/json"
        maxBytes={MAX_BYTES.csv}
        maxFiles={1}
        instructions="Drop a .har file. Authorisation and cookie headers, secret query parameters and credential-looking JSON fields are replaced with [redacted]."
        renderResult={(files) => (files[0] ? <SanitisedView key={files[0].name} file={files[0]} /> : null)}
      />
      <p className="text-sm text-muted-foreground">
        Redaction is pattern-based, not a guarantee: a secret hidden in an unusual header name or a
        base64 blob inside a body will survive. Review the file before posting it publicly.
      </p>
    </div>
  );
}
