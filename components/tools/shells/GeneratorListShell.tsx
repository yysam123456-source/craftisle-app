"use client";

/**
 * GeneratorListShell — the shared skeleton for "pick a few options → get a list
 * of values" tools (ISBN/UPC/VIN generators, postal codes, coordinates, dates,
 * seeded CSV samplers).
 *
 * Same contract as the other shells: it never renders an <h1>, it never imports
 * lib/tools.ts, the result region is announced with aria-live="polite", and a
 * failure is a readable sentence rather than an empty panel.
 *
 * The list is recomputed on every render from the current field values, and
 * every generator behind it is seeded, so the output is stable until the user
 * changes a field or presses "New seed".
 */

import { useState, type ReactNode } from "react";
import { Copy, Download, Check, RotateCcw, Dices } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import type { FieldSpec, ToolOutcome } from "@/lib/tools-kit/types";

export interface GeneratorListShellProps {
  /** Option fields rendered above the output. */
  fields: FieldSpec[];
  initialValues?: Record<string, string>;
  /** Pure generator: field values → list of lines. */
  compute: (values: Record<string, string>) => ToolOutcome<string[]>;
  /** Key of the numeric field that holds the seed (enables the "New seed" button). */
  seedKey?: string;
  /** Label over the output list. */
  resultLabel?: string;
  /** Extra content under the list (counters, notes). */
  footer?: ReactNode | ((values: Record<string, string>, lines: string[]) => ReactNode);
  /** File name for the download button. */
  downloadName?: string;
  runLabel?: string;
}

function randomSeed(): string {
  return String(Math.floor(Math.random() * 1_000_000) + 1);
}

export function GeneratorListShell({
  fields,
  initialValues,
  compute,
  seedKey = "seed",
  resultLabel = "Generated values",
  footer,
  downloadName = "generated.txt",
  runLabel = "Generate",
}: GeneratorListShellProps) {
  const defaults: Record<string, string> = {};
  for (const field of fields) {
    if (field.kind === "select") defaults[field.key] = field.options[0]?.value ?? "";
    else defaults[field.key] = seedKey === field.key ? randomSeed() : "";
  }
  const [values, setValues] = useState<Record<string, string>>({ ...defaults, ...initialValues });
  const [copied, setCopied] = useState(false);

  const outcome = compute(values);
  const lines = outcome.ok ? outcome.value : [];
  const text = lines.join("\n");

  const set = (key: string, value: string) => setValues((prev) => ({ ...prev, [key]: value }));

  const handleCopy = async () => {
    if (!text) return;
    setCopied(await copyText(text));
  };

  const handleDownload = () => {
    if (!text) return;
    downloadText(downloadName, text, "text/plain;charset=utf-8");
  };

  const reset = () => {
    const next: Record<string, string> = {};
    for (const field of fields) {
      next[field.key] = seedKey === field.key ? randomSeed() : (defaults[field.key] ?? "");
    }
    setValues(next);
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {fields.map((field) => (
          <div key={field.key} className="space-y-1.5">
            <Label htmlFor={`gen-${field.key}`} className="text-sm font-medium">
              {field.label}
            </Label>
            {field.kind === "select" ? (
              <select
                id={`gen-${field.key}`}
                value={values[field.key] ?? ""}
                onChange={(event) => set(field.key, event.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {field.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ) : (
              <Input
                id={`gen-${field.key}`}
                type={field.kind === "number" ? "number" : field.kind === "date" ? "date" : "text"}
                value={values[field.key] ?? ""}
                placeholder={field.placeholder}
                min={field.min}
                max={field.max}
                step={field.step}
                onChange={(event) => set(field.key, event.target.value)}
              />
            )}
            {field.hint ? <p className="text-xs text-muted-foreground">{field.hint}</p> : null}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={handleCopy} disabled={!text} className="gap-1.5">
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "Copied" : "Copy list"}
        </Button>
        <Button variant="outline" onClick={handleDownload} disabled={!text} className="gap-1.5">
          <Download className="h-4 w-4" /> Download
        </Button>
        <Button variant="outline" onClick={() => set(seedKey, randomSeed())} className="gap-1.5">
          <Dices className="h-4 w-4" /> New seed
        </Button>
        <Button variant="ghost" onClick={reset} className="gap-1.5">
          <RotateCcw className="h-4 w-4" /> Reset
        </Button>
      </div>

      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-3">
          <Label htmlFor="gen-output" className="text-sm font-medium">
            {resultLabel}
          </Label>
          <span className="text-xs text-muted-foreground">
            {outcome.ok ? `${lines.length} line${lines.length === 1 ? "" : "s"}` : "—"}
          </span>
        </div>
        {outcome.ok ? (
          <textarea
            id="gen-output"
            readOnly
            value={text}
            rows={Math.min(Math.max(lines.length, 4), 16)}
            aria-live="polite"
            spellCheck={false}
            className="w-full resize-y rounded-md border border-input bg-muted/40 p-3 font-mono text-sm shadow-sm"
          />
        ) : (
          <ul aria-live="polite" className="space-y-1 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
            {outcome.issues.map((issue, index) => (
              <li key={`${issue.message}-${index}`}>
                <span className="font-medium">{issue.message}</span>
                {issue.path ? <span className="text-muted-foreground"> ({issue.path})</span> : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      {footer
        ? (typeof footer === "function" ? footer(values, lines) : footer)
        : null}

      <p className="text-xs text-muted-foreground">
        {runLabel} runs locally in this tab. Nothing is uploaded, and the same seed always reproduces the same list.
      </p>
    </div>
  );
}
