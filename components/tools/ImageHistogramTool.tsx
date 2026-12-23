"use client";

/** Image histogram: 256-bin channel curves, clipping shares and the mean luminance. */

import { useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { histogramFromRgba, histogramPercent, type Histogram } from "@/lib/tools-kit/imaging";
import { MAX_BYTES } from "@/lib/tools-kit/types";

const CHANNELS: { key: "luma" | "red" | "green" | "blue"; label: string; className: string }[] = [
  { key: "luma", label: "亮度", className: "text-foreground" },
  { key: "red", label: "红", className: "text-red-500" },
  { key: "green", label: "绿", className: "text-emerald-500" },
  { key: "blue", label: "蓝", className: "text-blue-500" },
];

export default function ImageHistogramTool() {
  return (
    <FileDropShell
      accept="image/*"
      maxBytes={MAX_BYTES.image}
      maxFiles={1}
      instructions="Read the tonal distribution of an image without uploading it. Large files are downscaled before counting, so the shape is right even when the sample is smaller."
      renderResult={(files) => <Analyser file={files[0]} />}
    />
  );
}

function Analyser({ file }: { file: File }) {
  const [hist, setHist] = useState<Histogram | null>(null);
  const [dimensions, setDimensions] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const bitmap = await createImageBitmap(file);
      const maxSide = 800;
      const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("这台设备的浏览器没有可用的 2D 画布。");
      context.drawImage(bitmap, 0, 0, width, height);
      const data = context.getImageData(0, 0, width, height).data;
      setHist(histogramFromRgba(data));
      setDimensions(`${bitmap.width} × ${bitmap.height}（按 ${width} × ${height} 采样）`);
      bitmap.close();
    } catch (cause) {
      setError((cause as Error).message);
      setHist(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{file.name}</p>
      <Button size="sm" onClick={run} disabled={busy}>
        {busy ? "统计中…" : "计算直方图"}
      </Button>
      {error ? <p className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">{error}</p> : null}
      {hist ? (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground tabular-nums">{dimensions}</p>
          <svg viewBox="0 0 256 100" className="h-40 w-full rounded-md border bg-background" preserveAspectRatio="none" role="img" aria-label="直方图">
            {CHANNELS.map((channel) => {
              const values = histogramPercent(hist[channel.key]);
              const path = values.map((value, index) => `${index === 0 ? "M" : "L"} ${index} ${100 - value}`).join(" ");
              return <path key={channel.key} d={path} fill="none" stroke="currentColor" strokeWidth="0.6" className={channel.className} />;
            })}
          </svg>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["平均亮度", hist.meanLuma.toFixed(1)],
              ["高光溢出", `${(hist.clippedHighlights * 100).toFixed(2)}%`],
              ["暗部死黑", `${(hist.clippedShadows * 100).toFixed(2)}%`],
              ["采样像素", hist.pixels.toLocaleString("zh-CN")],
            ].map(([label, value]) => (
              <div key={label} className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-0.5 text-sm font-medium tabular-nums">{value}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {hist.clippedHighlights > 0.02
              ? "高光有可见的大片溢出：白色细节已经压平，后期拉不回来。"
              : hist.clippedShadows > 0.05
                ? "暗部面积偏大：阴影里可能还有信息，提亮前先确认噪点。"
                : "两端溢出都在正常范围，影调基本落在中间。"}
          </p>
        </div>
      ) : null}
    </div>
  );
}
