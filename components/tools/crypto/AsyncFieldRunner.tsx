"use client";

/**
 * FieldCalc-style runner for the asynchronous B4 derivation tools.
 *
 * FieldCalcShell is intentionally synchronous (`compute` runs during render),
 * but WebCrypto PBKDF2 and noble's scrypt are promise-based. This twin keeps
 * the same field/result layout and the same honest issue rendering while only
 * calculating when the user presses the button. It lives in a subdirectory so
 * audit:pages does not mistake it for an unregistered tool component.
 */

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/tools-kit/copy";
import type { ResultRow, ToolOutcome } from "@/lib/tools-kit/types";

export interface AsyncField {
  key: string;
  label: string;
  kind: "number" | "text" | "password" | "select";
  placeholder?: string;
  hint?: string;
  min?: number;
  max?: number;
  step?: number;
  options?: { value: string; label: string }[];
}

export interface AsyncFieldRunnerProps {
  fields: AsyncField[];
  initialValues?: Record<string, string>;
  compute: (values: Record<string, string>) => Promise<ToolOutcome<ResultRow[]>>;
  /**
   * Extra controls shown under the fields (random salt, presets…). A function
   * receives the same setter used by the fields so actions can update values
   * without reaching into the DOM.
   */
  actions?: ReactNode | ((set: (key: string, value: string) => void) => ReactNode);
  resultLabel?: string;
  runLabel?: string;
  /** Honest boundary note shown under the result. */
  footnote?: ReactNode;
}

export function AsyncFieldRunner({
  fields,
  initialValues,
  compute,
  actions,
  resultLabel = "Result",
  runLabel = "Derive key",
  footnote,
}: AsyncFieldRunnerProps) {
  const defaults: Record<string, string> = {};
  for (const field of fields) {
    defaults[field.key] = initialValues?.[field.key] ?? field.options?.[0]?.value ?? "";
  }

  const [values, setValues] = useState<Record<string, string>>(defaults);
  const [rows, setRows] = useState<ResultRow[]>([]);
  const [issues, setIssues] = useState<string[]>([]);
  const [status, setStatus] = useState<"idle" | "running" | "done" | "error">("idle");
  const [copied, setCopied] = useState(false);

  const update = (key: string, value: string) => {
    setCopied(false);
    setValues((previous) => ({ ...previous, [key]: value }));
  };

  const actionsNode = typeof actions === "function" ? actions(update) : actions;

  const run = async () => {
    setStatus("running");
    setIssues([]);
    setCopied(false);
    const outcome = await compute(values);
    if (!outcome.ok) {
      setRows([]);
      setIssues(outcome.issues.map((issue) => issue.message));
      setStatus("error");
      return;
    }
    setRows(outcome.value);
    setStatus("done");
  };

  const copy = async () => {
    setCopied(await copyText(rows.map((row) => `${row.label}: ${row.value}`).join("\n")));
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((field) => {
          const id = `afr-${field.key}`;
          return (
            <div key={field.key} className="space-y-1.5">
              <label htmlFor={id} className="block text-sm font-medium text-foreground">
                {field.label}
              </label>
              {field.kind === "select" ? (
                <select
                  id={id}
                  value={values[field.key] ?? ""}
                  onChange={(event) => update(field.key, event.target.value)}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {(field.options ?? []).map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id={id}
                  type={field.kind === "number" ? "number" : field.kind}
                  inputMode={field.kind === "number" ? "decimal" : undefined}
                  value={values[field.key] ?? ""}
                  placeholder={field.placeholder}
                  min={field.min}
                  max={field.max}
                  step={field.step}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(event) => update(field.key, event.target.value)}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                />
              )}
              {field.hint ? <p className="text-xs text-muted-foreground">{field.hint}</p> : null}
            </div>
          );
        })}
      </div>

      {actionsNode ? <div className="flex flex-wrap items-center gap-2">{actionsNode}</div> : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" onClick={() => void run()} disabled={status === "running"}>
          {status === "running" ? "Working…" : runLabel}
        </Button>
        <Button type="button" variant="outline" onClick={() => void copy()} disabled={rows.length === 0}>
          {copied ? "Copied" : "Copy result"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setValues(defaults);
            setRows([]);
            setIssues([]);
            setStatus("idle");
            setCopied(false);
          }}
        >
          Reset
        </Button>
      </div>

      <div className="rounded-xl border bg-card p-4" aria-live="polite">
        {issues.length > 0 ? (
          <ul className="space-y-1.5">
            {issues.map((issue, index) => (
              <li
                key={index}
                className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
              >
                {issue}
              </li>
            ))}
          </ul>
        ) : rows.length > 0 ? (
          <dl className="divide-y">
            {rows.map((row, index) => (
              <div
                key={`${row.label}-${index}`}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2"
              >
                <dt className="text-sm text-muted-foreground">
                  {row.label}
                  {row.hint ? (
                    <span className="ml-1 text-xs text-muted-foreground/80">({row.hint})</span>
                  ) : null}
                </dt>
                <dd className="break-all font-mono text-sm font-medium">{row.value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">
            {status === "running"
              ? "Deriving — this can take a moment in the browser…"
              : `Fill in the fields and press ${runLabel} to see the ${resultLabel.toLowerCase()}.`}
          </p>
        )}
      </div>

      {footnote ? <div className="text-sm text-muted-foreground">{footnote}</div> : null}
    </div>
  );
}
