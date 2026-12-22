"use client";

/** Shared two-pane converter for JSON / TOML / YAML. */

import { useState } from "react";
import { ArrowRight, Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { DATA_CONVERT_NOTES, convertData, type DataFormat } from "@/lib/tools-kit/data-convert";

const LABELS: Record<DataFormat, string> = { json: "JSON", toml: "TOML", yaml: "YAML", jsonl: "JSON Lines" };
const PLACEHOLDERS: Record<DataFormat, string> = {
  json: '{\n  "title": "example",\n  "tags": ["a", "b"],\n  "server": { "port": 8080 }\n}',
  toml: 'title = "example"\ntags = ["a", "b"]\n\n[server]\nport = 8080\n',
  yaml: "title: example\ntags:\n  - a\n  - b\nserver:\n  port: 8080\n",
  jsonl: '{"id":1,"name":"a"}\n{"id":2,"name":"b"}',
};

export default function DataConverterTool({ from, to }: { from: DataFormat; to: DataFormat }) {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [dropped, setDropped] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  const convert = () => {
    const result = convertData(from, to, input);
    if (result.ok) {
      setOutput(result.value.output);
      setDropped(result.value.droppedNulls);
      setError(null);
    } else {
      setOutput("");
      setDropped([]);
      setError(result.issues[0].message);
    }
  };

  const copy = async () => {
    if (await copyText(output)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-[1fr_auto_1fr] lg:items-center">
        <div className="space-y-1.5">
          <Label htmlFor="convert-input">{LABELS[from]} in</Label>
          <Textarea
            id="convert-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={PLACEHOLDERS[from]}
            className="min-h-56 font-mono text-xs"
          />
        </div>
        <div className="hidden justify-center lg:flex">
          <ArrowRight className="h-5 w-5 text-muted-foreground" />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="convert-output">{LABELS[to]} out</Label>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={copy} disabled={output === ""}>
                <Copy className="mr-1.5 h-3.5 w-3.5" />
                {copied ? "Copied" : "Copy"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={output === ""}
                onClick={() => downloadText(`converted.${to === "jsonl" ? "jsonl" : to}`, output)}
              >
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Download
              </Button>
            </div>
          </div>
          <Textarea id="convert-output" readOnly value={output} className="min-h-56 font-mono text-xs" />
        </div>
      </div>

      <Button onClick={convert} disabled={input.trim() === ""}>
        Convert {LABELS[from]} to {LABELS[to]}
      </Button>

      {error ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>
      ) : null}

      {dropped.length > 0 ? (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-4 text-sm">
          <p className="font-medium">TOML has no null, so these keys were dropped:</p>
          <p className="mt-1 font-mono text-xs">{dropped.join(", ")}</p>
        </div>
      ) : null}

      <ul className="space-y-1 text-xs text-muted-foreground">
        {DATA_CONVERT_NOTES.map((note) => (
          <li key={note}>• {note}</li>
        ))}
      </ul>
    </div>
  );
}
