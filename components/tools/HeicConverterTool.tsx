"use client";

/**
 * HEIC / HEIF converter — iPhone photos are HEIC, and half the web still
 * refuses them. One component serves both targets (/heic-to-jpg, /heic-to-png)
 * because the only difference is the output type and the quality slider.
 *
 * Decoding goes through the optional heic2any module (dynamic import, ~1 MB,
 * only downloaded when a HEIC file is actually dropped). JPEG also gets a
 * quality control and an optional max-edge resize, since the point of
 * converting an iPhone photo is usually to make it smaller.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { createZip } from "@/lib/file-toolbox";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { MAX_BYTES } from "@/lib/tools-kit/types";

type Target = "jpeg" | "png";

const LABEL: Record<Target, string> = { jpeg: "JPG", png: "PNG" };
const EXT: Record<Target, string> = { jpeg: "jpg", png: "png" };

async function heicToBlob(file: File, toType: Target, quality: number) {
  const module_ = (await import("heic2any")) as unknown as { default?: unknown };
  const convert = (
    typeof module_.default === "function"
      ? module_.default
      : (module_ as unknown as (options: object) => Promise<unknown>)
  ) as (options: { blob: Blob; toType?: string; quality?: number }) => Promise<Blob | Blob[]>;
  const output = await convert({
    blob: file,
    toType: toType === "png" ? "image/png" : "image/jpeg",
    quality: toType === "jpeg" ? quality : undefined,
  });
  return Array.isArray(output) ? output[0] : output;
}

/** Optional downscale so a 4032 px iPhone still is not a 6 MB JPEG. */
async function resizeBlob(blob: Blob, maxSide: number, toType: Target, quality: number) {
  if (!maxSide) return blob;
  const bitmap = await createImageBitmap(blob);
  const longest = Math.max(bitmap.width, bitmap.height);
  if (longest <= maxSide) return blob;
  const scale = maxSide / longest;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is unavailable in this browser");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const out = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, toType === "png" ? "image/png" : "image/jpeg", toType === "jpeg" ? quality : undefined)
  );
  if (!out) throw new Error("Could not encode the resized image");
  return out;
}

interface Result {
  name: string;
  bytes: Uint8Array;
  before: number;
  after: number;
  preview: string;
}

function Runner({ files, clear, target }: { files: File[]; clear: () => void; target: Target }) {
  const [quality, setQuality] = useState(88);
  const [maxSideText, setMaxSideText] = useState("0");
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [failures, setFailures] = useState<{ name: string; reason: string }[]>([]);
  const urlsRef = useRef<string[]>([]);

  useEffect(
    () => () => {
      urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      urlsRef.current = [];
    },
    []
  );

  const convertAll = useCallback(async () => {
    setBusy(true);
    setResults([]);
    setFailures([]);
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    urlsRef.current = [];

    const ok: Result[] = [];
    const bad: { name: string; reason: string }[] = [];
    const maxSide = Math.max(0, Math.min(8192, Number(maxSideText) || 0));

    for (const file of files) {
      try {
        let blob = await heicToBlob(file, target, quality / 100);
        blob = await resizeBlob(blob, maxSide, target, quality / 100);
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const preview = URL.createObjectURL(blob);
        urlsRef.current.push(preview);
        ok.push({
          name: `${file.name.replace(/\.[^.]+$/, "")}.${EXT[target]}`,
          bytes,
          before: file.size,
          after: bytes.length,
          preview,
        });
      } catch {
        bad.push({
          name: file.name,
          reason: "这张图解码失败 —— 可能是加密的 HEIC、连拍序列（.heics），或浏览器无法运行解码模块。",
        });
      }
    }

    setResults(ok);
    setFailures(bad);
    setBusy(false);
  }, [files, quality, maxSideText, target]);

  const downloadOne = useCallback((entry: Result) => {
    downloadBlob(new Blob([entry.bytes], { type: target === "png" ? "image/png" : "image/jpeg" }), entry.name);
  }, [target]);

  const downloadZip = useCallback(async () => {
    if (results.length === 0) return;
    const zip = await createZip(results.map((entry) => ({ path: entry.name, data: entry.bytes })));
    downloadBlob(new Blob([zip as BlobPart], { type: "application/zip" }), `heic-to-${EXT[target]}.zip`);
  }, [results, target]);

  const totalBefore = results.reduce((sum, entry) => sum + entry.before, 0);
  const totalAfter = results.reduce((sum, entry) => sum + entry.after, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        {target === "jpeg" ? (
          <div className="space-y-1.5">
            <label htmlFor="heic-q" className="block text-sm font-medium">
              画质 {quality}%
            </label>
            <input
              id="heic-q"
              type="range"
              min={40}
              max={100}
              step={1}
              value={quality}
              onChange={(event) => setQuality(Number(event.target.value))}
              className="w-40"
            />
          </div>
        ) : null}
        <div className="space-y-1.5">
          <label htmlFor="heic-edge" className="block text-sm font-medium">
            最长边（px，0 = 不缩放）
          </label>
          <input
            id="heic-edge"
            type="number"
            min={0}
            max={8192}
            step={128}
            value={maxSideText}
            onChange={(event) => setMaxSideText(event.target.value)}
            className="h-9 w-32 rounded-md border px-2 text-sm"
          />
        </div>
        <Button onClick={convertAll} disabled={busy || files.length === 0}>
          {busy ? "转换中…" : `转为 ${LABEL[target]}`}
        </Button>
        {results.length > 1 ? (
          <Button variant="outline" onClick={downloadZip}>
            打包下载 ZIP
          </Button>
        ) : null}
      </div>

      {results.length > 0 ? (
        <>
          <p className="text-sm text-muted-foreground">
            {results.length} 张完成，{fmtBytes(totalBefore)} → {fmtBytes(totalAfter)}
            {totalBefore > totalAfter ? `（省 ${Math.round((1 - totalAfter / totalBefore) * 100)}%）` : ""}
          </p>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((entry) => (
              <li key={entry.name} className="overflow-hidden rounded-md border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={entry.preview} alt={entry.name} className="h-32 w-full bg-muted object-contain" />
                <div className="space-y-1 p-2 text-sm">
                  <p className="truncate font-medium">{entry.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {fmtBytes(entry.before)} → {fmtBytes(entry.after)}
                  </p>
                  <Button size="sm" variant="outline" onClick={() => downloadOne(entry)}>
                    下载
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {failures.length > 0 ? (
        <ul className="space-y-1 text-sm text-destructive">
          {failures.map((failure) => (
            <li key={failure.name}>
              {failure.name}：{failure.reason}
            </li>
          ))}
        </ul>
      ) : null}

      {results.length > 0 ? (
        <Button variant="link" className="px-0" onClick={clear}>
          换一批文件
        </Button>
      ) : null}
    </div>
  );
}

export default function HeicConverterTool({ target }: { target: Target }) {
  return (
    <FileDropShell
      accept=".heic,.heif,image/heic,image/heif"
      multiple
      maxBytes={MAX_BYTES.image}
      maxFiles={40}
      instructions={`拖入 iPhone 的 HEIC / HEIF 照片，转成 ${LABEL[target]}；支持多张批量与等比缩放。`}
      renderResult={(files, actions) => <Runner files={files} clear={actions.clear} target={target} />}
    />
  );
}
