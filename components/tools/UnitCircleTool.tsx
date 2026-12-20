"use client";

/**
 * Unit Circle — an angle slider with degree/radian display and the sine, cosine
 * and tangent values for that angle.
 */

import { useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { fmt } from "@/lib/tools-kit/format";
import { unitCircleSvg } from "@/lib/tools-kit/svg-chart";

/** Which quadrant the angle lands in, counting from the positive x-axis. */
function quadrantOf(degrees: number): string {
  const normalized = ((degrees % 360) + 360) % 360;
  if (normalized === 0) return "on the positive x-axis";
  if (normalized === 90) return "on the positive y-axis";
  if (normalized === 180) return "on the negative x-axis";
  if (normalized === 270) return "on the negative y-axis";
  if (normalized < 90) return "quadrant I";
  if (normalized < 180) return "quadrant II";
  if (normalized < 270) return "quadrant III";
  return "quadrant IV";
}

export default function UnitCircleTool() {
  const [angleDeg, setAngleDeg] = useState(30);
  const [showRadians, setShowRadians] = useState(false);

  const radians = (angleDeg * Math.PI) / 180;
  const sin = Math.sin(radians);
  const cos = Math.cos(radians);
  const tan = Math.tan(radians);
  const normalized = ((angleDeg % 360) + 360) % 360;
  // tan is undefined at 90° + 180k, where cos is (numerically) zero.
  const tangentUndefined = Math.abs(cos) < 1e-12;

  const svg = unitCircleSvg({ angleDeg, showValues: true });

  return (
    <SvgSheetShell
      svg={svg}
      alt={`Unit circle with a radius drawn at ${fmt(angleDeg, 1)} degrees`}
      exportName="unit-circle"
      controls={
        <>
          <div className="min-w-[16rem] flex-1 space-y-1.5">
            <label htmlFor="uc-angle" className="block text-sm font-medium">
              Angle · {fmt(angleDeg, 1)}
              {showRadians ? " rad" : "°"}
            </label>
            <input
              id="uc-angle"
              type="range"
              min={-360}
              max={720}
              step={1}
              value={angleDeg}
              onChange={(event) => setAngleDeg(Number(event.target.value))}
              className="w-full"
            />
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="uc-number" className="text-xs text-muted-foreground">
                Exact value
              </label>
              <input
                id="uc-number"
                type="number"
                step={1}
                value={angleDeg}
                onChange={(event) => setAngleDeg(Number(event.target.value) || 0)}
                className="h-9 w-24 rounded-md border border-input bg-background px-2 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowRadians((value) => !value)}
                className="rounded-md border border-input px-3 py-1.5 text-sm hover:bg-muted"
              >
                {showRadians ? "Show degrees" : "Show radians"}
              </button>
            </div>
          </div>
        </>
      }
      footnote={
        <div className="space-y-2">
          <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
            {[
              ["Angle", showRadians ? `${fmt(radians, 6)} rad` : `${fmt(angleDeg, 4)}°`],
              ["Normalised", `${fmt(normalized, 4)}°`],
              ["Quadrant", quadrantOf(angleDeg)],
              ["cos", fmt(cos, 6)],
              ["sin", fmt(sin, 6)],
              ["tan", tangentUndefined ? "— (undefined)" : fmt(tan, 6)],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3 border-b py-0.5">
                <dt>{label}</dt>
                <dd className="font-mono">{value}</dd>
              </div>
            ))}
          </dl>
          <p>
            Values are computed from the angle with double precision and shown to six decimals; exact forms
            such as √3/2 are not produced. The tangent is undefined at 90° and every 180° after it, which is
            where the display shows a dash instead of a huge number.
          </p>
        </div>
      }
    />
  );
}
