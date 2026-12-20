"use client";

/**
 * LINE Animated Sticker Checker — a static rule report against the guideline
 * values frozen on 2026-12-20. It produces no file: it tells you what to fix.
 */

import { useEffect, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { fmtBytes } from "@/lib/tools-kit/format";
import { readApngInfo } from "@/lib/tools-kit/png-apng";
import { LINE_RULES, NOT_CHECKED, checkSticker, type StickerMode, type StickerReport } from "@/lib/tools-kit/sticker-rules";
import { MAX_BYTES } from "@/lib/tools-kit/types";

const MODES: { value: StickerMode; label: string }[] = [
  { value: "sticker", label: "Animated sticker" },
  { value: "main", label: "Main image (240 × 240)" },
  { value: "chat-tab", label: "Chat tab (96 × 74)" },
];

function CheckerRunner({ files, clear }: { files: File[]; clear: () => void }) {
  const [mode, setMode] = useState<StickerMode>("sticker");
  const [report, setReport] = useState<StickerReport | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [size, setSize] = useState<number>(0);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      setMessage(null);
      setReport(null);
      const file = files[0];
      setSize(file.size);
      const bytes = new Uint8Array(await file.arrayBuffer());
      const info = readApngInfo(bytes);
      if (cancelled) return;
      if (!info.ok) {
        setMessage(info.issues[0].message);
        return;
      }
      setReport(
        checkSticker(
          {
            isApng: info.value.isApng,
            width: info.value.width,
            height: info.value.height,
            frames: info.value.frames,
            loops: info.value.loops,
            totalMs: info.value.totalMs,
            hasAlpha: info.value.hasAlpha,
            sizeBytes: info.value.sizeBytes,
            bitDepth: info.value.bitDepth,
            interlaced: info.value.interlaced,
            colorType: info.value.colorType,
          },
          mode
        )
      );
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [files, mode]);

  return (
    <div className="space-y-4" aria-live="polite">
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5">
          <label htmlFor="line-mode" className="block text-sm font-medium">
            What are you submitting?
          </label>
          <select
            id="line-mode"
            value={mode}
            onChange={(event) => setMode(event.target.value as StickerMode)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            {MODES.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={clear}
          className="rounded-md border border-input px-3 py-1.5 text-sm hover:bg-muted"
        >
          Check another file
        </button>
        <span className="text-xs text-muted-foreground">{fmtBytes(size)}</span>
      </div>

      {message && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {message}
        </p>
      )}

      {report && (
        <div className="space-y-3">
          <p
            className={`rounded-md px-3 py-2 text-sm font-medium ${
              report.passed
                ? "border border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                : "border border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
            }`}
          >
            {report.passed
              ? `All ${report.checks.length} checks pass for a LINE ${report.modeLabel.toLowerCase()} — by the ${report.asOf} rules.`
              : `${report.checks.filter((check) => !check.ok).length} of ${report.checks.length} checks fail — the list below says which.`}
          </p>

          <ul className="space-y-1.5">
            {report.checks.map((check) => (
              <li
                key={check.id}
                className="flex items-start gap-2 rounded-md border bg-card px-3 py-2 text-sm"
              >
                <span aria-hidden="true" className={check.ok ? "text-emerald-600" : "text-amber-600"}>
                  {check.ok ? "✅" : "❌"}
                </span>
                <span>
                  <span className="font-medium">{check.label}</span>
                  <span className="block text-muted-foreground">{check.detail}</span>
                </span>
              </li>
            ))}
          </ul>

          <div className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
            <p className="mb-1 font-medium">Not checked here:</p>
            <ul className="list-disc space-y-0.5 pl-5">
              {NOT_CHECKED.map((entry) => (
                <li key={entry}>{entry}</li>
              ))}
            </ul>
            <p className="mt-1">
              Rules transcribed from the LINE Creators Market guidelines as of {LINE_RULES.asOf}. LINE can
              change them — if a check disagrees with the current guidelines, trust the guidelines.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LineAnimatedStickerCheckerTool() {
  return (
    <FileDropShell
      accept=".png,.apng,image/png,image/apng"
      maxBytes={MAX_BYTES.image}
      instructions="Drop one APNG (or PNG) and pick what you are submitting. The report is a static rules check — nothing is uploaded and no file is produced."
      renderResult={(files, { clear }) => <CheckerRunner files={files} clear={clear} />}
    />
  );
}
