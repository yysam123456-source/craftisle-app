"use client";

/** Exposure triangle: EV from aperture, shutter and ISO, plus equivalent settings. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fail, ok, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const APERTURES = [1.4, 1.8, 2, 2.8, 4, 5.6, 8, 11, 16, 22];
const SHUTTERS = [1 / 4000, 1 / 2000, 1 / 1000, 1 / 500, 1 / 250, 1 / 125, 1 / 60, 1 / 30, 1 / 15, 1 / 8, 1 / 4, 1 / 2, 1, 2, 4, 8];
const ISOS = [100, 200, 400, 800, 1600, 3200, 6400, 12800];

function shutterLabel(seconds: number): string {
  if (seconds >= 1) return `${seconds}s`;
  return `1/${Math.round(1 / seconds)}`;
}

function ev100(aperture: number, shutter: number): number {
  return Math.log2((aperture * aperture) / shutter);
}

function sceneName(ev: number): string {
  if (ev >= 15) return "阳光下的雪地 / 沙滩";
  if (ev >= 14) return "晴天户外";
  if (ev >= 12) return "阴天户外";
  if (ev >= 10) return "日出日落 / 树荫";
  if (ev >= 8) return "室内明亮 / 橱窗";
  if (ev >= 6) return "室内普通照明";
  if (ev >= 4) return "夜间街道";
  return "烛光 / 弱光";
}

const FIELDS = [
  { kind: "select" as const, key: "aperture", label: "光圈", options: APERTURES.map((value) => ({ value: String(value), label: `f/${value}` })) },
  {
    kind: "select" as const,
    key: "shutter",
    label: "快门",
    options: SHUTTERS.map((value) => ({ value: String(value), label: shutterLabel(value) })),
  },
  { kind: "select" as const, key: "iso", label: "ISO", options: ISOS.map((value) => ({ value: String(value), label: `ISO ${value}` })) },
];

export default function ExposureTriangleTool() {
  const compute = (values: Record<string, string>): ToolOutcome<ResultRow[]> => {
    const aperture = Number(values.aperture);
    const shutter = Number(values.shutter);
    const iso = Number(values.iso);
    if (!aperture || !shutter || !iso) return fail("请选择光圈、快门与 ISO。");
    const base = ev100(aperture, shutter);
    const atIso = base - Math.log2(iso / 100);
    const rows: ResultRow[] = [
      { label: "EV（ISO 100）", value: base.toFixed(2), hint: "只由光圈与快门决定" },
      { label: "EV（当前 ISO）", value: atIso.toFixed(2), hint: "ISO 越高，同样场景所需曝光值越低" },
      { label: "场景亮度参考", value: sceneName(base) },
      { label: "曝光组合", value: `f/${aperture} · ${shutterLabel(shutter)} · ISO ${iso}` },
    ];
    for (const candidate of APERTURES) {
      if (candidate === aperture) continue;
      const equivalent = (shutter * (candidate * candidate)) / (aperture * aperture);
      if (equivalent > 30 || equivalent < 1 / 8000) continue;
      rows.push({
        label: `等效：f/${candidate}`,
        value: `${shutterLabel(Number(equivalent.toPrecision(3)))} @ ISO ${iso}`,
        hint: "同场景、同亮度",
      });
      if (rows.length >= 8) break;
    }
    return ok(rows);
  };

  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ aperture: "2.8", shutter: String(1 / 125), iso: "400" }}
      compute={compute}
      resultLabel="曝光参数"
      footnote={
        <p>
          每差一档（EV ±1）就是亮度的两倍关系：光圈开大一档、快门慢一档、ISO 翻一倍，三者的效果可以互换，但景深、动感与噪点的代价不同。
        </p>
      }
    />
  );
}
