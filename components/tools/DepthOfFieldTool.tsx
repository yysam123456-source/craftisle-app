"use client";

/** Depth of field: near and far limits, hyperfocal distance and the total zone. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { depthOfField } from "@/lib/tools-kit/imaging";
import { fail, ok, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const SENSORS = [
  { value: "0.03", label: "全画幅 0.030 mm" },
  { value: "0.019", label: "APS-C 0.019 mm" },
  { value: "0.015", label: "M4/3 0.015 mm" },
  { value: "0.011", label: "1 英寸 0.011 mm" },
  { value: "0.05", label: "中画幅 0.050 mm" },
];

const FIELDS = [
  { kind: "number" as const, key: "focal", label: "焦距（mm）", placeholder: "50", min: 1, step: 1 },
  { kind: "number" as const, key: "aperture", label: "光圈 f/", placeholder: "2.8", min: 0.7, step: 0.1 },
  { kind: "number" as const, key: "distance", label: "对焦距离（m）", placeholder: "2", min: 0.05, step: 0.1 },
  { kind: "select" as const, key: "coc", label: "弥散圆", options: SENSORS.map((sensor) => ({ value: sensor.value, label: sensor.label })) },
];

function metres(value: number): string {
  if (!Number.isFinite(value)) return "∞";
  if (value >= 100) return `${value.toFixed(0)} m`;
  if (value >= 10) return `${value.toFixed(1)} m`;
  return `${value.toFixed(3)} m`;
}

export default function DepthOfFieldTool() {
  const compute = (values: Record<string, string>): ToolOutcome<ResultRow[]> => {
    const focal = Number(values.focal);
    const aperture = Number(values.aperture);
    const distance = Number(values.distance);
    const coc = Number(values.coc || 0.03);
    const result = depthOfField({ focal, aperture, distance, coc });
    if (!result) return fail("焦距、光圈与对焦距离都需要是正数。");
    return ok([
      { label: "近景界", value: metres(result.near) },
      { label: "远景界", value: metres(result.far) },
      { label: "景深总长", value: Number.isFinite(result.total) ? metres(result.total) : "无限远" },
      { label: "超焦距", value: metres(result.hyperfocal), hint: "对焦到此处，远景界即到无限远" },
      { label: "放大倍率", value: `${result.magnification.toFixed(3)}×`, hint: "像高 / 物高" },
      {
        label: "对焦分配",
        value: Number.isFinite(result.far) ? `前 ${((distance - result.near) / (result.far - result.near) * 100).toFixed(0)}% · 后 ${((result.far - distance) / (result.far - result.near) * 100).toFixed(0)}%` : "远端无限远",
        hint: "景深约三分之一在前、三分之二在后",
      },
    ]);
  };

  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ focal: "50", aperture: "2.8", distance: "2", coc: "0.03" }}
      compute={compute}
      resultLabel="景深"
      footnote={
        <p>
          用的是薄透镜近似，近摄时真实镜头的出入会略大；弥散圆按对角线 1/1500 取整，全画幅 0.03 mm 是行业常用值，放大到 A3 以上印刷时应该往小里取。
        </p>
      }
    />
  );
}
