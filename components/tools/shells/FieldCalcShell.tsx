"use client";

/**
 * FieldCalcShell — the shared skeleton for "type a few numbers → read a result
 * table" tools (date & age, scientific calculator, colour converter, CSS
 * units, tip splitter, and the whole maths family that follows).
 *
 * Contract (see docs/INBROWSER-INTEGRATION-ARCH-2026-12-20.md §2.2):
 *   - it never renders an <h1> (the page layout already owns the heading)
 *   - it never imports lib/tools.ts
 *   - the result area is announced with aria-live="polite"
 *   - every failure is a readable English sentence, never an empty panel
 */

import { useMemo, useState, type ReactNode } from "react";
import { Copy, RotateCcw, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/tools-kit/copy";
import type { FieldSpec, ResultRow, ToolOutcome } from "@/lib/tools-kit/types";

export interface FieldCalcShellProps {
  /** Field definitions rendered above the result table. */
  fields: FieldSpec[];
  /** Starting values, keyed by field key. Missing keys start empty. */
  initialValues?: Record<string, string>;
  /** Pure computation. Called on every render with the current field values. */
  compute: (values: Record<string, string>) => ToolOutcome<ResultRow[]>;
  /** Optional label for the live result region. */
  resultLabel?: string;
  /** Optional extra visual rendered above the result table (colour swatch, hint). */
  preview?: (values: Record<string, string>) => ReactNode;
  /**
   * Optional note rendered under the result table. A function receives the
   * current field values and result rows, which is how the "steps" tools
   * (long division, quadratic, …) render their working below the table.
   */
  footnote?: ReactNode | ((values: Record<string, string>, rows: ResultRow[]) => ReactNode);
  /** Label of the reset button. */
  resetLabel?: string;
}

/** Collapse a values record into a plain string for the copy button. */
function rowsToText(rows: ResultRow[]): string {
  return rows.map((row) => `${row.label}: ${row.value}`).join("\n");
}

export function FieldCalcShell({
  fields,
  initialValues,
  compute,
  resultLabel = "Result",
  preview,
  footnote,
  resetLabel = "Reset",
}: FieldCalcShellProps) {
  const defaults = useMemo(() => {
    const out: Record<string, string> = {};
    for (const field of fields) {
      if (field.kind === "select") {
        out[field.key] = field.options[0]?.value ?? "";
      } else {
        out[field.key] = "";
      }
      if (initialValues && field.key in initialValues) {
        out[field.key] = initialValues[field.key];
      }
    }
    return out;
  }, [fields, initialValues]);

  const [values, setValues] = useState<Record<string, string>>(defaults);
  const [copied, setCopied] = useState(false);

  const outcome = compute(values);
  const rows = outcome.ok ? outcome.value : [];
  const issues = outcome.ok ? [] : outcome.issues;

  const update = (key: string, next: string) => {
    setCopied(false);
    setValues((prev) => ({ ...prev, [key]: next }));
  };

  const reset = () => {
    setCopied(false);
    setValues(defaults);
  };

  const handleCopy = async () => {
    const okCopy = await copyText(rowsToText(rows));
    setCopied(okCopy);
  };

  return (
    <div className="space-y-6">
      {/* ── Inputs ─────────────────────────────────────────────────────── */}
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((field) => {
          const id = `fcs-${field.key}`;
          return (
            <div key={field.key} className="space-y-1.5">
              <label
                htmlFor={id}
                className="block text-sm font-medium text-foreground"
              >
                {field.label}
              </label>
              {field.kind === "select" ? (
                <select
                  id={id}
                  value={values[field.key] ?? ""}
                  onChange={(event) => update(field.key, event.target.value)}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  {field.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id={id}
                  type={field.kind === "text" ? "text" : field.kind}
                  inputMode={field.kind === "number" ? "decimal" : undefined}
                  value={values[field.key] ?? ""}
                  placeholder={field.placeholder}
                  min={field.min}
                  max={field.max}
                  step={field.step}
                  onChange={(event) => update(field.key, event.target.value)}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                />
              )}
              {field.hint && (
                <p className="text-xs text-muted-foreground">{field.hint}</p>
              )}
            </div>
          );
        })}
      </div>

      {/* ── Optional visual (colour swatch and friends) ─────────────────── */}
      {preview ? <div>{preview(values)}</div> : null}

      {/* ── Output ─────────────────────────────────────────────────────── */}
      <div
        className="rounded-xl border bg-card p-4"
        aria-live="polite"
        aria-label={resultLabel}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {resultLabel}
          </h2>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopy}
              disabled={rows.length === 0}
            >
              {copied ? (
                <>
                  <Check className="mr-1 h-3.5 w-3.5" /> Copied
                </>
              ) : (
                <>
                  <Copy className="mr-1 h-3.5 w-3.5" /> Copy
                </>
              )}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={reset}>
              <RotateCcw className="mr-1 h-3.5 w-3.5" /> {resetLabel}
            </Button>
          </div>
        </div>

        {issues.length > 0 ? (
          <ul className="space-y-1.5">
            {issues.map((issue, index) => (
              <li
                key={index}
                className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
              >
                {issue.message}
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
                  {row.hint && (
                    <span className="ml-1 text-xs text-muted-foreground/80">
                      ({row.hint})
                    </span>
                  )}
                </dt>
                <dd className="font-mono text-sm font-medium text-foreground">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">
            Fill in the fields above to see the result.
          </p>
        )}
      </div>

      {footnote ? (
        <div className="text-xs text-muted-foreground">
          {typeof footnote === "function" ? footnote(values, rows) : footnote}
        </div>
      ) : null}
    </div>
  );
}
