"use client";

/** SVG to PNG — rasterise at a chosen size. */

import { useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { parseSvgSize, planRaster, type SvgSize } from "@/lib/tools-kit/svg-raster";
import { MAX_BYTES } from "@/lib/tools-kit/types";

interface Rendered {
  blob: Blob;
  width: number;
  height: number;
  capped: boolean;
}

export default function SvgToPngConverterTool() {
  return (
    <FileDropShell
      accept=".svg,image/svg+xml"
      maxBytes={MAX_BYTES.text}
      maxFiles={1}
      instructions="Turn an SVG into a PNG at a size you pick. The intrinsic size comes from width/height, or from the viewBox when the file has none — which is why the same SVG exports at wildly different sizes in different tools."
      renderResult={(files, { clear }) => <Renderer file={files[0]} clear={clear} />}
    />
  );
}

function Renderer({ file, clear }: { file: File; clear: () => void }) {
  const [size, setSize] = useState<SvgSize | null>(null);
  const [scale, setScale] = useState(2);
  const [background, setBackground] = useState<"transparent" | "white">("transparent");
  const [rendered, setRendered] = useState<Rendered | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const text = await file.text();
      const intrinsic = parseSvgSize(text);
      setSize(intrinsic);
      const plan = planRaster(intrinsic, scale);

      const url = URL.createObjectURL(new Blob([text], { type: "image/svg+xml" }));
      try {
        const image = new Image();
        image.decoding = "sync";
        await new Promise<void>((resolve, reject) => {
          image.onload = () => resolve();
          image.onerror = () => reject(new Error("浏览器无法解码这个 SVG，可能引用了外部资源或脚本。"));
          image.src = url;
        });

        const canvas = document.createElement("canvas");
        canvas.width = plan.width;
        canvas.height = plan.height;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("这台设备的浏览器没有可用的 2D 画布。");
        if (background === "white") {
          context.fillStyle = "#ffffff";
          context.fillRect(0, 0, plan.width, plan.height);
        }
        context.drawImage(image, 0, 0, plan.width, plan.height);

        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
        if (!blob) throw new Error("画布无法导出 PNG，可能是尺寸超出内存。");
        setRendered({ blob, width: plan.width, height: plan.height, capped: plan.capped });
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch (cause) {
      setError((cause as Error).message);
      setRendered(null);
    } finally {
      setBusy(false);
    }
  }

  const basisLabel = size
    ? size.basis === "width-height"
      ? "来自 width/height"
      : size.basis === "viewBox"
        ? "来自 viewBox"
        : "文件没写尺寸，按 1024×1024 处理"
    : "";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          倍率
          <select value={scale} onChange={(event) => setScale(Number(event.target.value))} className="rounded-md border border-input bg-background px-2 py-1 text-sm">
            {[1, 2, 3, 4].map((value) => <option key={value} value={value}>{value}×</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          背景
          <select value={background} onChange={(event) => setBackground(event.target.value as "transparent" | "white")} className="rounded-md border border-input bg-background px-2 py-1 text-sm">
            <option value="transparent">透明</option>
            <option value="white">白色</option>
          </select>
        </label>
        <Button onClick={run} disabled={busy}>{busy ? "转换中…" : "转成 PNG"}</Button>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      {rendered && size && (
        <div className="space-y-3">
          <p className="text-sm">
            {rendered.width} × {rendered.height} px，{fmtBytes(rendered.blob.size)}。原始尺寸 {size.width} × {size.height}（{basisLabel}）。
          </p>
          {rendered.capped && <p className="text-xs text-amber-600">尺寸太大，已按像素上限缩放，避免浏览器分配超限内存。</p>}
          <Button size="sm" onClick={() => downloadBlob(rendered.blob, `${file.name.replace(/\.svg$/i, "")}.png`)}>下载 PNG</Button>
          <p className="text-xs text-muted-foreground">
            字体按你系统里已安装的渲染，和设计工具里的效果可能略有差异；引用了外部图片或字体的 SVG 需要先内嵌。
          </p>
        </div>
      )}
    </div>
  );
}
