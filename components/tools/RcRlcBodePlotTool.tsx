"use client";

/** Bode plot for a first-order RC/RL network or a series RLC band-pass. */

import { useEffect, useMemo, useRef, useState } from "react";
import { CanvasShell } from "@/components/tools/shells/CanvasShell";
import {
  cutoffHz, decadeTicks, defaultSpan, eng, resonantHz, sampleResponse,
  type FilterKind, type FilterParts, type Point,
} from "@/lib/tools-kit/electronics";

const KINDS: { value: FilterKind; label: string }[] = [
  { value: "rc-low", label: "RC 低通（输出在 C）" },
  { value: "rc-high", label: "RC 高通（输出在 R）" },
  { value: "rl-low", label: "RL 低通（输出在 R）" },
  { value: "rl-high", label: "RL 高通（输出在 L）" },
  { value: "rlc-band", label: "RLC 串联带通（输出在 R）" },
];

const WIDTH = 760;
const HEIGHT = 460;
const PAD = { left: 58, right: 18, top: 24, bottom: 40 };

function parseValue(input: string): number {
  const text = input.trim().toLowerCase().replace(/[,\s]/g, "");
  if (!text) return Number.NaN;
  const match = /^(-?\d*\.?\d+)([a-zµ]*)$/.exec(text);
  if (!match) return Number.NaN;
  const scale: Record<string, number> = { "": 1, p: 1e-12, n: 1e-9, u: 1e-6, "µ": 1e-6, m: 1e-3, k: 1e3, meg: 1e6 };
  const factor = scale[match[2]];
  return factor === undefined ? Number.NaN : Number(match[1]) * factor;
}

