"use client";

/** Subset planner: code points, CSS unicode-range and coverage — no binary. */

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Textarea } from "@/components/ui/textarea";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { parseSfnt, readCmap, subsetManifest, type SubsetManifest } from "@/lib/tools-kit/font-kit";
import { MAX_BYTES } from "@/lib/tools-kit/types";

interface PlanProps {
  file: File;
  text: string;
}

function SubsetPlan({ file, text }: PlanProps) {
  const [plan, setPlan] = useState<SubsetManifest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void file
      .arrayBuffer()
      .then((buffer) => parseSfnt(new Uint8Array(buffer)))
      .then((outcome) => {
        if (cancelled) return;
        if (!outcome.ok) {
          setError(outcome.issues[0].message);
          return;
        }
        const cmap = readCmap(outcome.value);
        if (!cmap.ok) {
          setError(cmap.issues[0].message);
          return;
        }
        const manifest = subsetManifest(text, cmap.value);
        if (!manifest.ok) {
          setError(manifest.issues[0].message);
          return;
        }
        setPlan(manifest.value);
      })
      .catch(() => {
        if (!cancelled) setError("The font could not be read in this browser.");
      });
    return () => {
      cancelled = true;
    };
  }, [file, text]);

  if (error) return <p className="text-sm text-amber-700">{error}</p>;
  if (!plan) return <p className="text-sm text-muted-foreground">Planning the subset locally…</p>;

  const report = [
    `Coverage: ${plan.coverage.toFixed(1)}%`,
    `Present code points: ${plan.codepoints.map((point) => `U+${point.toString(16).toUpperCase().padStart(4, "0")}`).join(", ")}`,
    `Missing code points: ${plan.missing.map((point) => `U+${point.toString(16).toUpperCase().padStart(4, "0")}`).join(", ") || "none"}`,
    "",
    plan.css,
  ].join("\n");

  return (
    <div className="space-y-3 rounded-xl border bg-card p-4">
      <p className="text-sm">Coverage <strong>{plan.coverage.toFixed(1)}%</strong> · {plan.codepoints.length} present · {plan.missing.length} missing</p>
      <pre className="max-h-72 overflow-auto rounded bg-muted p-3 text-xs">{report}</pre>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => { void copyText(report).then(setCopied); }}>
          {copied ? "Copied" : "Copy report"}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => downloadText(report, "subset-plan.txt")}>
          Download plan
        </Button>
      </div>
      <p className="text-sm text-amber-700">
        This is a subset planner, not a font encoder. It does not produce a subset font file — you need a
        font editor or server tool for that.
      </p>
    </div>
  );
}

export default function FontSubsetGeneratorTool() {
  const [text, setText] = useState("Craftisle 字体 123");
  return (
    <div className="space-y-5">
      <FileDropShell
        accept=".ttf,.otf,.woff,font/ttf,font/otf,font/woff"
        maxBytes={MAX_BYTES.image}
        instructions="Choose a TTF, OTF or WOFF1 font to plan a subset against."
        renderResult={(files) => <SubsetPlan key={`${files[0].name}-${files[0].size}`} file={files[0]} text={text} />}
      />
      <div className="space-y-1.5">
        <label htmlFor="fsg-text" className="block text-sm font-medium">Characters the subset must include</label>
        <Textarea id="fsg-text" value={text} rows={4} onChange={(event) => setText(event.target.value)} className="font-mono text-xs" />
      </div>
      <p className="text-sm text-muted-foreground">
        Only cmap formats 4 and 12 are read. WOFF2 is not supported. The CSS rule is a starting point:
        you still need to create the font file elsewhere.
      </p>
    </div>
  );
}
