"use client";

/**
 * Monitor Gradient Test — draws a two-colour gradient with a chosen number of
 * steps and states the largest 8-bit jump, which is what banding follows. The
 * canvas is exported through CanvasShell so a banding complaint can carry a PNG.
 */

import { useEffect, useRef, useState } from "react";
import { CanvasShell } from "@/components/tools/shells/CanvasShell";
import { gradientStops, gradeBanding, maxChannelJump } from "@/lib/tools-kit/display-test";

const W = 640;
const H = 260;

export default function MonitorGradientTestTool() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [from, setFrom] = useState("#101828");
  const [to, setTo] = useState("#f8fafc");
  const [steps, setSteps] = useState(64);
  const [banding, setBanding] = useState(false);

  const stops = gradientStops(from, to, steps);
  const jump = maxChannelJump(stops);
  const grade = gradeBanding(jump);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, W, H);
    const bandWidth = W / stops.length;
    // One flat band per stop: any visible step here is the step list being too
    // short for the range, not the display failing to interpolate.
    if (banding) {
      stops.forEach((colour, i) => {
        ctx.fillStyle = colour;
        ctx.fillRect(i * bandWidth, 0, Math.ceil(bandWidth), H / 2);
      });
      for (let i = 0; i < stops.length; i += 1) {
        ctx.fillStyle = stops[i];
        ctx.fillRect(0, H / 2 + (i * (H / 2)) / stops.length, W, Math.ceil((H / 2) / stops.length));
      }
    } else {
      const gradient = ctx.createLinearGradient(0, 0, W, 0);
      stops.forEach((colour, i) => gradient.addColorStop(i / (stops.length - 1), colour));
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, W, H / 2);
      const vertical = ctx.createLinearGradient(0, H / 2, 0, H);
      stops.forEach((colour, i) => vertical.addColorStop(i / (stops.length - 1), colour));
      ctx.fillStyle = vertical;
      ctx.fillRect(0, H / 2, W, H / 2);
    }

    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.fillRect(0, H / 2 - 11, 150, 22);
    ctx.fillStyle = "#111827";
    ctx.font = "12px sans-serif";
    ctx.fillText("← 左：平滑渐变｜上：平铺色阶 →", 6, H / 2 + 4);
  }, [stops, banding]);

  return (
    <CanvasShell
      width={W}
      height={H}
      canvasRef={canvasRef}
      alt="Horizontal and vertical gradient between the chosen colours"
      exportName="gradient-test"
      message={`${stops.length} 级 · 最大步长 ${jump}/255 · ${grade.grade === "smooth" ? "平滑" : grade.grade === "slight" ? "轻微分层" : "明显分层"}`}
      controls={
        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-4">
            <label className="flex flex-col gap-1 text-sm">
              起始色
              <input
                type="color"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
                className="h-9 w-16 rounded border border-input bg-background"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              结束色
              <input
                type="color"
                value={to}
                onChange={(event) => setTo(event.target.value)}
                className="h-9 w-16 rounded border border-input bg-background"
              />
            </label>
            <label className="flex flex-1 flex-col gap-1 text-sm">
              级数 {steps}
              <input
                type="range"
                min={2}
                max={64}
                value={steps}
                onChange={(event) => setSteps(Number(event.target.value))}
                className="w-full"
              />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={banding} onChange={(event) => setBanding(event.target.checked)} />
              平铺色阶（看断层）
            </label>
          </div>
          <p className="text-xs text-muted-foreground">{grade.note}</p>
        </div>
      }
      onReset={() => {
        setFrom("#101828");
        setTo("#f8fafc");
        setSteps(64);
        setBanding(false);
      }}
    />
  );
}
