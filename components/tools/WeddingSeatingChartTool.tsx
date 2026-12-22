"use client";

/**
 * Wedding seating chart — paste guests, set tables and capacity, get the plan
 * plus a round-table diagram. The planner keeps families together and lists
 * anyone who did not fit instead of dropping them.
 */

import { useMemo, useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { parseGuests, planToText, renderSeatingSvg, seatGuests } from "@/lib/tools-kit/seating";

const SAMPLE = [
  "# 一行一位宾客，逗号后可写分组",
  "张伟, 张家",
  "张敏, 张家",
  "张涛, 张家",
  "李娜, 李家",
  "李强, 李家",
  "王芳, 王家",
  "赵磊, 王家",
  "陈明, 大学同学",
  "刘洋, 大学同学",
  "孙悦",
].join("\n");

export default function WeddingSeatingChartTool() {
  const [input, setInput] = useState(SAMPLE);
  const [tables, setTables] = useState(3);
  const [capacity, setCapacity] = useState(8);

  const plan = useMemo(() => seatGuests(parseGuests(input), tables, capacity), [input, tables, capacity]);
  const svg = useMemo(() => renderSeatingSvg(plan), [plan]);

  return (
    <SvgSheetShell
      svg={svg}
      alt="Seating plan with round tables and seats"
      exportName="seating-plan"
      message={`${plan.totalGuests} 位宾客 · ${plan.tables.length} 桌 · 空位 ${Math.max(
        0,
        plan.totalSeats - plan.tables.reduce((sum, t) => sum + t.seats.length, 0)
      )}${plan.waiting.length ? ` · ${plan.waiting.length} 人待安排` : ""}`}
      controls={
        <div className="space-y-3">
          <div>
            <label htmlFor="guests" className="text-sm font-medium">
              宾客名单
            </label>
            <textarea
              id="guests"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              rows={10}
              spellCheck={false}
              className="mt-1 w-full resize-y rounded-md border border-input bg-background p-3 font-mono text-xs shadow-sm"
            />
          </div>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm">
              桌数
              <input
                type="number"
                min={1}
                max={60}
                value={tables}
                onChange={(event) => setTables(Number(event.target.value) || 1)}
                className="w-20 rounded-md border border-input bg-background px-2 py-1 text-sm"
              />
            </label>
            <label className="flex items-center gap-2 text-sm">
              每桌人数
              <input
                type="number"
                min={2}
                max={30}
                value={capacity}
                onChange={(event) => setCapacity(Number(event.target.value) || 2)}
                className="w-20 rounded-md border border-input bg-background px-2 py-1 text-sm"
              />
            </label>
          </div>
        </div>
      }
      footnote={
        <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md border bg-muted/40 p-3 text-xs">
          {planToText(plan)}
          {plan.splitGroups.length
            ? `\n\n提示：${plan.splitGroups.map((g) => g.group).join("、")} 超过单桌容量，已按顺序拆到相邻桌。`
            : ""}
        </pre>
      }
    />
  );
}
