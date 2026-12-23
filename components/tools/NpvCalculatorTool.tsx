"use client";

/** NPV at a chosen discount rate, with a small rate table so the slope is visible. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { irr, npv, npvDeferred } from "@/lib/tools-kit/finance-calc";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";
import { useState } from "react";

export default function NpvCalculatorTool() {
  const [rate, setRate] = useState("10");
  const [timing, setTiming] = useState<"start" | "end">("start");

  return (
    <DualTextShell
      inputLabel="现金流（第 0 期在最上面）"
      outputLabel="结果"
      inputPlaceholder={"-1000\n500\n500\n500"}
      rows={10}
      runLabel="计算净现值"
      downloadName="npv.txt"
      hideDownload
      onRun={(input) => run(input, Number(rate), timing)}
      options={
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2">
            <span className="text-muted-foreground">折现率（%）</span>
            <input
              type="number"
              step="0.1"
              value={rate}
              onChange={(event) => setRate(event.target.value)}
              className="h-9 w-24 rounded-md border bg-background px-2 text-sm"
            />
          </label>
          <label className="flex items-center gap-2">
            <span className="text-muted-foreground">首期时点</span>
            <select
              className="h-9 rounded-md border bg-background px-2 text-sm"
              value={timing}
              onChange={(event) => setTiming(event.target.value as "start" | "end")}
            >
              <option value="start">期初（第 0 期不折现）</option>
              <option value="end">期末（每期折现一次）</option>
            </select>
          </label>
        </div>
      }
      footer={(output) =>
        output ? <p className="text-xs text-muted-foreground">正净现值表示按这个折现率值得做；折现率为 IRR 时净现值恰为 0。</p> : null
      }
    />
  );
}

function run(input: string, ratePercent: number, timing: "start" | "end"): ToolOutcome<string> {
  const tokens = input.split(/[\s,;]+/).map((token) => token.trim()).filter(Boolean);
  if (tokens.length === 0) return fail("先按行粘贴现金流。");
  if (!Number.isFinite(ratePercent) || ratePercent <= -100) return fail("折现率要大于 -100%。");

  const flows = tokens.map((token) => Number(token.replace(/[¥$,]/g, "")));
  const bad = flows.findIndex((value) => !Number.isFinite(value));
  if (bad >= 0) return fail(`第 ${bad + 1} 个数字看不懂：「${tokens[bad]}」。`);

  const rate = ratePercent / 100;
  const value = timing === "start" ? npv(rate, flows) : npvDeferred(rate, flows) + flows[0];
  const lines = [
    `净现值（${timing === "start" ? "期初" : "期末"}，${ratePercent}%）：${value.toFixed(2)}`,
    "",
    "折现率敏感性：",
    ...[0, 2, 5, 8, 10, 15, 20].map(
      (percent) => `  ${String(percent).padStart(2)}% → ${(timing === "start" ? npv(percent / 100, flows) : npvDeferred(percent / 100, flows) + flows[0]).toFixed(2)}`,
    ),
  ];

  const irrResult = irr(flows);
  lines.push("");
  lines.push(irrResult.rate === null ? `IRR：无法计算 —— ${irrResult.reason}` : `IRR：${(irrResult.rate * 100).toFixed(3)}%`);
  return ok(lines.join("\n"));
}
