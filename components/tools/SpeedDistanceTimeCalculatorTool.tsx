"use client";

/**
 * Speed Distance Time Calculator — solve for whichever of the three is missing.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt, num } from "@/lib/tools-kit/format";
import {
  formatDurationHours,
  parseDurationHours,
  speedDistanceTime,
  type DistanceUnit,
  type SpeedUnit,
} from "@/lib/tools-kit/math-rate";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  {
    kind: "select",
    key: "mode",
    label: "Solve for",
    options: [
      { value: "speed", label: "Speed — from distance and time" },
      { value: "distance", label: "Distance — from speed and time" },
      { value: "time", label: "Time — from speed and distance" },
    ],
  },
  { kind: "number", key: "speed", label: "Speed", placeholder: "60", min: 0, step: 0.1 },
  {
    kind: "select",
    key: "speedUnit",
    label: "Speed unit",
    options: [
      { value: "km/h", label: "km/h" },
      { value: "mph", label: "mph" },
      { value: "m/s", label: "m/s" },
    ],
  },
  { kind: "number", key: "distance", label: "Distance", placeholder: "120", min: 0, step: 0.1 },
  {
    kind: "select",
    key: "distanceUnit",
    label: "Distance unit",
    options: [
      { value: "km", label: "km" },
      { value: "mi", label: "miles" },
      { value: "m", label: "metres" },
    ],
  },
  {
    kind: "text",
    key: "time",
    label: "Time — h:mm or decimal hours",
    placeholder: "2:00",
    hint: "Use 2:45 for two hours forty-five, or 2.75 for the same thing in decimal.",
  },
];

function computeSpeedDistanceTime(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const mode = (values.mode as "speed" | "distance" | "time") ?? "speed";
  const speedUnit = (values.speedUnit as SpeedUnit) ?? "km/h";
  const distanceUnit = (values.distanceUnit as DistanceUnit) ?? "km";

  let timeHours: number | undefined;
  if (mode !== "time") {
    const parsed = parseDurationHours(values.time || "");
    if (!parsed.ok) return parsed;
    timeHours = parsed.value;
  }

  const result = speedDistanceTime({
    mode,
    speed: mode !== "speed" ? num(values.speed) : undefined,
    distance: mode !== "distance" ? num(values.distance) : undefined,
    timeHours,
    speedUnit,
    distanceUnit,
  });
  if (!result.ok) return fail(result.issues[0].message);

  const r = result.value;
  const rows: ResultRow[] = [
    { label: `Speed (${speedUnit})`, value: fmt(r.speed, 4) },
    { label: `Distance (${distanceUnit})`, value: fmt(r.distance, 4) },
    { label: "Time", value: formatDurationHours(r.timeHours), hint: `${fmt(r.timeHours, 4)} hours` },
  ];

  // Always show the other common units so the answer is usable in any context.
  rows.push({ label: "Speed in km/h", value: fmt(r.speed * (speedUnit === "mph" ? 1.609344 : speedUnit === "m/s" ? 3.6 : 1), 4) });
  rows.push({ label: "Pace", value: `${formatDurationHours(r.timeHours / Math.max(1e-9, r.distance))} per ${distanceUnit}` });

  return ok(rows);
}

export default function SpeedDistanceTimeCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ mode: "speed", speedUnit: "km/h", distanceUnit: "km", distance: "120", time: "2:00" }}
      compute={computeSpeedDistanceTime}
      resultLabel="Speed, distance and time"
      footnote="Constant speed only — acceleration, stops and traffic are not modelled. Time can be typed as h:mm (2:45) or as decimal hours (2.75); the answer is always shown in both forms. Unit conversions use 1 mile = 1.609344 km and 1 m/s = 3.6 km/h."
    />
  );
}
