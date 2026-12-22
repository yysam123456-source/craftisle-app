"use client";

/** Classroom seating chart — a class list onto a rows × cols desk grid. */

import { useMemo, useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { planClassroom, renderClassroomSvg } from "@/lib/tools-kit/print-grids";

const SAMPLE = ["张伟", "李娜", "王芳", "赵磊", "孙悦", "陈明", "刘洋", "周涛"].join("\n");

export default function ClassroomSeatingChartMakerTool() {
  const [input, setInput] = useState(SAMPLE);
  const [rows, setRows] = useState(4);
  const [cols, setCols] = useState(6);

  const plan = useMemo(
    () => planClassroom(input.split(/\r?\n/).filter((line) => line.trim() !== ""), rows, cols),
    [input, rows, cols]
  );
  const svg = useMemo(() => renderClassroomSvg(plan), [plan]);

  return (
    <SvgSheetShell
      svg={svg}
      alt="Classroom desk grid with student names"
      exportName="classroom-seating"
      message={`${plan.rows} 行 × ${plan.cols} 列 · 座位 ${plan.capacity} · 已排 ${
        plan.desks.filter((d) => d.name).length
      }${plan.unplaced.length ? ` · ${plan.unplaced.length} 人未排` : ""}`}
      controls={
        <div className="space-y-3">
          <label htmlFor="students" className="text-sm font-medium">
            学生名单（一行一个，按此顺序从左到右、从前到后）
          </label>
          <textarea
            id="students"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            rows={8}
            className="w-full resize-y rounded-md border border-input bg-background p-3 font-mono text-xs shadow-sm"
          />
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm">
              行
              <input
                type="number"
                min={1}
                max={20}
                value={rows}
                onChange={(event) => setRows(Number(event.target.value) || 1)}
                className="w-20 rounded-md border border-input bg-background px-2 py-1 text-sm"
              />
            </label>
            <label className="flex items-center gap-2 text-sm">
              列
              <input
                type="number"
                min={1}
                max={20}
                value={cols}
                onChange={(event) => setCols(Number(event.target.value) || 1)}
                className="w-20 rounded-md border border-input bg-background px-2 py-1 text-sm"
              />
            </label>
          </div>
        </div>
      }
      footnote={
        plan.unplaced.length ? (
          <p className="text-xs text-muted-foreground">未排入：{plan.unplaced.join("、")}（座位不足，加列或加行）</p>
        ) : (
          <p className="text-xs text-muted-foreground">名单里的空行会被忽略；留空的座位在图上显示为「空位」。</p>
        )
      }
    />
  );
}
