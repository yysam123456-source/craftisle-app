"use client";

/** SRI hashes for local files and pasted text — WebCrypto digest only. */

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { AsyncToolRunner } from "@/components/tools/crypto/AsyncToolRunner";
import { copyText } from "@/lib/tools-kit/copy";
import { fmtBytes } from "@/lib/tools-kit/format";
import { sriHashes, type SriEntry } from "@/lib/tools-kit/password-kit";
import { MAX_BYTES, fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

interface SriReportProps {
  file: File;
}

function SriReport({ file }: SriReportProps) {
  const [entries, setEntries] = useState<SriEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setEntries([]);
    setError(null);
    void file
      .arrayBuffer()
      .then((buffer) => sriHashes(new Uint8Array(buffer)))
      .then((outcome) => {
        if (cancelled) return;
        if (!outcome.ok) setError(outcome.issues[0].message);
        else setEntries(outcome.value);
      })
      .catch(() => {
        if (!cancelled) setError("The file could not be read in this browser.");
      });
    return () => {
      cancelled = true;
    };
  }, [file]);

  const asText = entries
    .map((entry) => `${entry.algorithm}: ${entry.sri}`)
    .join("\n");

  return (
    <div className="space-y-3 rounded-xl border bg-card p-4" aria-live="polite">
      <p className="text-sm text-muted-foreground">
        {file.name} · {fmtBytes(file.size)} · read locally
      </p>
      {error ? <p className="text-sm text-amber-700">{error}</p> : null}
      {entries.length > 0 ? (
        <>
          <ul className="space-y-2">
            {entries.map((entry) => (
              <li key={entry.algorithm} className="space-y-1">
                <p className="text-xs font-semibold uppercase text-muted-foreground">{entry.algorithm}</p>
                <code className="block break-all rounded bg-muted px-2 py-1 text-xs">{entry.sri}</code>
              </li>
            ))}
          </ul>
          <pre className="overflow-x-auto rounded bg-muted p-3 text-xs">{`<script src="..." integrity="${entries[1].sri}" crossorigin="anonymous"></script>`}</pre>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              void copyText(asText).then(setCopied);
            }}
          >
            {copied ? "Copied" : "Copy all hashes"}
          </Button>
        </>
      ) : !error ? (
        <p className="text-sm text-muted-foreground">Hashing…</p>
      ) : null}
    </div>
  );
}

export default function SriHashGeneratorTool() {
  const hashText = async (text: string): Promise<ToolOutcome<string>> => {
    if (!text) return fail("Paste some text or choose a file above.");
    const outcome = await sriHashes(new TextEncoder().encode(text));
    if (!outcome.ok) return outcome;
    return ok(
      [
        ...outcome.value.map((entry) => `${entry.algorithm}: ${entry.sri}`),
        "",
        `<script src="..." integrity="${outcome.value[1].sri}" crossorigin="anonymous"></script>`,
        `<link rel="stylesheet" href="..." integrity="${outcome.value[1].sri}" crossorigin="anonymous">`,
      ].join("\n")
    );
  };

  return (
    <div className="space-y-8">
      <FileDropShell
        accept=".js,.css,.html,.htm,.svg,.json,.xml,.txt,.md,.woff,.woff2,.png,.jpg,.jpeg,.webp,.gif"
        maxBytes={MAX_BYTES.csv}
        maxFiles={10}
        multiple
        instructions="Pick a local copy of the script or stylesheet. Nothing is fetched from the network."
        renderResult={(files) => (
          <div className="space-y-4">
            {files.map((file, index) => (
              <SriReport key={`${file.name}-${file.size}-${index}`} file={file} />
            ))}
          </div>
        )}
      />

      <div className="border-t pt-6">
        <h2 className="mb-3 text-lg font-semibold">Or hash pasted text</h2>
        <AsyncToolRunner
          inputLabel="Exact file content"
          inputPlaceholder="Paste the exact bytes you plan to publish"
          outputLabel="SRI hashes and tags"
          onRun={hashText}
          runLabel="Compute SRI"
          downloadName="sri-hashes.txt"
          footnote={
            <p>
              SRI hashes cover the exact bytes you paste or select. This tool never fetches a URL —
              download the CDN file yourself and hash that copy. Crossorigin must match how the
              resource is served, or the browser will reject the match.
            </p>
          }
        />
      </div>
    </div>
  );
}
