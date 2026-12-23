"use client";

/** PDF Bookmark Editor — read the outline, rewrite it as text. */

import { useEffect, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { bookmarksToMarkdown, parseBookmarkSpec, readBookmarks, writeBookmarks, type Bookmark } from "@/lib/tools-kit/pdf-bookmarks";
import { MAX_BYTES } from "@/lib/tools-kit/types";
import { usePdfBytes } from "@/components/tools/pdf/usePdfBytes";

export default function PdfBookmarkEditorTool() {
  return (
    <FileDropShell
      accept=".pdf,application/pdf"
      maxBytes={MAX_BYTES.pdf}
      maxFiles={1}
      instructions="Read a PDF's bookmarks, then rewrite them as plain lines of title and page. Useful when a merged report lost its outline, or when the chapter list came from a document that never had one."
      renderResult={(files, { clear }) => <Editor file={files[0]} clear={clear} />}
    />
  );
}

function Editor({ file, clear }: { file: File; clear: () => void }) {
  const { bytes, error: readError } = usePdfBytes(file);
  const [existing, setExisting] = useState<Bookmark[] | null>(null);
  const [spec, setSpec] = useState("");
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!bytes) return;
    let alive = true;
    readBookmarks(bytes)
      .then((list) => {
        if (!alive) return;
        setExisting(list);
        setSpec(list.map((item) => `${item.title} | ${item.page ?? 1}`).join("\n"));
      })
      .catch((cause: Error) => alive && setError(cause.message));
    return () => {
      alive = false;
    };
  }, [bytes]);

  async function run(mode: "write" | "clear") {
    if (!bytes) return;
    setBusy(true);
    setError(null);
    try {
      if (mode === "clear") {
        setResult(await writeBookmarks(bytes, []));
        setSpec("");
      } else {
        setResult(await writeBookmarks(bytes, parseBookmarkSpec(spec)));
      }
    } catch (cause) {
      setError((cause as Error).message);
      setResult(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {existing && (
        <p className="text-sm">
          {existing.length === 0 ? "这份 PDF 现在没有书签。" : `现有 ${existing.length} 条书签：`}
        </p>
      )}
      {existing && existing.length > 0 && (
        <details className="rounded-md border p-3 text-xs">
          <summary className="cursor-pointer">展开当前大纲</summary>
          <pre className="mt-2 whitespace-pre-wrap text-muted-foreground">{bookmarksToMarkdown(existing)}</pre>
        </details>
      )}

      <label className="flex flex-col gap-1 text-sm">
        书签（每行「标题 | 页码」）
        <textarea
          value={spec}
          onChange={(event) => { setSpec(event.target.value); setResult(null); }}
          rows={8}
          spellCheck={false}
          placeholder={"第一章 | 1\n第二章 | 5\n附录 | 20"}
          className="w-full rounded-md border border-input bg-background p-3 font-mono text-xs"
        />
      </label>
      <p className="text-xs text-muted-foreground">
        页码超出范围会贴到最后一页，而不是生成坏链接；留空并点「清空书签」可移除整个大纲。
      </p>

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => run("write")} disabled={busy || !bytes}>{busy ? "写入中…" : "写入书签"}</Button>
        <Button variant="outline" onClick={() => run("clear")} disabled={busy || !bytes}>清空书签</Button>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>

      {(readError || error) && <p role="alert" className="text-sm text-destructive">{readError ?? error}</p>}

      {result && (
        <div className="space-y-3">
          <p className="text-sm">已生成新文件。打开时阅读器会直接展开书签面板。</p>
          <Button size="sm" onClick={() => downloadBlob(new Blob([result as BlobPart], { type: "application/pdf" }), `${file.name.replace(/\.pdf$/i, "")}-bookmarked.pdf`)}>
            下载 PDF
          </Button>
          <p className="text-xs text-muted-foreground">
            页面内容与文字层完全不动，只改大纲；标题支持中文（按 UTF-16 写入）。
          </p>
        </div>
      )}
    </div>
  );
}
