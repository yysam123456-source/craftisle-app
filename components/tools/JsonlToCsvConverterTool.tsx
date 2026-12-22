"use client";

/** JSON Lines → CSV, header union in first-seen order. */

import { useState } from "react";
import { Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { JSONL_NOTES, jsonlToCsv } from "@/lib/tools-kit/jsonlines";

export default function JsonlToCsvConverterTool() {
  const [input, setInput] = useState("");
  const [csv, setCsv] = useState("");
  const [columns, setColumns] = useState<string[]>([]);
  const [rows, setRows] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const convert = () => {
    const result = jsonlToCsv(input);
    if (result.ok) {
      setCsv(result.value.csv);
      setColumns(result.value.columns);
      setRows(result.value.rows);
      setError(null);
    } else {
      setCsv("");
      setColumns([]);
      setRows(null);
      setError(result.issues[0].message);
    }
  };

  const copy = async () => {
    if (await copyText(csv)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="csv-input">JSON Lines in</Label>
          <Textarea
            id="csv-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={'{"id":1,"name":"a","tags":["x"]}\n{"id":2,"name":"b"}'}
            className="min-h-56 font-mono text-xs"
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="csv-output">CSV out</Label>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={copy} disabled={csv === ""}>
                <Copy className="mr-1.5 h-3.5 w-3.5" />
                {copied ? "Copied" : "Copy"}
              </Button>
              <Button variant="outline" size="sm" disabled={csv === ""} onClick={() => downloadText("data.csv", csv)}>
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Download
              </Button>
            </div>
          </div>
          <Textarea id="csv-output" readOnly value={csv} className="min-h-56 font-mono text-xs" />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button onClick={convert} disabled={input.trim() === ""}>
          Convert to CSV
        </Button>
        {rows !== null ? (
          <p className="text-sm text-muted-foreground">
            {rows} rows, {columns.length} columns
          </p>
        ) : null}
      </div>

      {error ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>
      ) : null}

      {columns.length > 0 ? (
        <p className="break-all text-xs text-muted-foreground">Columns: {columns.join(", ")}</p>
      ) : null}

      <ul className="space-y-1 text-xs text-muted-foreground">
        {JSONL_NOTES.map((note) => (
          <li key={note}>• {note}</li>
        ))}
      </ul>
    </div>
  );
}
