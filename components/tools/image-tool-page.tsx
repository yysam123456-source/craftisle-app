"use client";

import { useState, useCallback, useEffect } from "react";
import { Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Zap } from "lucide-react";
import type { ToolClientMeta } from "@/lib/image-tools";
import { ImageUpload } from "./image-upload";
import { ImageCompare } from "./image-compare";
import {
  settingsComponents,
  OneClickSettings,
} from "./settings";
import { processImage } from "@/lib/engines/canvas";
import { toolParamsToOp } from "@/lib/engines/tool-op";
import { FileBar } from "./FileBar";
import { NextStepsPanel } from "./NextStepsPanel";
import { useFileStoreSafe } from "@/lib/file-store/context";

interface ImageToolPageProps {
  toolId: string;
  definition: ToolClientMeta;
  /** `{ slug: title }` map built on the server — NextStepsPanel only needs
   *  titles, and importing toolMeta here would ship every tool's FAQ text. */
  toolTitles?: Record<string, string>;
}

/** URL 预设：从 searchParams 读取参数（?w=900&h=383&fit=cover&q=82） */
function presetFromUrl(sp: URLSearchParams): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const keyMap: Record<string, string> = {
    w: "width", h: "height", q: "quality", fmt: "format",
    x: "x", y: "y", angle: "angle", size: "size", color: "color",
    brightness: "brightness", saturation: "saturation", contrast: "contrast",
    preset: "preset", count: "count", text: "text",
  };
  sp.forEach((value, key) => {
    const mapped = keyMap[key] || key;
    if (["width", "height", "x", "y", "angle", "size", "quality", "count", "brightness", "saturation", "contrast", "hue", "opacity", "fontSize", "padding"].includes(mapped)) {
      const num = Number(value);
      if (!Number.isNaN(num)) out[mapped] = num;
    } else {
      out[mapped] = value;
    }
  });
  return out;
}

export function ImageToolPage({ toolId, definition, toolTitles = {} }: ImageToolPageProps) {
  // 从 window.location 读取（而非 useSearchParams）—— 避免 SSR 阶段的 Suspense 要求，
  // 工具页是静态预渲染的，URL 预设只在客户端生效即可。
  const [file, setFile] = useState<File | null>(null);
  const [params, setParams] = useState<Record<string, unknown>>(() =>
    typeof window !== "undefined" ? presetFromUrl(new URLSearchParams(window.location.search)) : {},
  );
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Result state
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultFilename, setResultFilename] = useState<string | null>(null);
  const [resultSize, setResultSize] = useState<number | null>(null);
  const [resultMetadata, setResultMetadata] = useState<Record<string, unknown> | null>(null);
  const [originalPreview, setOriginalPreview] = useState<string | null>(null);

  const SettingsComponent = settingsComponents[toolId] || OneClickSettings;
  const store = useFileStoreSafe();

  const handleUpload = useCallback(
    (f: File) => {
      setFile(f);
      setError(null);
      setResultUrl(null);
      setResultFilename(null);
      setResultMetadata(null);

      // Generate preview
      const reader = new FileReader();
      reader.onload = (e) => setOriginalPreview(e.target?.result as string);
      reader.readAsDataURL(f);
    },
    [],
  );

  // 接住 UniversalDrop / 上一个工具交出的文件 —— 用户不需要重新选择
  useEffect(() => {
    if (store?.incoming && !file) {
      handleUpload(store.incoming);
      store.consume();
    }
  }, [store, file, handleUpload]);

  const handleClear = useCallback(() => {
    setFile(null);
    setOriginalPreview(null);
    setResultUrl(null);
    setResultFilename(null);
    setResultMetadata(null);
    setError(null);
  }, []);

  const handleProcess = useCallback(async () => {
    if (!file) return;

    setProcessing(true);
    setError(null);

    try {
      // 🔒 全部本地处理 —— 文件不离开浏览器，无 4MB 限制，无上传前预压缩
      const op = toolParamsToOp(toolId, params);
      const result = await processImage(file, op);

      if (result.mimeType === "application/json") {
        // metadata-only tools (info, color-palette)
        setResultMetadata(result.metadata ?? {});
        setResultUrl(null);
        setResultFilename(null);
        setResultSize(null);
      } else if (result.blob) {
        const url = URL.createObjectURL(result.blob);
        setResultUrl(url);
        setResultSize(result.blob.size);
        setResultFilename(result.filename);
        setResultMetadata(result.metadata ?? null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Processing failed");
    } finally {
      setProcessing(false);
    }
  }, [file, params, toolId]);

  // Check if this is a metadata-only tool
  const isMetadataOnly = !resultUrl && resultMetadata;

  return (
    <div className="mx-auto max-w-4xl space-y-8 py-8">
      <FileBar />
      {/* Tool Header */}
      <div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">Image</Badge>
          <Badge variant="outline" className="font-mono text-xs">
            {toolId}
          </Badge>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          <span className="font-medium text-emerald-700">🔒 Local — file never leaves your device.</span>{" "}
          Processing runs entirely in your browser with Canvas. No upload, no size limit, no account.
        </p>
      </div>

      {/* Upload */}
      <ImageUpload
        acceptTypes={definition.acceptTypes}
        maxFileSize={definition.maxFileSize}
        onUpload={handleUpload}
        onClear={handleClear}
        file={file}
        toolName={toolId}
      />

      {/* Settings */}
      {file && (
        <div className="rounded-xl border bg-card p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">Settings</h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                const qs = new URLSearchParams();
                const rev: Record<string, string> = {
                  width: "w", height: "h", quality: "q", format: "fmt",
                };
                Object.entries(params).forEach(([k, v]) => {
                  if (v !== undefined && v !== "") qs.set(rev[k] || k, String(v));
                });
                const url = `${window.location.origin}${window.location.pathname}?${qs.toString()}`;
                void navigator.clipboard?.writeText(url);
              }}
              className="text-xs"
            >
              <Link2 className="mr-1 h-3.5 w-3.5" />
              Copy preset link
            </Button>
          </div>
          <SettingsComponent params={params} onChange={setParams} />

          <Button
            onClick={handleProcess}
            disabled={processing}
            className="mt-6 w-full"
            size="lg"
          >
            {processing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Zap className="mr-2 h-4 w-4" />
                Process Image
              </>
            )}
          </Button>

          {error && (
            <div className="mt-4 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}
        </div>
      )}

      {/* Metadata-only result (info, color-palette) */}
      {isMetadataOnly && (
        <div className="rounded-xl border bg-card p-6">
          <h3 className="mb-4 text-sm font-semibold">Result</h3>
          <pre className="overflow-auto rounded-lg bg-muted p-4 text-sm">
            {JSON.stringify(resultMetadata, null, 2)}
          </pre>
        </div>
      )}

      {/* Image comparison result */}
      {resultUrl && originalPreview && (
        <ImageCompare
          original={originalPreview}
          resultUrl={resultUrl}
          resultFilename={resultFilename}
          resultSize={resultSize}
          metadata={resultMetadata}
        />
      )}

      {/* 结果页「继续处理这个文件」—— Filee 甜甜圈的 Web 版 */}
      {file && (
        <NextStepsPanel
          mime={file.type || "image/png"}
          filename={file.name}
          toolTitles={toolTitles}
        />
      )}
    </div>
  );
}
