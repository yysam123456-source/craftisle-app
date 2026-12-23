"use client";

/** Room mode calculator: axial/tangential/oblique modes, clashes, Schroeder frequency. */

import { useMemo, useState } from "react";
import {
  SEPMEYER_RATIOS,
  axialFundamentals,
  modeClashes,
  modeStats,
  nearestRatio,
  roomModes,
  roomRatios,
  roomVolume,
  schroederFrequency,
  speedOfSound,
} from "@/lib/tools-kit/acoustics";

const PRESETS = [
  { label: "Bedroom studio 3.6 × 3.0 × 2.4", length: 3.6, width: 3.0, height: 2.4 },
  { label: "Mix room 6.0 × 4.5 × 2.8", length: 6.0, width: 4.5, height: 2.8 },
  { label: "Living room 7.2 × 4.8 × 2.6", length: 7.2, width: 4.8, height: 2.6 },
];

export default function RoomModeCalculatorTool() {
  const [length, setLength] = useState(5.2);
  const [width, setWidth] = useState(3.9);
  const [height, setHeight] = useState(2.6);
  const [maxHz, setMaxHz] = useState(300);
  const [rt60, setRt60] = useState(0.4);
  const [temperature, setTemperature] = useState(20);

  const dims = { length, width, height };
  const speed = useMemo(() => speedOfSound(temperature), [temperature]);
  const modes = useMemo(() => roomModes(dims, Math.max(20, Math.min(1000, maxHz)), speed), [length, width, height, maxHz, speed]);
  const clashes = useMemo(() => modeClashes(modes, 0.03, maxHz), [modes, maxHz]);
  const stats = modeStats(modes);
  const volume = roomVolume(dims);
  const schroeder = schroederFrequency(volume, rt60);
  const ratio = nearestRatio(dims);
  const ratios = roomRatios(dims);
  const axials = axialFundamentals(dims, speed);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ["Length (m)", length, setLength, 1, 30, 0.1],
          ["Width (m)", width, setWidth, 1, 30, 0.1],
          ["Height (m)", height, setHeight, 1, 10, 0.1],
          ["Up to (Hz)", maxHz, setMaxHz, 50, 1000, 10],
          ["RT60 (s)", rt60, setRt60, 0.1, 3, 0.05],
          ["Air (°C)", temperature, setTemperature, 0, 40, 1],
        ].map(([label, value, setter, min, max, step]) => (
          <label key={String(label)} className="flex flex-col gap-1 text-sm">
            <span className="text-xs text-muted-foreground">{String(label)}</span>
            <input
              type="number"
              className="h-9 rounded-md border bg-background px-2 tabular-nums"
              value={Number(value)}
              min={Number(min)}
              max={Number(max)}
              step={Number(step)}
              onChange={(event) => (setter as (next: number) => void)(Number(event.target.value) || Number(min))}
            />
          </label>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className="rounded-full border px-2 py-0.5 text-muted-foreground"
            onClick={() => {
              setLength(preset.length);
              setWidth(preset.width);
              setHeight(preset.height);
            }}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Volume", `${volume.toFixed(1)} m³`],
          ["Schroeder frequency", `${schroeder.toFixed(0)} Hz`],
          ["Modes below ceiling", `${stats.count}`],
          ["Clashing pairs (3%)", `${clashes.length}`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-md border p-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-0.5 text-sm font-medium tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-md border p-3">
          <p className="text-sm font-medium">Axial fundamentals</p>
          <table className="mt-2 w-full text-sm">
            <tbody>
              {axials.map((axial) => (
                <tr key={axial.axis} className="border-t">
                  <td className="py-1 capitalize">{axial.axis}</td>
                  <td className="py-1 text-right tabular-nums">{axial.hz.toFixed(1)} Hz</td>
                  <td className="py-1 text-right text-xs text-muted-foreground tabular-nums">{speed.toFixed(0)} / (2 × {dims[axial.axis]})</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted-foreground">
            These three land first and are the strongest: a cube (all three equal) stacks them, which is why square rooms boom.
          </p>
        </div>

        <div className="rounded-md border p-3">
          <p className="text-sm font-medium">Proportions</p>
          <p className="mt-2 text-sm tabular-nums">
            1 : {(ratios.width).toFixed(2)} : {(ratios.length).toFixed(2)} (h : w : l)
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Nearest classic ratio {ratio.label}, distance {ratio.distance.toFixed(3)}.
          </p>
          <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
            {SEPMEYER_RATIOS.map((candidate) => (
              <li key={candidate.label} className="tabular-nums">
                h : w : l = 1 : {candidate.width} : {candidate.length}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {clashes.length > 0 ? (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-3 dark:bg-amber-950/20">
          <p className="text-sm font-medium">Modes that pile up</p>
          <ul className="mt-1 space-y-0.5 text-xs tabular-nums text-muted-foreground">
            {clashes.slice(0, 8).map((clash) => (
              <li key={`${clash.a.nx}${clash.a.ny}${clash.a.nz}-${clash.b.nx}${clash.b.ny}${clash.b.nz}`}>
                ({clash.a.nx},{clash.a.ny},{clash.a.nz}) at {clash.a.hz.toFixed(1)} Hz and ({clash.b.nx},{clash.b.ny},{clash.b.nz}) at{" "}
                {clash.b.hz.toFixed(1)} Hz — {(clash.gap * 100).toFixed(1)}% apart
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-muted-foreground">
            Treated the same way these are heard as one thick peak. Bass trapping at those frequencies, or moving the listening position
            off the midway point, does more than EQ.
          </p>
        </div>
      ) : null}

      <div className="max-h-80 overflow-auto rounded-md border">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-background">
            <tr className="text-left text-xs text-muted-foreground">
              <th className="py-1 pl-2">Hz</th>
              <th className="py-1">Orders</th>
              <th className="py-1">Type</th>
              <th className="py-1 pr-2 text-right">Wavelength</th>
            </tr>
          </thead>
          <tbody>
            {modes.map((mode) => (
              <tr key={`${mode.nx}-${mode.ny}-${mode.nz}`} className="border-t">
                <td className="py-0.5 pl-2 tabular-nums">{mode.hz.toFixed(1)}</td>
                <td className="py-0.5 tabular-nums text-muted-foreground">
                  {mode.nx},{mode.ny},{mode.nz}
                </td>
                <td className="py-0.5">{mode.kind}</td>
                <td className="py-0.5 pr-2 text-right tabular-nums">{mode.wavelength.toFixed(2)} m</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-muted-foreground">
        Modes are computed from f = (c/2)·√((nx/L)² + (ny/W)² + (nz/H)²) with the speed of sound at the temperature above. Below the
        Schroeder frequency a room is a handful of resonances; above it, reflections dominate and treatment, not geometry, is the lever.
      </p>
    </div>
  );
}
