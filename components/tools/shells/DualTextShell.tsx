"use client";

/**
 * DualTextShell — the shared skeleton for "paste text on the left, get text on
 * the right" tools (subtitle converter, JSON schema validator, JSON→TS/Zod,
 * JSON-LD generator, UTM builder, encoding converter, JSON repair, email
 * validator).
 *
 * The shell owns: the input textarea, the option slot, the Run button, the
 * read-only output area with Copy / Download / Clear, and the issue list.
 * The tool passes `onRun` plus whatever option controls it needs.
 */

import { useRef, useState, type ReactNode } from "react";
import { Copy, Download, Check, Play, Eraser } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import type { ToolOutcome } from "@/lib/tools-kit/types";

export interface DualTextShellProps {
  /** Label for the input textarea. */
  inputLabel?: string;
  /** Label for the output textarea. */
  outputLabel?: string;
  inputPlaceholder?: string;
  /** Initial content of the input textarea. */
  initialInput?: string;
  /** Option controls rendered between the input and the buttons. */
  options?: ReactNode;
  /** Pure transform: input text → output text. */
  onRun: (input: string) => ToolOutcome<string>;
  /** Run button label. */
  runLabel?: string;
  /** File name used by the Download button. */
  downloadName?: string;
  /** MIME type used by the Download button. */
  downloadMime?: string;
  /** Minimum visible rows for the two textareas. */
  rows?: number;
  /** Hide the Download button (for tiny single-value outputs). */
  hideDownload?: boolean;
  /** Extra content rendered under the output (statistics, candidate list…). */
  footer?: ReactNode | ((output: string) => ReactNode);
  /** Content derived from the live input (a fix log, diagnostics, counters). */
  derive?: (input: string) => ReactNode;
}

export function DualTextShell({
  inputLabel = "Input",
  outputLabel = "Output",
  inputPlaceholder = "Paste or type here…",
  initialInput = "",
  options,
  onRun,
  runLabel = "Convert",
  downloadName = "output.txt",
  downloadMime = "text/plain;charset=utf-8",
  rows = 12,
  hideDownload = false,
  footer,
  derive,
}: DualTextShellProps) {
  const [input, setInput] = useState(initialInput);
  const [copied, setCopied] = useState(false);
  const [ran, setRan] = useState(false);
  const outputRef = useRef<HTMLTextAreaElement | null>(null);

  // The transform is pure and cheap for every tool in this family, so it is
  // evaluated on each render instead of being debounced behind a timer.
  const outcome = onRun(input);
  const output = outcome.ok ? outcome.value : "";
  const issues = outcome.ok ? [] : outcome.issues;
  const showEmptyHint = input.trim() === "" && !ran;

  const handleCopy = async () => {
    const okCopy = await copyText(output);
    setCopied(okCopy);
  };

  const clearAll = () => {
    setInput("");
    setCopied(false);
    setRan(false);
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-2">
        {/* ── Input column ─────────────────────────────────────────────── */}
        <div className="space-y-2">
          <label
            htmlFor="dts-input"
            className="block text-sm font-medium text-foreground"
          >
            {inputLabel}
          </label>
          <Textarea
            id="dts-input"
            value={input}
            rows={rows}
            spellCheck={false}
            placeholder={inputPlaceholder}
            onChange={(event) => {
              setCopied(false);
              setInput(event.target.value);
            }}
            className="font-mono text-xs leading-relaxed min-h-[220px]"
          />
        </div>

        {/* ── Output column ────────────────────────────────────────────── */}
        <div className="space-y-2">
          <label
            htmlFor="dts-output"
            className="block text-sm font-medium text-foreground"
          >
            {outputLabel}
          </label>
          <Textarea
            id="dts-output"
            ref={outputRef}
            value={output}
            rows={rows}
            readOnly
            spellCheck={false}
            placeholder={
              showEmptyHint ? "Result appears here." : "No output yet."
            }
            className="font-mono text-xs leading-relaxed bg-muted/40 min-h-[220px]"
          />
        </div>
      </div>

      {options ? (
        <div className="space-y-3 rounded-xl border bg-muted/20 p-3">{options}</div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          onClick={() => {
            setRan(true);
            // The transform is live; the button's job is to move focus to the
            // result so keyboard and screen-reader users land on the output.
            outputRef.current?.focus();
          }}
        >
          <Play className="mr-1 h-3.5 w-3.5" /> {runLabel}
        </Button>
        <Button type="button" variant="outline" onClick={handleCopy} disabled={!output}>
          {copied ? (
            <>
              <Check className="mr-1 h-3.5 w-3.5" /> Copied
            </>
          ) : (
            <>
              <Copy className="mr-1 h-3.5 w-3.5" /> Copy output
            </>
          )}
        </Button>
        {!hideDownload && (
          <Button
            type="button"
            variant="outline"
            onClick={() => downloadText(output, downloadName, downloadMime)}
            disabled={!output}
          >
            <Download className="mr-1 h-3.5 w-3.5" /> Download
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={clearAll}>
          <Eraser className="mr-1 h-3.5 w-3.5" /> Clear
        </Button>
      </div>

      {/* ── Issues / status ─────────────────────────────────────────────── */}
      <div aria-live="polite" className="space-y-2">
        {issues.length > 0 && (
          <ul className="space-y-1.5">
            {issues.map((issue, index) => (
              <li
                key={index}
                className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
              >
                {issue.path && (
                  <span className="mr-1 font-mono text-xs">{issue.path}:</span>
                )}
                {issue.message}
              </li>
            ))}
          </ul>
        )}
        {issues.length === 0 && output === "" && input.trim() !== "" && (
          <p className="text-sm text-muted-foreground">
            Nothing to convert — check the input above.
          </p>
        )}
      </div>

      {derive ? <div>{derive(input)}</div> : null}

      {footer ? (
        <div>{typeof footer === "function" ? footer(output) : footer}</div>
      ) : null}
    </div>
  );
}
