"use client";

/** PDF Text Extractor — the text layer, in reading order. */

import { useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { pdfStem } from "@/lib/tools-kit/pdf-ops";
import { joinPages, layoutTextItems, parsePageRange, textStats } from "@/lib/tools-kit/pdf-text";
import { MAX_BYTES } from "@/lib/tools-kit/types";
import { openPdf } from "@/components/tools/pdf/pdfjs";
import { usePdfBytes } from "@/components/tools/pdf/usePdfBytes";

interface Extracted {
  text: string;
  pages: { index: number; text: string }[];
  ignored: string[];
  total: number;
}

export default function PdfTextExtractorTool() {
  return (
    <FileDropShell
      accept=".pdf,application/pdf"
      maxBytes={MAX_BYTES.pdf}
      maxFiles={1}
      instructions="Pull the text layer out of a PDF, one page at a time, ordered for reading. A scanned page has no text layer — this says so instead of returning an empty box."
      renderResult={(files, { clear }) => <Extractor file={files[0]} clear={clear} />}
    />
  );
}

function Extractor({ file, clear }: { file: File; clear: () => void }) {
  const { bytes, error: readError } = usePdfBytes(file);
  const [range, setRange] = useState("");
  const [headings, setHeadings] = useState(true);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Extracted | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (!bytes) return;
    setBusy(true);
    setError(null);
    try {
      const doc = await openPdf(bytes);
      const parsed = parsePageRange(range, doc.numPages);
      const pages: { index: number; text: string }[] = [];
      for (const pageNumber of parsed.pages) {
        const page = await doc.getPage(pageNumber);
        const content = await page.getTextContent();
        const lines = layoutTextItems(content.items);
        pages.push({ index: pageNumber, text: lines.map((line) => line.text).join("\n") });
        page.cleanup();
      }
      await doc.destroy();
      setResult({
        text: joinPages(pages, headings),
        pages,
        ignored: parsed.ignored,
        total: doc.numPages,
      });
    } catch (cause) {
      setError((cause as Error).message);
      setResult(null);
    } finally {
      setBusy(false);
    }
  }

  const stats = result ? textStats(result.text) : null;
  const emptyPages = result ? result.pages.filter((page) => page.text.trim().length === 0).map((page) => page.index) : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1 text-sm">
          页码（留空 = 全部）
          <input
            value={range}
            onChange={(event) => setRange(event.target.value)}
            placeholder="1-3,5,8-"
            className="w-48 rounded-md border border-input bg-background px-2 py-1 text-sm"
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={headings} onChange={(event) => setHeadings(event.target.checked)} />
          插入页码标题
        </label>
        <Button onClick={run} disabled={busy || !bytes}>{busy ? "提取中…" : "提取文字"}</Button>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>

      {(readError || error) && <p role="alert" className="text-sm text-destructive">{readError ?? error}</p>}

      {result && stats && (
        <div className="space-y-3">
          <p className="text-sm">
            共 {result.total} 页，提取 {result.pages.length} 页：{stats.characters} 字符 · {stats.words} 词 · {stats.lines} 行。
          </p>
          {result.ignored.length > 0 && (
            <p className="text-xs text-amber-600">以下页码超出范围已忽略：{result.ignored.join("、")}</p>
          )}
          {emptyPages.length > 0 && (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800">
              第 {emptyPages.slice(0, 12).join("、")}{emptyPages.length > 12 ? " 等" : ""} 页没有文字层，很可能是扫描页或图片页。要取里面的字需要 OCR，不是本工具的能力范围。
            </p>
          )}
          <textarea
            readOnly
            value={result.text}
            className="h-72 w-full rounded-md border border-input bg-background p-3 font-mono text-xs"
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(result.text)}>复制全文</Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => downloadBlob(new Blob([result.text], { type: "text/plain;charset=utf-8" }), `${pdfStem(file.name)}.txt`)}
            >
              下载 TXT
            </Button>
            <Button size="sm" variant="outline" onClick={() => downloadBlob(new Blob([result.text], { type: "text/markdown;charset=utf-8" }), `${pdfStem(file.name)}.md`)}>
              下载 Markdown
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            顺序按基线自上而下、同一行内自左向右重排；分栏排版可能出现串行，这是文字层的固有限制，不是提取错误。
          </p>
        </div>
      )}
    </div>
  );
}
