"use client";

/** JSON ↔ JSON Lines, one direction at a time. */

import { useState } from "react";
import { Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { JSONL_NOTES, parseJsonl, toJsonl } from "@/lib/tools-kit/jsonlines";

type Direction = "json-to-jsonl" | "jsonl-to-json";

export default function JsonJsonlConverterTool() {
  const [direction, setDirection] = useState<Direction>("json-to-jsonl");
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const convert = () => {
    setError(null);
    setCount(null);
    if (direction === "json-to-jsonl") {
      let parsed: unknown;
      try {
        parsed = JSON.parse(input);
      } catch (parseError) {
        setOutput("");
        setError(`Not valid JSON: ${(parseError as Error).message}`);
        return;
      }
      const rows = toJsonl(parsed);
      if (!rows.ok) {
        setOutput("");
        setError(rows.issues[0].message);
        return;
      }
      setOutput(rows.value);
      setCount(rows.value === "" ? 0 : rows.value.split("\n").length);
      return;
    }

    const parsed = parseJsonl(input);
    if (!parsed.ok) {
      setOutput("");
      setError(parsed.issues[0].message);
      return;
    }
    setOutput(`${JSON.stringify(parsed.value.rows, null, 2)}\n`);
    setCount(parsed.value.total);
  };

  const copy = async () => {
    if (await copyText(output)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }
  };

  const placeholder =
    direction === "json-to-jsonl"
      ? '[\n  { "id": 1, "name": "a" },\n  { "id": 2, "name": "b" }\n]'
      : '{"id":1,"name":"a"}\n{"id":2,"name":"b"}';

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <Label htmlFor="jsonl-direction">Direction</Label>
        <select
          id="jsonl-direction"
          value={direction}
          onChange={(event) => setDirection(event.target.value as Direction)}
          className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:w-72"
        >
          <option value="json-to-jsonl">JSON array → JSON Lines</option>
          <option value="jsonl-to-json">JSON Lines → JSON array</option>
        </select>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="jsonl-input">Input</Label>
          <Textarea
            id="jsonl-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={placeholder}
            className="min-h-56 font-mono text-xs"
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="jsonl-output">Output</Label>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={copy} disabled={output === ""}>
                <Copy className="mr-1.5 h-3.5 w-3.5" />
                {copied ? "Copied" : "Copy"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={output === ""}
                onClick={() =>
                  downloadText(direction === "json-to-jsonl" ? "data.jsonl" : "data.json", output)
                }
              >
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Download
              </Button>
            </div>
          </div>
          <Textarea id="jsonl-output" readOnly value={output} className="min-h-56 font-mono text-xs" />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button onClick={convert} disabled={input.trim() === ""}>
          Convert
        </Button>
        {count !== null ? <p className="text-sm text-muted-foreground">{count} records</p> : null}
      </div>

      {error ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>
      ) : null}

      <ul className="space-y-1 text-xs text-muted-foreground">
        {JSONL_NOTES.map((note) => (
          <li key={note}>• {note}</li>
        ))}
      </ul>
    </div>
  );
}
