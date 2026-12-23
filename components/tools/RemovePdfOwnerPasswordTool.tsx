"use client";

/** Remove PDF Owner Password — save the file without its permission flags. */

import { useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { removeOwnerPassword, type UnlockResult } from "@/lib/tools-kit/pdf-pages";
import { pdfStem } from "@/lib/tools-kit/pdf-ops";
import { MAX_BYTES } from "@/lib/tools-kit/types";
import { usePdfBytes } from "@/components/tools/pdf/usePdfBytes";

export default function RemovePdfOwnerPasswordTool() {
  return (
    <FileDropShell
      accept=".pdf,application/pdf"
      maxBytes={MAX_BYTES.pdf}
      maxFiles={1}
      instructions="Files that open without a password but block printing or copying use an owner password. Drop one to save a copy with those flags removed."
      renderResult={(files, { clear }) => <Unlocker file={files[0]} clear={clear} />}
    />
  );
}

function Unlocker({ file, clear }: { file: File; clear: () => void }) {
  const { bytes, error: readError } = usePdfBytes(file);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<UnlockResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (!bytes) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await removeOwnerPassword(bytes));
    } catch (cause) {
      setError((cause as Error).message);
      setResult(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button onClick={run} disabled={busy || !bytes}>{busy ? "处理中…" : "解除权限限制"}</Button>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>
      {(readError || error) && <p role="alert" className="text-sm text-destructive">{readError ?? error}</p>}
      {result && (
        <div className="space-y-2 rounded-md border p-3 text-sm">
          <p>
            {result.wasRestricted
              ? `检测到权限限制，已输出无限制副本（${result.pages} 页，${fmtBytes(result.bytes.byteLength)}）。`
              : `这个文件本来就没有加密，输出的是原样副本（${result.pages} 页）——你可能拿错了文件。`}
          </p>
          <p className="text-xs text-muted-foreground">
            只对「打开不需要密码、但禁止打印/复制」的文件有效。设置了打开密码的文件在浏览器里无法解密，请用原密码在 PDF 阅读器里另存。
          </p>
          <Button
            size="sm"
            onClick={() => downloadBlob(new Blob([new Uint8Array(result.bytes)], { type: "application/pdf" }), `${pdfStem(file.name)}-unlocked.pdf`)}
          >
            下载无限制副本
          </Button>
        </div>
      )}
    </div>
  );
}
