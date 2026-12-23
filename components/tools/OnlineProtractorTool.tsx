"use client";

/** Online protractor: three clicks on a grid give the angle, its kind and its supplement. */

import { useMemo, useState } from "react";
import { angleAtVertex, angleKind, type Point } from "@/lib/tools-kit/imaging";

const SIZE = 480;

function arcPath(vertex: Point, armA: Point, armB: Point, radius = 34): string {
  const start = Math.atan2(armA.y - vertex.y, armA.x - vertex.x);
  const end = Math.atan2(armB.y - vertex.y, armB.x - vertex.x);
  let sweep = end - start;
  while (sweep < 0) sweep += 2 * Math.PI;
  const large = sweep > Math.PI ? 1 : 0;
  const x1 = vertex.x + radius * Math.cos(start);
  const y1 = vertex.y + radius * Math.sin(start);
  const x2 = vertex.x + radius * Math.cos(start + sweep);
  const y2 = vertex.y + radius * Math.sin(start + sweep);
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${radius} ${radius} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export default function OnlineProtractorTool() {
  const [points, setPoints] = useState<Point[]>([
    { x: 200, y: 300 },
    { x: 120, y: 200 },
    { x: 360, y: 260 },
  ]);

  const angle = useMemo(() => (points.length === 3 ? angleAtVertex(points[0], points[1], points[2]) : null), [points]);

  function addPoint(event: React.PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const point = {
      x: Math.round(((event.clientX - rect.left) / rect.width) * SIZE),
      y: Math.round(((event.clientY - rect.top) / rect.height) * SIZE),
    };
    setPoints((current) => (current.length >= 3 ? [current[0], current[1], point] : [...current, point]));
  }

  function reset() {
    setPoints([]);
  }

  const [vertex, armA, armB] = points;
  const labels = ["顶点", "第一臂", "第二臂"];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>依次点击：顶点 → 第一臂 → 第二臂。之后每次点击重置第二臂。</span>
        <button type="button" className="ml-auto rounded-md border px-2 py-1" onClick={reset}>
          清除
        </button>
      </div>

      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="w-full max-w-xl cursor-crosshair touch-none rounded-lg border bg-background"
        onPointerDown={addPoint}
        role="img"
        aria-label="量角器画布"
      >
        <defs>
          <pattern id="protractor-grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={SIZE} height={SIZE} fill="url(#protractor-grid)" />
        {vertex && armA ? <line x1={vertex.x} y1={vertex.y} x2={armA.x} y2={armA.y} stroke="currentColor" strokeWidth="2" /> : null}
        {vertex && armB ? <line x1={vertex.x} y1={vertex.y} x2={armB.x} y2={armB.y} stroke="currentColor" strokeWidth="2" /> : null}
        {angle !== null && vertex && armA && armB ? (
          <path d={arcPath(vertex, armA, armB)} fill="none" stroke="currentColor" strokeOpacity="0.35" />
        ) : null}
        {points.map((point, index) => (
          <g key={`${point.x}-${point.y}-${index}`}>
            <circle cx={point.x} cy={point.y} r="6" fill="currentColor" />
            <text x={point.x + 10} y={point.y - 8} fontSize="12" fill="currentColor" fillOpacity="0.7">
              {labels[index] ?? ""}
            </text>
          </g>
        ))}
      </svg>

      <div className="grid gap-2 sm:grid-cols-3">
        {[
          ["夹角", angle === null ? "—" : `${angle.toFixed(2)}°`],
          ["类型", angle === null ? "—" : angleKind(angle)],
          ["补角", angle === null ? "—" : `${(180 - angle).toFixed(2)}°`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-md border p-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-0.5 text-sm font-medium tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">坐标以画布左上角为原点，网格每格 40 单位；做实体作业时把屏幕对准参照物，先点顶点再点两条边上的任意一点。</p>
    </div>
  );
}
