"use client";

/**
 * Online Ruler — a real-world ruler drawn with CSS pixels, calibrated to the
 * screen by matching a known object (a bank card is 85.6 mm wide). Without
 * calibration the ruler shows CSS pixels, which is honest but usually too small.
 */

import { useState } from "react";
import { Ruler as RulerIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { rulerScale } from "@/lib/tools-kit/device-metrics";

const DEFAULT_MEASURED = 324; // typical CSS px across a bank card on a 96 dpi laptop

export default function OnlineRulerTool() {
  const [unit, setUnit] = useState<"cm" | "in">("cm");
  const [knownMm, setKnownMm] = useState("85.6");
  const [measured, setMeasured] = useState(String(DEFAULT_MEASURED));
  const [calibrating, setCalibrating] = useState(false);

  const scale = rulerScale(Number(knownMm), Number(measured));
  const pxPerStep = scale ? (unit === "cm" ? scale.pxPerCm : scale.pxPerCm * 2.54) / 10 : 3.78;
  const stepLabel = unit === "cm" ? "mm" : "1/10 in";
  const ticks = 200; // 20 cm or 8 in of ruler, 1 mm or 0.1 in apart

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex rounded-md border p-1">
          {(["cm", "in"] as const).map((option) => (
            <Button
              key={option}
              size="sm"
              variant={unit === option ? "default" : "ghost"}
              onClick={() => setUnit(option)}
            >
              {option === "cm" ? "Centimetres" : "Inches"}
            </Button>
          ))}
        </div>
        <Button variant="outline" size="sm" onClick={() => setCalibrating((value) => !value)}>
          {calibrating ? "Hide calibration" : "Calibrate first"}
        </Button>
        {scale ? (
          <span className="text-xs text-muted-foreground">
            {scale.pxPerCm.toFixed(2)} px per cm · {scale.mmPerPx.toFixed(4)} mm per CSS px
          </span>
        ) : null}
      </div>

      {calibrating ? (
        <Card>
          <CardContent className="space-y-4 py-5">
            <p className="text-sm text-muted-foreground">
              Hold a bank card (85.6 mm wide) against the screen and adjust the slider until the outline below matches it
              exactly. Every browser reports CSS pixels at 96 per inch, so this is the only way to get real units.
            </p>
            <div className="flex items-center gap-4">
              <Label htmlFor="measured" className="w-32 shrink-0 text-sm">
                Card on screen
              </Label>
              <input
                id="measured"
                type="range"
                min={120}
                max={720}
                value={Number(measured)}
                onChange={(event) => setMeasured(event.target.value)}
                className="flex-1"
              />
              <Input
                className="w-24"
                value={measured}
                inputMode="numeric"
                onChange={(event) => setMeasured(event.target.value)}
              />
              <span className="w-8 text-sm text-muted-foreground">px</span>
            </div>
            <div className="flex items-center gap-4">
              <Label htmlFor="known" className="w-32 shrink-0 text-sm">
                Real width
              </Label>
              <Input
                id="known"
                className="w-28"
                value={knownMm}
                inputMode="decimal"
                onChange={(event) => setKnownMm(event.target.value)}
              />
              <span className="text-sm text-muted-foreground">
                mm — change it if you calibrate with a coin or a sheet of paper instead
              </span>
            </div>
            <div
              className="flex h-24 items-center justify-center rounded-md border-2 border-primary/60 bg-primary/5 text-xs text-primary"
              style={{ width: `${Number(measured) || 0}px` }}
            >
              card width
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="overflow-x-auto pb-2">
        <div className="relative h-20 border-b-2 border-foreground/70" style={{ width: `${ticks * pxPerStep}px` }}>
          {Array.from({ length: ticks + 1 }).map((_, index) => {
            const major = index % 10 === 0;
            const mid = index % 5 === 0;
            return (
              <div key={index} className="absolute bottom-0" style={{ left: `${index * pxPerStep}px` }}>
                <div
                  className={major ? "w-px bg-foreground/80" : "w-px bg-foreground/40"}
                  style={{ height: major ? 34 : mid ? 22 : 14 }}
                />
                {major ? (
                  <span className="absolute -translate-x-1/2 whitespace-nowrap pt-1 text-[11px] text-muted-foreground">
                    {unit === "cm" ? index / 10 : index / 100}
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <RulerIcon className="h-4 w-4" />
        Small ticks are {stepLabel}. Numbers are {unit === "cm" ? "centimetres" : "inches"}. Zooming the page invalidates
        the calibration — set the zoom back to 100% and recalibrate.
      </p>
    </div>
  );
}
