"use client";

/**
 * Device Information — one screen of everything the browser is willing to tell
 * a page about the machine it runs on. Values that a browser hides on purpose
 * (screen size after fingerprinting protection, GPU strings) are shown as
 * "not exposed" rather than guessed.
 */

import { useEffect, useState } from "react";
import { Copy, Check, Monitor, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { copyText } from "@/lib/tools-kit/copy";
import type { ResultRow } from "@/lib/tools-kit/types";

type Groups = { title: string; rows: ResultRow[] }[];

function connectionInfo(): ResultRow[] {
  const connection = (navigator as unknown as { connection?: Record<string, unknown> }).connection;
  if (!connection) return [{ label: "Network type", value: "not exposed", hint: "Only Chromium browsers expose this" }];
  return [
    { label: "Effective type", value: String(connection.effectiveType ?? "unknown") },
    { label: "Downlink", value: connection.downlink ? `${connection.downlink} Mbit/s (estimate)` : "unknown" },
    { label: "Round-trip time", value: connection.rtt ? `${connection.rtt} ms (estimate)` : "unknown" },
    { label: "Data saver", value: connection.saveData ? "on" : "off" },
  ];
}

function gpuInfo(): ResultRow[] {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl") as WebGLRenderingContext | null;
    if (!gl) return [{ label: "WebGL", value: "unavailable" }];
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const vendor = ext ? String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL)) : "masked";
    const renderer = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "masked";
    return [
      { label: "WebGL vendor", value: vendor },
      { label: "WebGL renderer", value: renderer },
      { label: "Max texture size", value: `${gl.getParameter(gl.MAX_TEXTURE_SIZE)} px` },
    ];
  } catch {
    return [{ label: "WebGL", value: "blocked by this browser" }];
  }
}

function collect(): Groups {
  const nav = navigator as Navigator & { deviceMemory?: number; userAgentData?: { platform?: string; mobile?: boolean } };
  const screenInfo: ResultRow[] = [
    { label: "Screen", value: `${screen.width} × ${screen.height} CSS px` },
    { label: "Available area", value: `${screen.availWidth} × ${screen.availHeight} CSS px` },
    { label: "Colour depth", value: `${screen.colorDepth}-bit` },
    { label: "Device pixel ratio", value: `${window.devicePixelRatio}×`, hint: "Physical pixels per CSS pixel" },
    { label: "Window viewport", value: `${window.innerWidth} × ${window.innerHeight} CSS px` },
    { label: "Orientation", value: screen.orientation?.type ?? "unknown" },
  ];
  const system: ResultRow[] = [
    { label: "Platform", value: nav.userAgentData?.platform ?? nav.platform ?? "not exposed" },
    { label: "Form factor", value: nav.userAgentData ? (nav.userAgentData.mobile ? "mobile" : "desktop") : "not exposed" },
    { label: "CPU threads", value: nav.hardwareConcurrency ? String(nav.hardwareConcurrency) : "not exposed" },
    { label: "Device memory", value: nav.deviceMemory ? `≈ ${nav.deviceMemory} GB` : "not exposed", hint: "Rounded to a power of two by the browser" },
    { label: "Touch points", value: String(nav.maxTouchPoints ?? 0) },
    { label: "Languages", value: nav.languages?.join(", ") || nav.language },
    { label: "Time zone", value: Intl.DateTimeFormat().resolvedOptions().timeZone },
    { label: "User agent", value: nav.userAgent },
  ];
  const preferences: ResultRow[] = [
    { label: "Colour scheme", value: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light" },
    { label: "Reduced motion", value: matchMedia("(prefers-reduced-motion: reduce)").matches ? "prefers reduced" : "no preference" },
    { label: "Contrast", value: matchMedia("(prefers-contrast: more)").matches ? "more" : "standard" },
    { label: "Pointer", value: matchMedia("(pointer: fine)").matches ? "fine (mouse, trackpad)" : "coarse (touch)" },
    { label: "Hover", value: matchMedia("(hover: hover)").matches ? "supported" : "not supported" },
    { label: "Online", value: navigator.onLine ? "yes" : "no" },
  ];
  return [
    { title: "Display", rows: screenInfo },
    { title: "System", rows: system },
    { title: "Preferences", rows: preferences },
    { title: "Network", rows: connectionInfo() },
    { title: "Graphics", rows: gpuInfo() },
  ];
}

export default function DeviceInformationTool() {
  const [groups, setGroups] = useState<Groups>([]);
  const [copied, setCopied] = useState(false);

  const refresh = () => setGroups(collect());
  useEffect(() => {
    refresh();
  }, []);

  const asText = groups
    .map((group) => `[${group.title}]\n${group.rows.map((row) => `${row.label}: ${row.value}`).join("\n")}`)
    .join("\n\n");

  const copy = async () => setCopied(await copyText(asText));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Collected in this tab. Nothing is sent anywhere; refresh after rotating the device or changing a system setting.
        </p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={refresh}>
            <RefreshCw className="mr-2 h-4 w-4" /> Refresh
          </Button>
          <Button size="sm" onClick={copy} disabled={!groups.length}>
            {copied ? <Check className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}
            {copied ? "Copied" : "Copy all"}
          </Button>
        </div>
      </div>

      {groups.map((group) => (
        <Card key={group.title}>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Monitor className="h-4 w-4 text-muted-foreground" />
              {group.title}
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y">
            {group.rows.map((row) => (
              <div key={row.label} className="grid gap-1 py-2 sm:grid-cols-[200px_1fr]">
                <span className="text-sm text-muted-foreground">{row.label}</span>
                <span className="text-sm font-mono break-all">
                  {row.value}
                  {row.hint ? <span className="ml-2 font-sans text-xs text-muted-foreground">{row.hint}</span> : null}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
