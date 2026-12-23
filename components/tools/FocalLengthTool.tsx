"use client";

/** Focal length to field of view for common sensor sizes, with the 35 mm equivalent. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fail, ok, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const SENSORS = [
  { value: "ff", label: "全画幅 36 × 24", width: 36, height: 24 },
  { value: "apsc", label: "APS-C 23.5 × 15.6", width: 23.5, height: 15.6 },
  { value: "apsc-c", label: "佳能 APS-C 22.3 × 14.9", width: 22.3, height: 14.9 },
  { value: "mft", label: "M4/3 17.3 × 13", width: 17.3, height: 13 },
  { value: "one", label: '1 英寸 13.2 × 8.8', width: 13.2, height: 8.8 },
  { value: "mf", label: "中画幅 44 × 33", width: 44, height: 33 },
];

const FIELDS = [
  {
    kind: "select" as const,
    key: "sensor",
    label: "传感器",
    options: SENSORS.map((sensor) => ({ value: sensor.value, label: sensor.label })),
  },
  { kind: "number" as const, key: "focal", label: "焦距（mm）", placeholder: "50", min: 1, step: 1 },
  { kind: "number" as const, key: "distance", label: "拍摄距离（m，可选）", placeholder: "5", min: 0, step: 0.5, hint: "填了就算出画幅覆盖的宽度" },
];

function degrees(radians: number): number {
  return (radians * 180) / Math.PI;
}

export default function FocalLengthTool() {
  const compute = (values: Record<string, string>): ToolOutcome<ResultRow[]> => {
    const sensor = SENSORS.find((item) => item.value === values.sensor) ?? SENSORS[0];
    const focal = Number(values.focal);
    const distance = Number(values.distance || 0);
    if (!focal || focal <= 0) return fail("请输入大于 0 的焦距。");
    const diagonal = Math.hypot(sensor.width, sensor.height);
    const hfov = degrees(2 * Math.atan(sensor.width / (2 * focal)));
    const vfov = degrees(2 * Math.atan(sensor.height / (2 * focal)));
    const dfov = degrees(2 * Math.atan(diagonal / (2 * focal)));
    const crop = Math.hypot(36, 24) / diagonal;
    const equivalent = focal * crop;
    const rows: ResultRow[] = [
      { label: "水平视角", value: `${hfov.toFixed(1)}°` },
      { label: "垂直视角", value: `${vfov.toFixed(1)}°` },
      { label: "对角视角", value: `${dfov.toFixed(1)}°` },
      { label: "等效 35mm 焦距", value: `${equivalent.toFixed(1)} mm`, hint: `裁切系数 ${crop.toFixed(2)}` },
      {
        label: "视角归类",
        value: dfov >= 84 ? "超广角" : dfov >= 63 ? "广角" : dfov >= 40 ? "标准" : dfov >= 18 ? "中长焦" : "长焦",
      },
    ];
    if (distance > 0) {
      const coverageW = (sensor.width / focal) * distance;
      const coverageH = (sensor.height / focal) * distance;
      rows.push({ label: "画面覆盖", value: `${coverageW.toFixed(2)} m × ${coverageH.toFixed(2)} m`, hint: `在 ${distance} m 处` });
    }
    return ok(rows);
  };

  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ sensor: "ff", focal: "50", distance: "5" }}
      compute={compute}
      resultLabel="视角"
      footnote={
        <p>
          视角按直线投影计算，鱼眼镜头或带畸变校正的广角会偏离这个结果；裁切系数用对角线比，所以同一支镜头在 1.5 与 1.6 倍机身之间会差一点点。
        </p>
      }
    />
  );
}
