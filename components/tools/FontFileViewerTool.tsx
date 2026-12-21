"use client";

/** Inspect a local font's tables and preview it with a browser FontFace. */

import { useEffect, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { parseSfnt, readNameTable, type SfntFont } from "@/lib/tools-kit/font-kit";
import { fmtBytes } from "@/lib/tools-kit/format";
import { MAX_BYTES } from "@/lib/tools-kit/types";

function FontReport({ file }: { file: File }) {
  const [font, setFont] = useState<SfntFont | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sample, setSample] = useState("Craftisle 字体 123");
  const [family, setFamily] = useState("");

  useEffect(() => {
    let cancelled = false;
    void file
      .arrayBuffer()
      .then((buffer) => parseSfnt(new Uint8Array(buffer)))
      .then(async (outcome) => {
        if (cancelled) return;
        if (!outcome.ok) {
          setError(outcome.issues[0].message);
          return;
        }
        const parsed = outcome.value;
        setFont(parsed);
        if (parsed.flavour === "woff") {
          setError("WOFF2 cannot be parsed here. The browser can preview it, but table details need a TTF, OTF or WOFF1 file.");
        }
        const name = readNameTable(parsed);
        if (name.ok) setFamily(name.value.family || name.value.fullName);
        if (typeof FontFace === "undefined" || parsed.flavour === "otf") return;
        try {
          const face = new FontFace("LocalPreview", `url(${URL.createObjectURL(new Blob([parsed.raw]))})`);
          await face.load();
          document.fonts.add(face);
          setFamily("LocalPreview");
        } catch {
          // Table inspection still works; the preview simply stays on the fallback font.
        }
      })
      .catch(() => {
        if (!cancelled) setError("The font could not be read in this browser.");
      });
    return () => {
      cancelled = true;
    };
  }, [file]);

  const name = font ? readNameTable(font) : null;

  return (
    <div className="space-y-4 rounded-xl border bg-card p-4" aria-live="polite">
      <p className="text-sm text-muted-foreground">{file.name} · {fmtBytes(file.size)}</p>
      {error ? <p className="rounded-md border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">{error}</p> : null}
      {font ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-xs uppercase text-muted-foreground">Format</p>
              <p className="font-mono text-sm">{font.flavour.toUpperCase()}</p>
            </div>
            <div>
              <p className="text-xs uppercase text-muted-foreground">Tables</p>
              <p className="font-mono text-sm">{font.numTables}</p>
            </div>
            {name?.ok ? (
              <>
                <div><p className="text-xs uppercase text-muted-foreground">Family</p><p className="text-sm">{name.value.family}</p></div>
                <div><p className="text-xs uppercase text-muted-foreground">Subfamily</p><p className="text-sm">{name.value.subfamily || "—"}</p></div>
                <div><p className="text-xs uppercase text-muted-foreground">Full name</p><p className="text-sm">{name.value.fullName}</p></div>
                <div><p className="text-xs uppercase text-muted-foreground">Version</p><p className="text-sm">{name.value.version || "—"}</p></div>
              </>
            ) : null}
          </div>
          <div>
            <p className="mb-1 text-xs uppercase text-muted-foreground">Table directory</p>
            <pre className="max-h-56 overflow-auto rounded bg-muted p-3 text-xs">
              {Array.from(font.tables.values()).map((table) => `${table.tag.padEnd(5)} ${fmtBytes(table.length).padStart(9)}`).join("\n")}
            </pre>
          </div>
          <div className="space-y-2">
            <label htmlFor="ffv-sample" className="block text-sm font-medium">Preview text</label>
            <input
              id="ffv-sample"
              value={sample}
              onChange={(event) => setSample(event.target.value)}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
            <p className="min-h-[3rem] rounded-md border bg-background p-3 text-2xl" style={{ fontFamily: family ? `"${family}", sans-serif` : "sans-serif" }}>
              {sample}
            </p>
          </div>
        </>
      ) : !error ? <p className="text-sm text-muted-foreground">Reading the font locally…</p> : null}
    </div>
  );
}

export default function FontFileViewerTool() {
  return (
    <div className="space-y-4">
      <FileDropShell
        accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff"
        maxBytes={MAX_BYTES.image}
        instructions="One font at a time. Nothing is uploaded — parsing and preview happen in this tab."
        renderResult={(files) => (
          <div className="space-y-4">
            {files.slice(-1).map((file, index) => <FontReport key={`${file.name}-${file.size}-${index}`} file={file} />)}
          </div>
        )}
      />
      <p className="text-sm text-muted-foreground">
        WOFF2 can be previewed by the browser but its table directory is not decoded here. Variable
        font axes depend on the browser. Files are limited to 30 MB.
      </p>
    </div>
  );
}
