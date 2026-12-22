"use client";

/**
 * GPU Information — the strings WebGL exposes about the driver, plus the
 * numeric limits a bug report actually needs. The tier comes from the limits,
 * because the name is the field browsers and drivers fake most often.
 */

import { useEffect, useState } from "react";
import { Copy, Cpu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatGlReport, inferTier, type GlSnapshot } from "@/lib/tools-kit/display-test";

const LIMIT_KEYS = [
  "MAX_TEXTURE_SIZE",
  "MAX_RENDERBUFFER_SIZE",
  "MAX_VIEWPORT_DIMS",
  "MAX_VERTEX_ATTRIBS",
  "MAX_VARYING_VECTORS",
  "MAX_COMBINED_TEXTURE_IMAGE_UNITS",
  "MAX_FRAGMENT_UNIFORM_VECTORS",
];

function readGl(): GlSnapshot | null {
  const canvas = document.createElement("canvas");
  const gl = (canvas.getContext("webgl2") ?? canvas.getContext("webgl")) as WebGLRenderingContext | null;
  if (!gl) return null;
  const debug = gl.getExtension("WEBGL_debug_renderer_info");
  const limits: Record<string, number | string | null> = {};
  for (const key of LIMIT_KEYS) {
    const value = gl.getParameter(gl[key as keyof WebGLRenderingContext] as number);
    if (Array.isArray(value) || (value && typeof value === "object" && "length" in (value as object))) {
      const dims = value as unknown as Int32Array;
      limits[key] = `${dims[0]} × ${dims[1]}`;
    } else {
      limits[key] = typeof value === "number" ? value : String(value ?? "不可用");
    }
  }
  return {
    vendor: (gl.getParameter(gl.VENDOR) as string) ?? null,
    renderer: (gl.getParameter(gl.RENDERER) as string) ?? null,
    unmaskedVendor: debug ? (gl.getParameter(debug.UNMASKED_VENDOR_WEBGL) as string) : null,
    unmaskedRenderer: debug ? (gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) as string) : null,
    limits,
    extensionsUnavailable: !debug,
  };
}

export default function GpuInformationTool() {
  const [snap, setSnap] = useState<GlSnapshot | null>(null);
  const [supported, setSupported] = useState<boolean | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const result = readGl();
      setSnap(result);
      setSupported(result !== null);
    } catch {
      setSupported(false);
    }
  }, []);

  const report = snap ? formatGlReport(snap) : "";
  const tier = snap ? inferTier(snap.limits) : null;

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Cpu className="h-4 w-4 text-muted-foreground" />
            {snap?.unmaskedRenderer ?? snap?.renderer ?? "读取中…"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {supported === false ? (
            <p className="text-sm text-muted-foreground">
              本页读不到 WebGL 上下文。可能原因：浏览器禁用了硬件加速、显卡驱动过旧，或当前是无 GPU 的远程会话。
            </p>
          ) : null}
          {tier ? (
            <p className="text-sm">
              <span className="font-medium">{tier.tier.toUpperCase()}</span> — {tier.reason}
            </p>
          ) : null}
          {snap ? (
            <pre className="max-h-80 overflow-auto rounded-md border bg-muted/40 p-3 text-xs whitespace-pre-wrap">{report}</pre>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={!snap}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(report);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                } catch {
                  setCopied(false);
                }
              }}
            >
              <Copy className="mr-2 h-4 w-4" />
              {copied ? "已复制" : "复制报告"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        说明：Firefox、Safari 及开启防追踪的浏览器会隐藏真实型号，此时“不可用”或通用名称属正常现象。等级判定只看纹理与 varying 上限，不看型号字符串。
      </p>
    </div>
  );
}