function draw(ctx: CanvasRenderingContext2D, points: Point[], fMin: number, fMax: number, kind: FilterKind) {
  const plotW = WIDTH - PAD.left - PAD.right;
  const totalH = HEIGHT - PAD.top - PAD.bottom;
  const magH = Math.round(totalH * 0.62);
  const phaseTop = PAD.top + magH + 34;
  const phaseH = totalH - magH - 34;
  const midPhase = phaseTop + phaseH / 2;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const logMin = Math.log10(fMin);
  const logMax = Math.log10(fMax);
  const xOf = (hz: number) => PAD.left + ((Math.log10(Math.max(hz, fMin)) - logMin) / (logMax - logMin || 1)) * plotW;

  const dbs = points.map((point) => point.db);
  const rawMax = Math.max(6, Math.ceil((Math.max(...dbs) + 3) / 6) * 6);
  const rawMin = Math.min(-24, Math.floor((Math.min(...dbs) - 3) / 12) * 12);
  const yOf = (db: number) => PAD.top + ((rawMax - db) / (rawMax - rawMin || 1)) * magH;

  // Grid
  ctx.strokeStyle = "#e5e7eb";
  ctx.lineWidth = 1;
  ctx.font = "11px ui-sans-serif, system-ui, sans-serif";
  ctx.fillStyle = "#6b7280";

  for (const tick of decadeTicks(fMin, fMax)) {
    const x = xOf(tick);
    ctx.beginPath();
    ctx.moveTo(x, PAD.top);
    ctx.lineTo(x, PAD.top + magH);
    ctx.moveTo(x, phaseTop);
    ctx.lineTo(x, phaseTop + phaseH);
    ctx.stroke();
    const mantissa = Math.round(tick / 10 ** Math.floor(Math.log10(tick)));
    const exp = Math.floor(Math.log10(tick));
    const label = exp >= 3 && exp % 3 === 0 ? `${mantissa}e${exp}` : `1e${exp}`;
    ctx.fillText(label, x - 12, HEIGHT - 16);
  }

  for (let db = rawMin; db <= rawMax; db += 6) {
    const y = yOf(db);
    ctx.beginPath();
    ctx.moveTo(PAD.left, y);
    ctx.lineTo(PAD.left + plotW, y);
    ctx.stroke();
    ctx.fillText(`${db}`, 6, y + 3);
  }

  // Axes
  ctx.strokeStyle = "#111827";
  ctx.beginPath();
  ctx.moveTo(PAD.left, PAD.top);
  ctx.lineTo(PAD.left, PAD.top + magH);
  ctx.lineTo(PAD.left + plotW, PAD.top + magH);
  ctx.moveTo(PAD.left, phaseTop);
  ctx.lineTo(PAD.left, phaseTop + phaseH);
  ctx.stroke();
  ctx.fillText("dB", 6, PAD.top - 8);
  ctx.fillText("相位 °", 2, phaseTop - 8);
  ctx.fillText("Hz", PAD.left + plotW - 10, HEIGHT - 16);

  // Magnitude trace
  ctx.strokeStyle = "#2563eb";
  ctx.lineWidth = 2;
  ctx.beginPath();
  points.forEach((point, index) => {
    const x = xOf(point.hz);
    const y = yOf(point.db);
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // −3 dB reference
  const y3 = yOf(-3.0103);
  if (y3 > PAD.top && y3 < PAD.top + magH) {
    ctx.strokeStyle = "#f59e0b";
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD.left, y3);
    ctx.lineTo(PAD.left + plotW, y3);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#b45309";
    ctx.fillText("−3 dB", PAD.left + plotW - 40, y3 - 4);
  }

  // Phase trace
  ctx.strokeStyle = "#059669";
  ctx.lineWidth = 2;
  ctx.beginPath();
  points.forEach((point, index) => {
    const x = xOf(point.hz);
    const y = midPhase - (Math.max(-180, Math.min(180, point.deg)) / 180) * (phaseH / 2);
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  ctx.strokeStyle = "#d1d5db";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD.left, midPhase);
  ctx.lineTo(PAD.left + plotW, midPhase);
  ctx.stroke();
  ctx.fillStyle = "#6b7280";
  ctx.fillText("+90", 20, phaseTop + 8);
  ctx.fillText("0", 32, midPhase + 4);
  ctx.fillText("−90", 20, phaseTop + phaseH - 2);

  ctx.fillStyle = "#111827";
  ctx.font = "12px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText(KINDS.find((item) => item.value === kind)?.label ?? "", PAD.left, 16);
}

export default function RcRlcBodePlotTool() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [kind, setKind] = useState<FilterKind>("rc-low");
  const [r, setR] = useState("1k");
  const [c, setC] = useState("100n");
  const [l, setL] = useState("10m");

  const parts: FilterParts = useMemo(() => ({ r: parseValue(r), c: parseValue(c), l: parseValue(l) }), [r, c, l]);
  const usesC = kind === "rc-low" || kind === "rc-high" || kind === "rlc-band";
  const usesL = kind === "rl-low" || kind === "rl-high" || kind === "rlc-band";

  const { points, span, note } = useMemo(() => {
    const valid = parts.r > 0 && (!usesC || parts.c > 0) && (!usesL || parts.l > 0);
    if (!valid) return { points: [] as Point[], span: { fMin: 1, fMax: 1e6 }, note: "电阻（以及该电路需要的 C 或 L）必须大于 0。" };
    const range = defaultSpan(kind, parts);
    const sampled = sampleResponse(kind, parts, range.fMin, range.fMax, 260);
    const corner = kind === "rlc-band" ? resonantHz(parts) : cutoffHz(kind, parts);
    const label = kind === "rlc-band" ? "谐振" : "截止";
    return {
      points: sampled,
      span: range,
      note: `${label}频率 ${eng(corner, "Hz")} · 范围 ${eng(range.fMin, "Hz")} – ${eng(range.fMax, "Hz")}`,
    };
  }, [kind, parts, usesC, usesL]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (canvas.width !== WIDTH) canvas.width = WIDTH;
    if (canvas.height !== HEIGHT) canvas.height = HEIGHT;
    if (!points.length) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      return;
    }
    draw(ctx, points, span.fMin, span.fMax, kind);
  }, [points, span, kind]);

  return (
    <CanvasShell
      width={WIDTH}
      height={HEIGHT}
      canvasRef={canvasRef}
      alt="Bode plot of the selected filter"
      exportName="bode-plot"
      message={note}
      controls={
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex items-center gap-1.5">
              电路
              <select
                value={kind}
                onChange={(event) => setKind(event.target.value as FilterKind)}
                className="rounded-md border border-input bg-background px-2 py-1"
              >
                {KINDS.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1.5">
              R
              <input value={r} onChange={(event) => setR(event.target.value)} className="w-20 rounded-md border border-input bg-background px-2 py-1 font-mono" aria-label="电阻" />
            </label>
            {usesC ? (
              <label className="flex items-center gap-1.5">
                C
                <input value={c} onChange={(event) => setC(event.target.value)} className="w-20 rounded-md border border-input bg-background px-2 py-1 font-mono" aria-label="电容" />
              </label>
            ) : null}
            {usesL ? (
              <label className="flex items-center gap-1.5">
                L
                <input value={l} onChange={(event) => setL(event.target.value)} className="w-20 rounded-md border border-input bg-background px-2 py-1 font-mono" aria-label="电感" />
              </label>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">支持 1k / 100n / 4.7u / 10m 这类写法，单位分别是 Ω、F、H。</p>
        </div>
      }
      onReset={() => {
        setKind("rc-low");
        setR("1k");
        setC("100n");
        setL("10m");
      }}
    />
  );
}
