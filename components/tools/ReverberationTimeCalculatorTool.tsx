"use client";

/** Sabine / Eyring reverberation time for a room built out of surfaces. */

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  MATERIALS,
  OCTAVE_BANDS,
  RT60_TARGETS,
  absorptionForTarget,
  findMaterial,
  rt60,
  verdict,
  type Surface,
} from "@/lib/tools-kit/room-acoustics";

type Row = Surface;

const DEFAULT_ROWS: Row[] = [
  { id: "floor", label: "地面", area: 30, materialId: "wood-floor" },
  { id: "ceiling", label: "吊顶", area: 30, materialId: "plaster" },
  { id: "wall-a", label: "长墙 ×2", area: 36, materialId: "plaster" },
  { id: "wall-b", label: "短墙 ×2", area: 30, materialId: "plaster" },
  { id: "window", label: "窗", area: 6, materialId: "glass" },
];

export default function ReverberationTimeCalculatorTool() {
  const [length, setLength] = useState("6");
  const [width, setWidth] = useState("5");
  const [height, setHeight] = useState("3");
  const [rows, setRows] = useState<Row[]>(DEFAULT_ROWS);
  const [method, setMethod] = useState<"sabine" | "eyring">("sabine");
  const [target, setTarget] = useState("classroom");

  const volume = useMemo(() => {
    const value = Number(length) * Number(width) * Number(height);
    return Number.isFinite(value) && value > 0 ? value : 0;
  }, [length, width, height]);

  const result = useMemo(() => rt60(rows, volume, method), [rows, volume, method]);
  const targetRange = RT60_TARGETS.find((item) => item.id === target)?.range ?? [0.4, 0.6];
  const state = verdict(result.mid, targetRange);
  const needed = absorptionForTarget(volume, (targetRange[0] + targetRange[1]) / 2);
  const currentAbsorption = result.bands[2].absorption;
  const extra = Math.max(0, needed - currentAbsorption);
  const panel500 = findMaterial("fiber-panel")?.coefficients[2] ?? 0.9;
  const panelArea = extra / panel500;

  const update = (id: string, patch: Partial<Row>) => {
    setRows((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>房间尺寸</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          {[
            ["长（m）", length, setLength],
            ["宽（m）", width, setWidth],
            ["高（m）", height, setHeight],
          ].map(([label, value, setter]) => (
            <div key={String(label)} className="space-y-2">
              <Label>{String(label)}</Label>
              <Input value={String(value)} onChange={(event) => (setter as (next: string) => void)(event.target.value)} inputMode="decimal" />
            </div>
          ))}
          <p className="text-sm text-muted-foreground sm:col-span-3">体积 {volume.toFixed(1)} m³ · 总表面积 {result.totalSurface.toFixed(1)} m²</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>表面与做法</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {rows.map((row) => (
            <div key={row.id} className="grid gap-2 sm:grid-cols-[1fr_8rem_1fr_auto] sm:items-center">
              <Input value={row.label} onChange={(event) => update(row.id, { label: event.target.value })} />
              <Input
                value={String(row.area)}
                onChange={(event) => update(row.id, { area: Number(event.target.value) || 0 })}
                inputMode="decimal"
              />
              <Select value={row.materialId} onValueChange={(value) => update(row.id, { materialId: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MATERIALS.map((material) => (
                    <SelectItem key={material.id} value={material.id}>
                      {material.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="ghost" size="sm" onClick={() => setRows((prev) => prev.filter((item) => item.id !== row.id))}>
                删除
              </Button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setRows((prev) => [...prev, { id: `extra-${Date.now()}`, label: "新增表面", area: 4, materialId: "curtain" }])
              }
            >
              加一个表面
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setRows(DEFAULT_ROWS)}>
              恢复默认
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>混响时间 RT60</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-2">
              <Label>计算方法</Label>
              <Select value={method} onValueChange={(value) => setMethod(value as "sabine" | "eyring")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sabine">Sabine（平均吸声 &lt; 0.4）</SelectItem>
                  <SelectItem value="eyring">Eyring（强吸声房间）</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>用途</Label>
              <Select value={target} onValueChange={setTarget}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RT60_TARGETS.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.label}（{item.range[0]}–{item.range[1]} s）
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-lg border p-3">
              <div className="text-xs text-muted-foreground">500 Hz + 1 kHz 平均</div>
              <div className="text-2xl font-semibold tabular-nums">{result.mid.toFixed(2)} s</div>
              <div className={`text-xs ${state === "ok" ? "text-emerald-600" : "text-amber-600"}`}>
                {state === "ok" ? "在目标区间内" : state === "dry" ? "偏干（太吸音）" : "偏混（需要加吸音）"}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {result.bands.map((band) => (
              <div key={band.frequency} className="rounded-lg border p-2 text-center">
                <div className="text-xs text-muted-foreground">{band.frequency} Hz</div>
                <div className="font-medium tabular-nums">{band.seconds.toFixed(2)} s</div>
                <div className="text-[10px] text-muted-foreground tabular-nums">ᾱ {result.meanAbsorption[result.bands.indexOf(band)].toFixed(2)}</div>
              </div>
            ))}
          </div>

          {extra > 0 ? (
            <p className="text-sm">
              要到 {((targetRange[0] + targetRange[1]) / 2).toFixed(2)} s，500 Hz 还需增加约 <strong>{extra.toFixed(1)}</strong> 的吸声量，
              相当于约 <strong>{panelArea.toFixed(1)} m²</strong> 的 50mm 玻纤板（α≈{panel500}）。
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">按当前做法已经达到目标区间的吸声量，不需要再加吸音面。</p>
          )}
          <p className="text-xs text-muted-foreground">
            统计式公式只给趋势：低频（125–250 Hz）在真实房间里几乎总比公式预测的长，做监听室请以实测为准。频带值为
            {OCTAVE_BANDS.join(" / ")} Hz。
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
