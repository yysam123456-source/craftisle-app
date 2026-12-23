"use client";

/** Compare PDF — line diff of the two text layers. */

import { useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { pdfStem } from "@/lib/tools-kit/pdf-ops";
import { diffLines, toUnifiedDiff, withContext, type DiffResult } from "@/lib/tools-kit/pdf-diff";
import { layoutTextItems, textStats } from "@/lib/tools-kit/pdf-text";
import { MAX_BYTES } from "@/lib/tools-kit/types";
import { openPdf } from "@/components/tools/pdf/pdfjs";

interface Compared {
  result: DiffResult;
  leftName: string;
  rightName: string;
  leftPages: number;
  rightPages: number;
  leftChars: number;
  rightChars: number;
}

export default function ComparePdfTool() {
  return (
    <FileDropShell
      accept=".pdf,application/pdf"
      multiple
      maxFiles={2}
      maxBytes={MAX_BYTES.pdf}
      instructions="Drop two versions of the same PDF. The comparison is at the text level, so a re-export with identical words shows no changes."
      renderResult={(files, { clear }) => <Comparer files={files} clear={clear} />}
    />
  );
}

async function extractAll(bytes: Uint8Array): Promise<{ text: string; pages: number }> {
  const doc = await openPdf(bytes);
  const chunks: string[] = [];
  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    const page = await doc.getPage(pageNumber);
    const content = await page.getTextContent();
    chunks.push(layoutTextItems(content.items).map((line) => line.text).join("\n"));
    page.cleanup();
  }
  const pages = doc.numPages;
  await doc.destroy();
  return { text: chunks.join("\n\f\n"), pages };
}

function Comparer({ files, clear }: { files: File[]; clear: () => void }) {
  const [busy, setBusy] = useState(false);
  const [compared, setCompared] = useState<Compared | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [context, setContext] = useState(2);

  async function run() {
    if (files.length !== 2) {
      setError("请放两个文件：左边旧版，右边新版。");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const [leftBytes, rightBytes] = await Promise.all(files.map(async (file) => new Uint8Array(await file.arrayBuffer())));
      const [left, right] = await Promise.all([extractAll(leftBytes), extractAll(rightBytes)]);
      if (textStats(left.text).characters === 0 || textStats(right.text).characters === 0) {
        throw new Error("至少一份文件没有可读文字层（可能是扫描件），文字比对无从下手。");
      }
      setCompared({
        result: diffLines(left.text, right.text),
        leftName: files[0].name,
        rightName: files[1].name,
        leftPages: left.pages,
        rightPages: right.pages,
        leftChars: left.text.length,
        rightChars: right.text.length,
      });
    } catch (cause) {
      setError((cause as Error).message);
      setCompared(null);
    } finally {
      setBusy(false);
    }
  }

  const view = compared ? withContext(compared.result, context) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <div className="text-sm text-muted-foreground">
          {files.length === 2 ? (
            <>
              旧：{files[0].name}（{fmtBytes(files[0].size)}） · 新：{files[1].name}（{fmtBytes(files[1].size)}）
            </>
          ) : (
            `已选 ${files.length} 个文件，需要 2 个`
          )}
        </div>
        <label className="flex flex-col gap-1 text-sm">
          上下文行数
          <input
            type="number"
            min={0}
            max={10}
            value={context}
            onChange={(event) => setContext(Math.max(0, Math.min(10, Number(event.target.value) || 0)))}
            className="w-20 rounded-md border border-input bg-background px-2 py-1 text-sm"
          />
        </label>
        <Button onClick={run} disabled={busy || files.length !== 2}>{busy ? "比对中…" : "开始比对"}</Button>
        <Button variant="ghost" onClick={clear}>换文件</Button>
      </div>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      {compared && view && (
        <div className="space-y-3">
          <p className="text-sm">
            新增 {compared.result.added} 行，删除 {compared.result.removed} 行，未变 {compared.result.unchanged} 行。
            （旧 {compared.leftPages} 页 / {compared.leftChars} 字符 · 新 {compared.rightPages} 页 / {compared.rightChars} 字符）
          </p>
          {compared.result.truncated && (
            <p className="text-xs text-amber-600">文本超过 3000 行，只比对了前 3000 行；后面的差异未计入。</p>
          )}
          {compared.result.added === 0 && compared.result.removed === 0 && (
            <p className="rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800">
              两份文件的文字完全一致：改动可能在图片、排版位置或元数据里，那些不在文字比对范围内。
            </p>
          )}
          <div className="max-h-96 overflow-auto rounded-md border font-mono text-xs">
            {view.map((line, index) => (
              <div
                key={index}
                className={
                  line.type === "add"
                    ? "bg-emerald-50 px-2 py-0.5 text-emerald-900"
                    : line.type === "del"
                      ? "bg-red-50 px-2 py-0.5 text-red-900"
                      : line.type === "gap"
                        ? "bg-muted/40 px-2 py-0.5 text-center text-muted-foreground"
                        : "px-2 py-0.5"
                }
              >
                {line.type === "gap" ? "…" : `${line.type === "add" ? "+" : line.type === "del" ? "-" : " "} ${line.text}`}
              </div>
            ))}
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              downloadBlob(
                new Blob([toUnifiedDiff(compared.result, compared.leftName, compared.rightName)], { type: "text/plain;charset=utf-8" }),
                `${pdfStem(compared.rightName)}-diff.txt`,
              )
            }
          >
            下载完整 diff
          </Button>
          <p className="text-xs text-muted-foreground">
            这是文字层比对：换行位置、字体、图片、页序变化都不会显示为差异。要确认排版，请用 PDF 信息查看器比对页面尺寸与页数。
          </p>
        </div>
      )}
    </div>
  );
}
