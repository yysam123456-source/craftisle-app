"use client";

/** Intel HEX → .bin, with per-record checksum validation and a hexdump preview. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { hexDump, parseIntelHex, toBinary, type HexParseResult } from "@/lib/tools-kit/intelhex";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function IntelHexToBinaryTool() {
  return (
    <FileDropShell
      accept=".hex,.ihx,.ihex,.mcs,text/plain"
      maxBytes={MAX_BYTES.csv}
      maxFiles={1}
      instructions="把 Intel HEX（.hex / .ihx）转成可直接烧写的 .bin。每条记录都验校验和，类型 02/04 的地址段与起始地址都会解析，空洞按 flash 习惯填 0xFF。"
      renderResult={(files, { clear }) => <Converter file={files[0]} clear={clear} />}
    />
  );
}

function Converter({ file, clear }: { file: File; clear: () => void }) {
  const [result, setResult] = useState<HexParseResult | null>(null);
  const [image, setImage] = useState<{ bytes: Uint8Array; base: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const convert = async () => {
    setBusy(true);
    setError(null);
    try {
      const parsed = parseIntelHex(await file.text());
      setResult(parsed);
      setImage(parsed.regions.length ? toBinary(parsed.regions) : null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "读取失败。");
    } finally {
      setBusy(false);
    }
  };

  const download = () => {
    if (!image) return;
    const blob = new Blob([image.bytes as unknown as BlobPart], { type: "application/octet-stream" });
    downloadBlob(blob, `${file.name.replace(/\.[^.]+$/, "")}.bin`);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {file.name} · {fmtBytes(file.size)}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={convert} disabled={busy}>
          {busy ? "正在解析…" : "解析并转换"}
        </Button>
        {image ? <Button variant="outline" onClick={download}>下载 .bin（{fmtBytes(image.bytes.length)}）</Button> : null}
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {result ? (
        <div className="space-y-3 text-sm">
          <div className="rounded-lg border p-3">
            <div className="grid gap-1 sm:grid-cols-2">
              <span>记录数：{result.records}</span>
              <span>数据字节：{result.dataBytes}</span>
              <span>内存段：{result.regions.length}</span>
              <span>起始地址：{result.entryPoint === null ? "未声明" : `0x${result.entryPoint.toString(16)}`}</span>
            </div>
            {image ? (
              <p className="mt-2 text-muted-foreground">
                输出镜像 {image.bytes.length} 字节，基地址 0x{image.base.toString(16)}，空洞填 0xFF。
              </p>
            ) : null}
          </div>

          {result.regions.length ? (
            <div className="rounded-lg border p-3">
              <div className="text-xs text-muted-foreground">内存段分布</div>
              <ul className="mt-1 space-y-1 font-mono text-xs">
                {result.regions.map((region) => (
                  <li key={region.start}>
                    0x{region.start.toString(16).padStart(8, "0")} … 0x
                    {(region.start + region.bytes.length - 1).toString(16).padStart(8, "0")}（{region.bytes.length} 字节）
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {result.issues.length ? (
            <div className="rounded-lg border border-destructive/40 p-3">
              <div className="text-xs text-destructive">错误（{result.issues.length}）</div>
              <ul className="mt-1 space-y-1 text-destructive">
                {result.issues.slice(0, 20).map((issue) => <li key={issue}>{issue}</li>)}
              </ul>
            </div>
          ) : null}

          {result.warnings.length ? (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="text-xs">提醒（{result.warnings.length}）</div>
              <ul className="mt-1 space-y-1">
                {result.warnings.slice(0, 10).map((warning) => <li key={warning}>{warning}</li>)}
              </ul>
            </div>
          ) : null}

          {image ? (
            <pre className="overflow-x-auto rounded-lg border bg-muted/40 p-3 font-mono text-xs">
              {hexDump(image.bytes, image.base, 16, 512)}
            </pre>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
