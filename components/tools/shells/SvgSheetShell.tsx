"use client";

/**
 * SvgSheetShell — the shell for printable SVG tools (charts, grids, worksheets).
 *
 * Same constraints as the five B1 shells: never renders an <h1>, never imports
 * lib/tools.ts, announces status through aria-live, and every failure is a
 * readable English sentence.
 *
 * The `svg` string must come from lib/tools-kit/svg-chart.ts (which escapes
 * every interpolated string with `escapeXml`). It is injected with
 * dangerouslySetInnerHTML, so a raw user string must never be concatenated in.
 *
 * Printing (decision D2): browsers print the whole page, and this site has no
 * @media print rules, so calling window.print() would put the nav, sidebar and
 * related-tools grid on paper. Instead we mount a hidden iframe with `srcdoc`
 * holding only the SVG and call contentWindow.print() on it. No network
 * request is involved and no popup blocker is triggered (which is why this is
 * not window.open).
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Download, Printer, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";

export interface SvgSheetShellProps {
  /** Serialized `<svg …>` produced by lib/tools-kit/svg-chart.ts (already escaped). */
  svg: string;
  /** Accessible name for the figure (short, descriptive). */
  alt: string;
  /** Base file name for the download (no extension). */
  exportName?: string;
  /** Controls rendered above the sheet (sliders, selects, toggles). */
  controls?: ReactNode;
  /** Readable status or error line; announced with aria-live="polite". */
  message?: string | null;
  /** Text/table equivalent of the chart (accessible alternative + copy source). */
  footnote?: ReactNode;
  /** Disable export/print while data is incomplete. */
  busy?: boolean;
  /** Show the Print button (default true). */
  printable?: boolean;
  onReset?: () => void;
}

const PRINT_STYLES =
  "@page{margin:12mm}html,body{margin:0;padding:0;background:#fff}" +
  "svg{display:block;width:100%;height:auto}";

export function SvgSheetShell({
  svg,
  alt,
  exportName = "sheet",
  controls,
  message,
  footnote,
  busy = false,
  printable = true,
  onReset,
}: SvgSheetShellProps) {
  const [note, setNote] = useState<string | null>(null);
  const frameRef = useRef<HTMLIFrameElement | null>(null);

  /** Remove the print iframe (and its listener) — safe to call twice. */
  const cleanupFrame = useCallback(() => {
    const frame = frameRef.current;
    frameRef.current = null;
    if (frame && frame.parentNode) frame.parentNode.removeChild(frame);
  }, []);

  // Never leave a stray iframe behind when the tool unmounts.
  useEffect(() => cleanupFrame, [cleanupFrame]);

  const handlePrint = useCallback(() => {
    cleanupFrame();
    setNote(null);

    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    frame.style.position = "fixed";
    frame.style.width = "0";
    frame.style.height = "0";
    frame.style.border = "0";
    frame.style.visibility = "hidden";
    frame.srcdoc =
      `<!doctype html><meta charset="utf-8"><title>${alt.replace(/[<>&"]/g, "")}</title>` +
      `<style>${PRINT_STYLES}</style>${svg}`;

    frameRef.current = frame;
    document.body.appendChild(frame);

    const onAfterPrint = () => {
      window.removeEventListener("afterprint", onAfterPrint);
      window.setTimeout(cleanupFrame, 0);
    };
    window.addEventListener("afterprint", onAfterPrint);

    frame.onload = () => {
      const win = frame.contentWindow;
      if (!win) {
        cleanupFrame();
        setNote("The browser did not allow the print view to open. Use Download SVG and print the file instead.");
        return;
      }
      try {
        win.focus();
        win.print();
      } catch {
        setNote("Printing was blocked. Use Download SVG and open the file to print it.");
      }
    };

    // Safety net for browsers that never fire afterprint (some fire it only
    // after the dialog closes, and a cancelled dialog can skip it entirely).
    window.setTimeout(() => {
      if (frameRef.current === frame) {
        window.removeEventListener("afterprint", onAfterPrint);
        cleanupFrame();
      }
    }, 60000);
  }, [alt, cleanupFrame, svg]);

  const handleDownload = useCallback(() => {
    downloadBlob(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), `${exportName}.svg`);
    setNote(`Saved ${exportName}.svg — it opens and scales in any browser or vector editor.`);
  }, [exportName, svg]);

  return (
    <div className="space-y-5">
      {controls ? (
        <div className="flex flex-wrap items-end gap-4 rounded-xl border bg-muted/20 p-3">{controls}</div>
      ) : null}

      <div
        role="img"
        aria-label={alt}
        className="overflow-x-auto rounded-xl border bg-white p-3 [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:w-full [&_svg]:max-w-full"
        dangerouslySetInnerHTML={{ __html: svg }}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" onClick={handleDownload} disabled={busy}>
          <Download className="mr-1 h-3.5 w-3.5" /> Download SVG
        </Button>
        {printable && (
          <Button type="button" variant="outline" onClick={handlePrint} disabled={busy}>
            <Printer className="mr-1 h-3.5 w-3.5" /> Print
          </Button>
        )}
        {onReset && (
          <Button type="button" variant="ghost" onClick={onReset}>
            <RotateCcw className="mr-1 h-3.5 w-3.5" /> Reset
          </Button>
        )}
      </div>

      <div aria-live="polite" className="min-h-[1.25rem] space-y-2">
        {message ? (
          <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            {message}
          </p>
        ) : null}
        {note ? <p className="text-sm text-muted-foreground">{note}</p> : null}
      </div>

      {footnote ? <div className="text-sm text-muted-foreground">{footnote}</div> : null}
    </div>
  );
}
