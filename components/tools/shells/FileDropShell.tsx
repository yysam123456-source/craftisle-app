"use client";

/**
 * FileDropShell — the shared skeleton for file-input tools (PDF table
 * extraction, PDF→Markdown, CSV merge, CSV join).
 *
 * It owns: the drop zone, the file list with per-file size and remove button,
 * the size ceiling check, and the result slot. The tool supplies
 * `renderResult(files, { clear })` and decides what to render once files are
 * loaded — no bytes ever leave the browser.
 */

import { useCallback, useRef, useState, type ReactNode } from "react";
import { UploadCloud, FileText, X, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fmtBytes } from "@/lib/tools-kit/format";

export interface FileDropShellProps {
  /** `accept` attribute for the file input, e.g. ".pdf,application/pdf". */
  accept: string;
  /** Allow more than one file. */
  multiple?: boolean;
  /** Per-file size ceiling in bytes. */
  maxBytes: number;
  /** Maximum number of files kept at once. */
  maxFiles?: number;
  /** Short instruction line under the drop zone heading. */
  instructions?: string;
  /** Result area renderer. `clear` empties the file list. */
  renderResult: (files: File[], actions: { clear: () => void }) => ReactNode;
}

export function FileDropShell({
  accept,
  multiple = false,
  maxBytes,
  maxFiles = 20,
  instructions,
  renderResult,
}: FileDropShellProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const acceptFiles = useCallback(
    (incoming: FileList | null) => {
      if (!incoming || incoming.length === 0) return;
      const next: File[] = multiple ? [...files] : [];
      const rejected: string[] = [];

      for (const file of Array.from(incoming)) {
        if (file.size === 0) {
          rejected.push(`"${file.name}" is empty`);
          continue;
        }
        if (file.size > maxBytes) {
          rejected.push(
            `"${file.name}" is ${fmtBytes(file.size)} (limit ${fmtBytes(maxBytes)})`
          );
          continue;
        }
        if (next.length >= maxFiles) {
          rejected.push(`only ${maxFiles} files can be opened at once`);
          break;
        }
        if (!next.some((f) => f.name === file.name && f.size === file.size)) {
          next.push(file);
        }
      }

      setFiles(next);
      setNotice(
        rejected.length > 0
          ? `Skipped: ${rejected.join("; ")}. Nothing was uploaded — the file was rejected locally.`
          : null
      );
    },
    [files, maxBytes, maxFiles, multiple]
  );

  const removeAt = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
    setNotice(null);
  };

  const clear = useCallback(() => {
    setFiles([]);
    setNotice(null);
    if (inputRef.current) inputRef.current.value = "";
  }, []);

  return (
    <div className="space-y-5">
      {/* ── Drop zone ────────────────────────────────────────────────────── */}
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          acceptFiles(event.dataTransfer?.files ?? null);
        }}
        className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
          dragging
            ? "border-primary bg-primary/5"
            : "border-muted-foreground/30 bg-muted/20 hover:border-primary/60"
        }`}
      >
        <input
          ref={inputRef}
          id="fds-input"
          type="file"
          accept={accept}
          multiple={multiple}
          className="sr-only"
          onChange={(event) => {
            acceptFiles(event.target.files);
            // Allow re-selecting the same file after a reset.
            event.target.value = "";
          }}
        />
        <label htmlFor="fds-input" className="cursor-pointer space-y-2">
          <UploadCloud className="mx-auto h-8 w-8 text-primary" />
          <span className="block text-base font-semibold">
            {multiple ? "Drop files here or click to choose" : "Drop a file here or click to choose"}
          </span>
          <span className="block text-sm text-muted-foreground">
            {instructions ||
              `Accepted: ${accept}. Max ${fmtBytes(maxBytes)} per file. Everything is decoded in your browser.`}
          </span>
        </label>
      </div>

      {/* ── File list ────────────────────────────────────────────────────── */}
      {(files.length > 0 || notice) && (
        <div className="space-y-2" aria-live="polite">
          {files.length > 0 && (
            <ul className="space-y-1.5">
              {files.map((file, index) => (
                <li
                  key={`${file.name}-${file.size}-${index}`}
                  className="flex items-center justify-between gap-3 rounded-lg border bg-card px-3 py-2 text-sm"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="truncate font-medium">{file.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {fmtBytes(file.size)}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => removeAt(index)}
                    className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted"
                    aria-label={`Remove ${file.name}`}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-center gap-2">
            {files.length > 0 && (
              <Button type="button" variant="ghost" size="sm" onClick={clear}>
                <RotateCcw className="mr-1 h-3.5 w-3.5" /> Reset files
              </Button>
            )}
          </div>
          {notice && (
            <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              {notice}
            </p>
          )}
        </div>
      )}

      {/* ── Result slot ──────────────────────────────────────────────────── */}
      {files.length > 0 ? (
        <div>{renderResult(files, { clear })}</div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Choose a file above to get started. Nothing is uploaded — reading happens on this
          device.
        </p>
      )}
    </div>
  );
}
