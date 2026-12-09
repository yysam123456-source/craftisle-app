"use client";

/**
 * Universal Converter —— 全格式本地转换工作台（支持队列批量）。
 *
 * 引擎：ffmpeg.wasm（长尾音视频）/ LibreOffice wasm（文档）/ canvas（图片）
 * 文件全程不上传。支持多文件排队、文件夹批量导入、逐个进度与批量下载。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader2, Download, FileUp, FolderOpen, ShieldCheck, AlertTriangle, X, Trash2 } from "lucide-react";
import { useFileStoreSafe } from "@/lib/file-store/context";
import { nextSteps } from "@/lib/capabilities/planner";
import { FileBar } from "./FileBar";

interface Target {
  mime: string;
  engine: string;
  note?: string;
}

interface QueueItem {
  id: string;
  file: File;
  status: "pending" | "done" | "error";
  url?: string;
  filename?: string;
  error?: string;
}

function isDocument(file: File): boolean {
  return /^(application\/(msword|vnd\.|pdf|rtf)|text\/(plain|html|csv))/.test(file.type) || file.name.endsWith(".epub");
}

async function convertOne(
  file: File,
  toMime: string,
  onProgress?: (pct: number, phase: string) => void,
): Promise<{ blob: Blob; filename: string; note?: string }> {
  if (isDocument(file)) {
    const { libreofficeConvert } = await import("@/lib/engines/libreoffice");
    const r = await libreofficeConvert({ file, toMime, onProgress });
    return { blob: r.blob, filename: r.filename, note: r.note };
  }
  const { ffmpegConvert } = await import("@/lib/engines/ffmpeg");
  const r = await ffmpegConvert({ file, toMime, onProgress: (p) => onProgress?.(p, "") });
  return { blob: r.blob, filename: r.filename };
}

export function UniversalConverterTool() {
  const store = useFileStoreSafe();
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [target, setTarget] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(0);
  const [phase, setPhase] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [engineNote, setEngineNote] = useState<string | null>(null);
  const dirRef = useRef<HTMLInputElement>(null);

  const firstFile = queue[0]?.file;
  const targets = useMemo<Target[]>(() => {
    if (!firstFile) return [];
    return nextSteps(firstFile.type || "application/octet-stream")
      .filter((s) => s.tools.includes("universal-converter") || /^(image|video|audio)\//.test(s.mime))
      .map((s) => ({ mime: s.mime, engine: s.edge.engine, note: s.edge.limits?.qualityNote }));
  }, [firstFile]);

  const addFiles = useCallback((files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => f.size > 0);
    if (!list.length) return;
    setQueue((prev) => [
      ...prev,
      ...list.map((f) => ({ id: `${f.name}-${f.size}-${Math.random().toString(36).slice(2, 8)}`, file: f, status: "pending" as const })),
    ]);
    setError(null);
  }, []);

  // 接住 UniversalDrop / 上一工具交出的文件
  useEffect(() => {
    if (store?.incoming) {
      addFiles([store.incoming]);
      store.consume();
    }
  }, [store, addFiles]);

  // 接住 PWA「分享到 Craftisle」传入的文件（SW 存到 Cache，这里一次性取回）
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("shared") !== "1") return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/__shared_file");
        if (!res.ok || cancelled) return;
        const payload = await res.json() as { name: string; type: string; bytes: number[] }[];
        if (cancelled) return;
        const files = payload.map((p) => new File([new Uint8Array(p.bytes)], p.name, { type: p.type }));
        addFiles(files);
        window.history.replaceState({}, "", window.location.pathname);
      } catch {
        // 没有分享内容 —— 忽略
      }
    })();
    return () => { cancelled = true; };
  }, [addFiles]);

  useEffect(() => {
    if (targets.length && !target) setTarget(targets[0].mime);
  }, [targets, target]);

  const handleConvertAll = useCallback(async () => {
    if (!queue.length || !target) return;
    setBusy(true);
    setError(null);
    try {
      for (let i = 0; i < queue.length; i++) {
        const item = queue[i];
        if (item.status === "done") continue;
        setPct(0);
        setPhase(`File ${i + 1}/${queue.length}`);
        try {
          const r = await convertOne(item.file, target, (p, ph) => {
            setPct(p);
            if (ph) setPhase(ph);
          });
          if (r.note) setEngineNote(r.note);
          setQueue((prev) => prev.map((q) =>
            q.id === item.id
              ? { ...q, status: "done", url: URL.createObjectURL(r.blob), filename: r.filename }
              : q,
          ));
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Conversion failed";
          setQueue((prev) => prev.map((q) => q.id === item.id ? { ...q, status: "error", error: msg } : q));
        }
      }
    } finally {
      setBusy(false);
    }
  }, [queue, target]);

  const selected = targets.find((t) => t.mime === target);
  const isHeavy = selected?.engine === "libreoffice-wasm";
  const doneCount = queue.filter((q) => q.status === "done").length;

  return (
    <div className="mx-auto max-w-4xl space-y-8 py-8">
      <FileBar />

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

      {/* 文件/文件夹选择 */}
      <div className="space-y-3">
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files); }}
          className="rounded-xl border-2 border-dashed p-8 text-center"
        >
          <input
            type="file"
            id="universal-converter-input"
            multiple
            className="sr-only"
            onChange={(e) => { if (e.target.files) addFiles(e.target.files); }}
          />
          <label htmlFor="universal-converter-input" className="cursor-pointer">
            <FileUp className="mx-auto mb-3 h-9 w-9 text-blue-500" />
            <p className="text-sm font-medium">Drop files here — document, image, audio or video</p>
            <p className="mt-1 text-xs text-muted-foreground">or click to choose · multiple files supported · no size cap</p>
          </label>
        </div>
        <div className="flex justify-center">
          <input
            ref={dirRef}
            type="file"
            // @ts-expect-error webkitdirectory is not in React's InputHTMLAttributes
            webkitdirectory=""
            directory=""
            multiple
            className="sr-only"
            onChange={(e) => { if (e.target.files) addFiles(e.target.files); }}
          />
          <Button variant="outline" size="sm" onClick={() => dirRef.current?.click()}>
            <FolderOpen className="mr-2 h-4 w-4" />
            Add a folder
          </Button>
          <span className="ml-2 self-center text-xs text-muted-foreground">Chromium / Edge only</span>
        </div>
      </div>

      {/* 队列 */}
      {queue.length > 0 && (
        <div className="rounded-xl border bg-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Queue — {queue.length} file(s)</h3>
            <Button variant="ghost" size="sm" onClick={() => setQueue([])} disabled={busy}>
              <Trash2 className="mr-1 h-3.5 w-3.5" />Clear
            </Button>
          </div>
          <div className="max-h-64 space-y-2 overflow-auto">
            {queue.map((item) => (
              <div key={item.id} className="flex items-center gap-3 rounded-lg border px-3 py-2 text-sm">
                <span className={`h-2 w-2 shrink-0 rounded-full ${
                  item.status === "done" ? "bg-emerald-500" : item.status === "error" ? "bg-red-500" : "bg-slate-300"
                }`} />
                <span className="min-w-0 flex-1 truncate">{item.file.name}</span>
                <span className="text-xs text-muted-foreground">{(item.file.size / 1024 / 1024).toFixed(1)} MB</span>
                {item.status === "done" && item.url && (
                  <a href={item.url} download={item.filename} className="text-blue-600 hover:underline" title={item.error}>
                    <Download className="h-4 w-4" />
                  </a>
                )}
                {item.status === "error" && <span className="text-xs text-red-600" title={item.error}>failed</span>}
                <button
                  onClick={() => setQueue((prev) => prev.filter((q) => q.id !== item.id))}
                  className="rounded p-0.5 text-muted-foreground hover:bg-muted"
                  disabled={busy}
                  aria-label="Remove"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 目标格式 + 转换 */}
      {queue.length > 0 && (
        <div className="rounded-xl border bg-card p-6">
          <h3 className="mb-3 text-sm font-semibold">Convert all to</h3>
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
            <p className="text-sm text-muted-foreground">No targets for this file type.</p>
          )}

          {isHeavy && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>LibreOffice WASM — about <strong>237MB</strong> download and ~80s first-time startup. Cached afterwards.</span>
            </div>
          )}

          <Button onClick={handleConvertAll} disabled={busy || !target} className="mt-5 w-full" size="lg">
            {busy ? (
              <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{phase || "Converting"} · {pct}%</>
            ) : (
              <><Download className="mr-2 h-4 w-4" />Convert {queue.length} file(s) locally</>
            )}
          </Button>

          {busy && (
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-blue-600 transition-all" style={{ width: `${pct}%` }} />
            </div>
          )}
          {error && <p className="mt-3 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
          {engineNote && !busy && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{engineNote}</span>
            </div>
          )}
          {doneCount > 0 && !busy && (
            <p className="mt-3 text-xs text-emerald-700 dark:text-emerald-400">
              ✓ {doneCount} file(s) converted — click the download icon on each row.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default UniversalConverterTool;
