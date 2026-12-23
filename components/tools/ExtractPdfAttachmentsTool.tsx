"use client";

/** Extract PDF Attachments — the files hidden inside a PDF. */

import { useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { describeAttachments, extractAttachment, listAttachments, type AttachmentInfo } from "@/lib/tools-kit/pdf-attachments";
import { MAX_BYTES } from "@/lib/tools-kit/types";
import { usePdfBytes } from "@/components/tools/pdf/usePdfBytes";

export default function ExtractPdfAttachmentsTool() {
  return (
    <FileDropShell
      accept=".pdf,application/pdf"
      maxBytes={MAX_BYTES.pdf}
      maxFiles={1}
      instructions="List the files embedded inside a PDF and pull any of them out byte-for-byte. Most viewers never show these, so a PDF can look like it lost its attachment when the file is still there."
      renderResult={(files, { clear }) => <Lister file={files[0]} clear={clear} />}
    />
  );
}

function Lister({ file, clear }: { file: File; clear: () => void }) {
  const { bytes, error: readError } = usePdfBytes(file);
  const [items, setItems] = useState<AttachmentInfo[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function scan() {
    if (!bytes) return;
    setBusy(true);
    setError(null);
    try {
      setItems(await listAttachments(bytes));
    } catch (cause) {
      setError((cause as Error).message);
      setItems(null);
    } finally {
      setBusy(false);
    }
  }

  async function pull(item: AttachmentInfo) {
    if (!bytes) return;
    setError(null);
    try {
      const data = await extractAttachment(bytes, item.name);
      downloadBlob(new Blob([data as BlobPart], { type: "application/octet-stream" }), item.name);
    } catch (cause) {
      setError((cause as Error).message);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={scan} disabled={busy || !bytes}>{busy ? "读取中…" : "列出附件"}</Button>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>

      {(readError || error) && <p role="alert" className="text-sm text-destructive">{readError ?? error}</p>}

      {items && (
        <div className="space-y-3">
          <pre className="whitespace-pre-wrap rounded-md border border-input bg-muted/40 p-3 text-xs">{describeAttachments(items)}</pre>
          {items.length > 0 && (
            <ul className="divide-y rounded-md border">
              {items.map((item) => (
                <li key={item.name} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                  <span className="min-w-0 flex-1 truncate font-mono text-xs">{item.name}</span>
                  <span className="text-xs text-muted-foreground">{fmtBytes(item.size)}{item.subtype ? ` · ${item.subtype}` : ""}</span>
                  <Button size="sm" variant="outline" onClick={() => pull(item)}>下载</Button>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted-foreground">
            只读取这份文件里的附件，不上传；附件按原始字节导出，不重新编码。
          </p>
        </div>
      )}
    </div>
  );
}
