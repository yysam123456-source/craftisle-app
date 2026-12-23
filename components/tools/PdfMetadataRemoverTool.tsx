"use client";

/** PDF Metadata Remover — rewrite the document without its identifying fields. */

import { useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { inspectPdf, pdfStem, stripPdfMetadata } from "@/lib/tools-kit/pdf-ops";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function PdfMetadataRemoverTool() {
  return (
    <FileDropShell
      accept=".pdf,application/pdf"
      maxBytes={MAX_BYTES.pdf}
      maxFiles={1}
      instructions="Strip title, author, keywords, creator, producer and XMP from a PDF. Pages are copied into a fresh document, so the old info dictionary and XMP packet are both gone."
      renderResult={(files, { clear }) => <Remover file={files[0]} clear={clear} />}
    />
  );
}

function Remover({ file, clear }: { file: File; clear: () => void }) {
  const [before, setBefore] = useState<string | null>(null);
  const [out, setOut] = useState<Uint8Array | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const info = await inspectPdf(bytes);
      setBefore([info.title && `标题：${info.title}`, info.author && `作者：${info.author}`, info.producer && `生成工具：${info.producer}`].filter(Boolean).join(" · ") || "（原本就没有可识别元数据）");
      setOut(await stripPdfMetadata(bytes));
    } catch (cause) {
      setError((cause as Error).message);
      setOut(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button onClick={run} disabled={busy}>{busy ? "处理中…" : "清除元数据"}</Button>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {before && (
        <div className="space-y-2 rounded-md border p-3 text-sm">
          <p><span className="text-muted-foreground">原文件：</span>{before}</p>
          {out && (
            <>
              <p>输出 {fmtBytes(out.byteLength)}（原 {fmtBytes(file.size)}）。</p>
              <p className="text-xs text-muted-foreground">注意：这会清掉文档属性，但不会删除正文中可见的姓名或水印。</p>
              <Button
                size="sm"
                onClick={() => downloadBlob(new Blob([new Uint8Array(out)], { type: "application/pdf" }), `${pdfStem(file.name)}-clean.pdf`)}
              >
                下载清理后的 PDF
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
