"use client";

/**
 * Async twin of DualTextShell for the B4 key-derivation tools.
 *
 * Lives in a subdirectory on purpose: audit:pages only lists
 * components/tools/*.tsx, so a shared component at the top level would be
 * reported as an unregistered tool component.
 *
 * The run is explicitly user-triggered (a button), never fired on mount — a
 * 100 ms+ derivation on every keystroke would be a terrible UX.
 */

import { useCallback, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import type { ToolOutcome } from "@/lib/tools-kit/types";

export interface AsyncToolRunnerProps {
  inputLabel: string;
  inputPlaceholder?: string;
  outputLabel?: string;
  /** Input type: password hides the value while typing. */
  inputType?: "text" | "password";
  /** Controls rendered between the two boxes (parameter fields, file picker). */
  controls?: ReactNode;
  /** Called only on button press; must not have side effects during render. */
  onRun: (input: string) => Promise<ToolOutcome<string>>;
  runLabel?: string;
  downloadName?: string;
  /** Text below the boxes — use it for the honest boundary of the tool. */
  footnote?: ReactNode;
  /** Input is a secret and should not be shown in the output. */
  warnSecret?: boolean;
}

export function AsyncToolRunner({
  inputLabel,
  inputPlaceholder,
  outputLabel = "Result",
  inputType = "text",
  controls,
  onRun,
  runLabel = "Run",
  downloadName,
  footnote,
  warnSecret = false,
}: AsyncToolRunnerProps) {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "running" | "done" | "error">("idle");
  const [copied, setCopied] = useState(false);

  const run = useCallback(async () => {
    setStatus("running");
    setMessage(null);
    setCopied(false);
    const outcome = await onRun(input);
    if (!outcome.ok) {
      setStatus("error");
      setMessage(outcome.issues[0].message);
      setOutput("");
      return;
    }
    setOutput(outcome.value);
    setStatus("done");
  }, [input, onRun]);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="atr-input" className="block text-sm font-medium">
            {inputLabel}
          </label>
          {inputType === "password" ? (
            <input
              id="atr-input"
              type="password"
              value={input}
              autoComplete="off"
              spellCheck={false}
              placeholder={inputPlaceholder}
              onChange={(event) => {
                setInput(event.target.value);
                setCopied(false);
              }}
              className="h-10 w-full rounded-md border border-input bg-background px-3 font-mono text-xs"
            />
          ) : (
            <Textarea
              id="atr-input"
              value={input}
              rows={6}
              spellCheck={false}
              placeholder={inputPlaceholder}
              onChange={(event) => {
                setInput(event.target.value);
                setCopied(false);
              }}
              className="font-mono text-xs leading-relaxed min-h-[140px]"
            />
          )}
        </div>
        <div className="space-y-1.5">
          <label htmlFor="atr-output" className="block text-sm font-medium">
            {outputLabel}
          </label>
          <Textarea
            id="atr-output"
            value={output}
            rows={6}
            readOnly
            spellCheck={false}
            placeholder={status === "running" ? "Working…" : "Result appears here."}
            className="font-mono text-xs leading-relaxed bg-muted/40 min-h-[140px]"
          />
        </div>
      </div>

      {controls ? (
        <div className="space-y-3 rounded-xl border bg-muted/20 p-3">{controls}</div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" onClick={() => void run()} disabled={status === "running"}>
          {status === "running" ? "Working…" : runLabel}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={async () => setCopied(await copyText(output))}
          disabled={!output}
        >
          {copied ? "Copied" : "Copy result"}
        </Button>
        {downloadName && (
          <Button
            type="button"
            variant="outline"
            onClick={() => downloadText(output, downloadName, "text/plain;charset=utf-8")}
            disabled={!output}
          >
            Download
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setInput("");
            setOutput("");
            setMessage(null);
            setStatus("idle");
          }}
        >
          Clear
        </Button>
      </div>

      <div aria-live="polite" className="space-y-2">
        {message && (
          <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            {message}
          </p>
        )}
        {status === "idle" && (
          <p className="text-sm text-muted-foreground">
            {warnSecret
              ? "Nothing is calculated until you press the button. Your password is never sent anywhere."
              : "Nothing is calculated until you press the button."}
          </p>
        )}
      </div>

      {footnote ? <div className="text-sm text-muted-foreground">{footnote}</div> : null}
    </div>
  );
}
