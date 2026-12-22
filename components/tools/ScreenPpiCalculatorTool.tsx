"use client";

/**
 * Screen Size & PPI Calculator — resolution plus diagonal in, physical metrics
 * out. The maths lives in `lib/tools-kit/device-metrics.ts` so the same numbers
 * are covered by unit tests.
 */

import { useMemo, useState } from "react";
import { Ruler } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { screenMetrics } from "@/lib/tools-kit/device-metrics";

const PRESETS = [
  { label: "24″ 1920×1080", w: 1920, h: 1080, d: 24 },
  { label: "27″ 2560×1440", w: 2560, h: 1440, d: 27 },
  { label: '13″ 2560×1600', w: 2560, h: 1600, d: 13.3 },
  { label: '15″ 2880×1800', w: 2880, h: 1800, d: 15.4 },
  { label: '6.1″ 1179×2556', w: 1179, h: 2556, d: 6.1 },
  { label: '11″ 2360×1640', w: 2360, h: 1640, d: 11 },
];

export default function ScreenPpiCalculatorTool() {
  const [width, setWidth] = useState("2560");
  const [height, setHeight] = useState("1440");
  const [diagonal, setDiagonal] = useState("27");

  const metrics = useMemo(
    () => screenMetrics(Number(width), Number(height), Number(diagonal)),
    [width, height, diagonal]
  );

  const useThisScreen = () => {
    setWidth(String(Math.round(window.screen.width * window.devicePixelRatio)));
    setHeight(String(Math.round(window.screen.height * window.devicePixelRatio)));
  };

  const rows = metrics
    ? [
        { label: "Pixels per inch", value: metrics.ppi.toFixed(1), hint: "higher is sharper at the same distance" },
        { label: "Dot pitch", value: `${metrics.dotPitchMm.toFixed(4)} mm`, hint: "distance between pixel centres" },
        { label: "Physical size", value: `${metrics.widthCm} × ${metrics.heightCm} cm` },
        { label: "Diagonal", value: `${metrics.diagonalCm} cm` },
        { label: "Aspect ratio", value: metrics.aspect },
        { label: "Pixel count", value: `${metrics.megapixels} MP` },
      ]
    : [];

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Ruler className="h-4 w-4 text-muted-foreground" /> Resolution and diagonal
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="ppi-width">Width (px)</Label>
              <Input id="ppi-width" inputMode="numeric" value={width} onChange={(event) => setWidth(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ppi-height">Height (px)</Label>
              <Input id="ppi-height" inputMode="numeric" value={height} onChange={(event) => setHeight(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ppi-diagonal">Diagonal (inch)</Label>
              <Input id="ppi-diagonal" inputMode="decimal" value={diagonal} onChange={(event) => setDiagonal(event.target.value)} />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {PRESETS.map((preset) => (
              <Button
                key={preset.label}
                variant="outline"
                size="sm"
                onClick={() => {
                  setWidth(String(preset.w));
                  setHeight(String(preset.h));
                  setDiagonal(String(preset.d));
                }}
              >
                {preset.label}
              </Button>
            ))}
            <Button variant="ghost" size="sm" onClick={useThisScreen}>
              Use this screen&apos;s resolution
            </Button>
          </div>
        </CardContent>
      </Card>

      {!metrics ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          Enter a positive width, height and diagonal.
        </p>
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{metrics.ppi.toFixed(1)} PPI</CardTitle>
          </CardHeader>
          <CardContent className="divide-y">
            {rows.map((row) => (
              <div key={row.label} className="grid gap-1 py-2 sm:grid-cols-[180px_1fr]">
                <span className="text-sm text-muted-foreground">{row.label}</span>
                <span className="font-mono text-sm">
                  {row.value}
                  {row.hint ? <span className="ml-2 font-sans text-xs text-muted-foreground">{row.hint}</span> : null}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
