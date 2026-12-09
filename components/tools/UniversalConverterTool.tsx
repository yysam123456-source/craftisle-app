"use client";

/**
 * Universal Converter —— 全格式本地转换工作台。
 *
 * 引擎选择（按优先级）：
 *   1. mediabunny（WebCodecs）—— 常见音视频，零下载
 *   2. ffmpeg.wasm —— 长尾音视频 + Canvas 不支持的图片格式（6.9MB brotli）
 *   3. LibreOffice wasm —— 文档互转（237MB，首次约 80 秒）
 *   4. canvas —— 图片格式（零下载）
 *
 * 文件全程不上传。能力图只显示当前文件真实能变成的格式。
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Download, FileUp, ShieldCheck, AlertTriangle } from "lucide-react";
import { useFileStoreSafe } from "@/lib/file-store/context";
import { nextSteps } from "@/lib/capabilities/planner";
import { FileBar } from "./FileBar";
import { NextStepsPanel } from "./NextStepsPanel";

interface Target {
  mime: string;
  engine: string;
  note?: string;
}

export function UniversalConverterTool() {
  const store = useFileStoreSafe();
  const [file, setFile] = useState<File | null>(null);
  const [target, setTarget] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(0);
  const [phase, setPhase] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultName, setResultName] = useState<string>("");

  const targets = useMemo<Target[]>(() => {
    if (!file) return [];
    return nextSteps(file.type || "application/octet-stream")
      .filter((s) => s.tools.includes("universal-converter") || s.mime.startsWith("image/") || s.mime.startsWith("video/") || s.mime.startsWith("audio/"))
      .map((s) => ({ mime: s.mime, engine: s.edge.engine, note: s.edge.limits?.qualityNote }));
  }, [file]);

  useEffect(() => {
    if (store?.incoming && !file) {
      setFile(store.incoming);
      store.consume();
    }
  }, [store, file]);

  useEffect(() => {
    if (targets.length && !target) setTarget(targets[0].mime);
  }, [targets, target]);

  const handleConvert = useCallback(async () => {
    if (!file || !target) return;
    setBusy(true);
    setError(null);
    setPct(0);
    setPhase("");
    try {
      const isDoc = /^(application\/(msword|vnd\.|pdf|rtf)|text\/(plain|html|csv))/.test(file.type) || file.name.endsWith(".epub");
      let blob: Blob;
      let filename: string;

      if (isDoc) {
        const { libreofficeConvert } = await import("@/lib/engines/libreoffice");
        const r = await libreofficeConvert({
          file, toMime: target,
          onProgress: (p, ph) => { setPct(p); setPhase(ph); },
        });
        blob = r.blob;
        filename = r.filename;
      } else {
        const { ffmpegConvert } = await import("@/lib/engines/ffmpeg");
        const r = await ffmpegConvert({
          file, toMime: target,
          onProgress: (p) => setPct(p),
        });
        blob = r.blob;
        filename = r.filename;
      }

      setResultUrl(URL.createObjectURL(blob));
      setResultName(filename);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Conversion failed");
    } finally {
      setBusy(false);
    }
  }, [file, target]);

  const selected = targets.find((t) => t.mime === target);
  const isHeavy = selected?.engine === "libreoffice-wasm";

  return (
    <div className="mx-auto max-w-4xl space-y-8 py-8">
      <FileBar />

      <div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">Converter</Badge>
          <Badge className="bg-emerald-600">🔒 Local</Badge>
        </div>
        <h2 className="mt-4 text-2xl font-semibold">Universal File Converter</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Convert documents, images, audio and video — entirely in your browser. Your file never leaves this device.
        </p>
      </div>

      <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm dark:border-emerald-900 dark:bg-emerald-950/30">
        <div className="flex items-start gap-2">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div>
            <p className="font-semibold text-emerald-900 dark:text-emerald-100">Privacy by architecture</p>
            <p className="mt-1 text-emerald-800 dark:text-emerald-300">
              Conversion engines run locally via WebCodecs and WebAssembly. No upload endpoint exists for this tool.
            </p>
          </div>
        </div>
      </div>

      {/* 文件选择 */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) { setFile(f); setResultUrl(null); setError(null); } }}
        className="rounded-xl border-2 border-dashed p-8 text-center"
      >
        <input
          type="file"
          id="universal-converter-input"
          className="sr-only"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFile(f); setResultUrl(null); setError(null); } }}
        />
        <label htmlFor="universal-converter-input" className="cursor-pointer">
          <FileUp className="mx-auto mb-3 h-9 w-9 text-blue-500" />
          <p className="text-sm font-medium">{file ? file.name : "Drop any file — document, image, audio or video"}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {file ? `${(file.size / 1024 / 1024).toFixed(2)} MB · no size cap` : "or click to choose · no upload limit"}
          </p>
        </label>
      </div>

      {/* 目标格式 */}
      {file && (
        <div className="rounded-xl border bg-card p-6">
          <h3 className="mb-3 text-sm font-semibold">Convert to</h3>
          {targets.length ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
              {targets.map((t) => (
                <button
                  key={t.mime}
                  onClick={() => setTarget(t.mime)}
                  className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                    target === t.mime
                      ? "border-blue-500 bg-blue-50 font-medium text-blue-700 dark:bg-blue-950/40"
                      : "hover:bg-muted"
                  }`}
                >
                  {t.mime.split("/")[1].toUpperCase()}
                  <span className="mt-0.5 block text-[10px] text-muted-foreground">{t.engine}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No conversion targets available for this file type.</p>
          )}

          {isHeavy && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                This target uses LibreOffice WASM — about <strong>237MB</strong> download and ~80s first-time startup.
                Cached afterwards.
              </span>
            </div>
          )}

          <Button onClick={handleConvert} disabled={busy || !target} className="mt-5 w-full" size="lg">
            {busy ? (
              <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{phase ? `${phase} · ${pct}%` : `Converting · ${pct}%`}</>
            ) : (
              <><Download className="mr-2 h-4 w-4" />Convert locally</>
            )}
          </Button>

          {(busy || pct > 0) && (
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-blue-600 transition-all" style={{ width: `${pct}%` }} />
            </div>
          )}

          {error && (
            <p className="mt-3 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>
          )}
        </div>
      )}

      {resultUrl && (
        <div className="rounded-xl border bg-card p-6">
          <h3 className="mb-3 text-sm font-semibold">Done</h3>
          <a
            href={resultUrl}
            download={resultName}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Download className="h-4 w-4" />Download {resultName}
          </a>
        </div>
      )}

      {file && <NextStepsPanel mime={file.type || "application/octet-stream"} filename={file.name} />}
    </div>
  );
}
export default UniversalConverterTool;
