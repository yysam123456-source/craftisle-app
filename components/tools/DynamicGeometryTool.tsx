"use client";

/**
 * Dynamic Geometry — build a sketch from points and segments and read off the
 * lengths, angles and enclosed area. No dragging: every value is typed or
 * stepped, which is what keeps the sketch reproducible.
 */

import { useMemo, useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { fmt } from "@/lib/tools-kit/format";
import { geometrySvg, placeholderSvg, type GeometryPoint } from "@/lib/tools-kit/svg-chart";

const MAX_POINTS = 12;

interface ParsedSketch {
  points: GeometryPoint[];
  segments: [number, number][];
}

/** "A 0 0" per line → labelled points. */
function parsePointLines(text: string): GeometryPoint[] | string {
  const points: GeometryPoint[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const parts = line.split(/[\s,;]+/).filter(Boolean);
    if (parts.length < 3) return `"${line}" needs a label and two coordinates, for example A 0 0.`;
    const x = Number(parts[1]);
    const y = Number(parts[2]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return `"${line}" has a coordinate that is not a number.`;
    if (points.length >= MAX_POINTS) return `A sketch holds at most ${MAX_POINTS} points.`;
    if (points.some((point) => point.label === parts[0])) return `The label "${parts[0]}" is used twice.`;
    points.push({ x, y, label: parts[0] });
  }
  if (points.length === 0) return "Add at least one point, for example A 0 0.";
  return points;
}

/** "A B" or "A-B" per line → index pairs. */
function parseSegmentLines(text: string, points: GeometryPoint[]): [number, number][] | string {
  const segments: [number, number][] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const parts = line.split(/[\s,;-]+/).filter(Boolean);
    if (parts.length !== 2) return `"${line}" needs exactly two point labels, for example A B.`;
    const from = points.findIndex((point) => point.label === parts[0]);
    const to = points.findIndex((point) => point.label === parts[1]);
    if (from < 0) return `"${parts[0]}" is not one of the points.`;
    if (to < 0) return `"${parts[1]}" is not one of the points.`;
    if (from === to) return `A segment cannot join "${parts[0]}" to itself.`;
    segments.push([from, to]);
  }
  return segments;
}

/** Shoelace area, or null when the segments do not form one closed loop. */
function polygonArea(points: GeometryPoint[], segments: [number, number][]): number | null {
  if (segments.length < 3) return null;
  const degree = new Map<number, number>();
  for (const [a, b] of segments) {
    degree.set(a, (degree.get(a) ?? 0) + 1);
    degree.set(b, (degree.get(b) ?? 0) + 1);
  }
  if ([...degree.values()].some((count) => count !== 2)) return null;
  if (degree.size !== points.length) return null;

  // Walk the loop from the first segment.
  const order: number[] = [segments[0][0], segments[0][1]];
  while (order.length < points.length) {
    const last = order[order.length - 1];
    const next = segments.find(([a, b]) => (a === last && b !== order[order.length - 2]) || (b === last && a !== order[order.length - 2]));
    const candidate = next ? (next[0] === last ? next[1] : next[0]) : undefined;
    if (candidate === undefined || order.includes(candidate)) return null;
    order.push(candidate);
  }

  let sum = 0;
  for (let i = 0; i < order.length; i += 1) {
    const from = points[order[i]];
    const to = points[order[(i + 1) % order.length]];
    sum += from.x * to.y - to.x * from.y;
  }
  return Math.abs(sum) / 2;
}

export default function DynamicGeometryTool() {
  const [pointsText, setPointsText] = useState("A 0 0\nB 4 0\nC 0 3");
  const [segmentsText, setSegmentsText] = useState("A B\nB C\nC A");

  const state = useMemo(() => {
    const points = parsePointLines(pointsText);
    if (typeof points === "string") return { error: points, sketch: null };
    const segments = parseSegmentLines(segmentsText, points);
    if (typeof segments === "string") return { error: segments, sketch: null };
    return { error: null, sketch: { points, segments } as ParsedSketch };
  }, [pointsText, segmentsText]);

  const sketch = state.sketch;

  const measurements = useMemo(() => {
    if (!sketch) return null;
    const lengths = sketch.segments.map(([a, b]) => {
      const from = sketch.points[a];
      const to = sketch.points[b];
      return {
        label: `${from.label}${to.label}`,
        length: Math.hypot(to.x - from.x, to.y - from.y),
      };
    });

    // Angles at every vertex where two segments meet.
    const angles: { vertex: string; from: string; to: string; degrees: number }[] = [];
    for (let i = 0; i < sketch.segments.length; i += 1) {
      for (let j = i + 1; j < sketch.segments.length; j += 1) {
        const [a1, b1] = sketch.segments[i];
        const [a2, b2] = sketch.segments[j];
        const shared = [a1, b1].find((index) => index === a2 || index === b2);
        if (shared === undefined) continue;
        const other1 = a1 === shared ? b1 : a1;
        const other2 = a2 === shared ? b2 : a2;
        const p = sketch.points[shared];
        const q = sketch.points[other1];
        const r = sketch.points[other2];
        const v1 = { x: q.x - p.x, y: q.y - p.y };
        const v2 = { x: r.x - p.x, y: r.y - p.y };
        const dot = v1.x * v2.x + v1.y * v2.y;
        const cross = v1.x * v2.y - v1.y * v2.x;
        const degrees = (Math.atan2(Math.abs(cross), dot) * 180) / Math.PI;
        angles.push({ vertex: p.label, from: q.label, to: r.label, degrees });
      }
    }

    return { lengths, angles, area: polygonArea(sketch.points, sketch.segments) };
  }, [sketch]);

  const svg = sketch
    ? geometrySvg({
        points: sketch.points,
        segments: sketch.segments,
        title: `${sketch.points.length} point(s), ${sketch.segments.length} segment(s)`,
      })
    : placeholderSvg(state.error ?? "Add points to draw a sketch");

  return (
    <SvgSheetShell
      svg={svg}
      alt={sketch ? `Geometry sketch with ${sketch.points.length} labelled points` : "Geometry placeholder"}
      exportName="geometry-sketch"
      message={state.error}
      controls={
        <>
          <div className="space-y-1.5">
            <label htmlFor="dg-points" className="block text-sm font-medium">
              Points — label then x y (max {MAX_POINTS})
            </label>
            <textarea
              id="dg-points"
              value={pointsText}
              rows={4}
              spellCheck={false}
              onChange={(event) => setPointsText(event.target.value)}
              className="w-48 rounded-md border border-input bg-background px-3 py-2 font-mono text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="dg-segments" className="block text-sm font-medium">
              Segments — two labels per line
            </label>
            <textarea
              id="dg-segments"
              value={segmentsText}
              rows={4}
              spellCheck={false}
              onChange={(event) => setSegmentsText(event.target.value)}
              className="w-48 rounded-md border border-input bg-background px-3 py-2 font-mono text-xs"
            />
          </div>
        </>
      }
      footnote={
        measurements ? (
          <div className="space-y-2">
            <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
              {measurements.lengths.map((entry) => (
                <div key={entry.label} className="flex justify-between gap-3 border-b py-0.5">
                  <span>|{entry.label}|</span>
                  <span className="font-mono">{fmt(entry.length, 4)}</span>
                </div>
              ))}
              {measurements.angles.map((entry, index) => (
                <div key={index} className="flex justify-between gap-3 border-b py-0.5">
                  <span>
                    ∠{entry.from}
                    {entry.vertex}
                    {entry.to}
                  </span>
                  <span className="font-mono">{fmt(entry.degrees, 3)}°</span>
                </div>
              ))}
              {measurements.area !== null && (
                <div className="flex justify-between gap-3 border-b py-0.5">
                  <span>Enclosed area</span>
                  <span className="font-mono">{fmt(measurements.area, 4)}</span>
                </div>
              )}
            </div>
            <p>
              Lengths come from the coordinates, angles from the angle between the two vectors at a shared
              vertex, and the area from the shoelace formula when the segments form one closed loop. There
              is no dragging, no transformation and no import from GeoGebra or Sketchpad — every value is
              typed, so a sketch can be reproduced exactly.
            </p>
          </div>
        ) : null
      }
    />
  );
}
