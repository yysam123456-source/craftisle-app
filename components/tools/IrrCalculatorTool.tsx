"use client";

/** IRR / NPV / payback from a cash-flow list: one number per line, negative for outflow. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { irr, npv, paybackYears } from "@/lib/tools-kit/finance-calc";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function IrrCalculatorTool() {
  return (
    <DualTextShell
      inputLabel="现金流（第 0 期在最上面）"
      outputLabel="结果"
      inputPlaceholder={"-1000\n500\n500\n500"}
      rows={10}
      runLabel="计算"
      downloadName="irr.txt"
      hideDownload
      onRun={run}
      footer={(output) =>
        output ? (
          <p className="text-xs text-muted-foreground">
            每行一期，负数是投入、正数是回收；内部收益率用二分法解 NPV=0，报的是名义年化复利。
          </p>
        ) : null
      }
    />
  );
}

function run(input: string): ToolOutcome<string> {
  const tokens = input.split(/[\s,;]+/).map((token) => token.trim()).filter(Boolean);
  if (tokens.length === 0) return fail("先按行粘贴现金流，例如 -1000 / 500 / 500。");

  const flows = tokens.map((token) => Number(token.replace(/[¥$,]/g, "")));
  const bad = flows.findIndex((value) => !Number.isFinite(value));
  if (bad >= 0) return fail(`第 ${bad + 1} 个数字看不懂：「${tokens[bad]}」。`);

  const result = irr(flows);
  const payback = paybackYears(flows);
  const lines: string[] = [];

  if (result.rate === null) lines.push(`IRR：无法计算 —— ${result.reason}`);
  else lines.push(`IRR：${(result.rate * 100).toFixed(3)}%`);

  for (const rate of [0.05, 0.1, 0.15]) {
    lines.push(`NPV @ ${(rate * 100).toFixed(0)}%：${npv(rate, flows).toFixed(2)}`);
  }
  lines.push(payback.years === null ? `回本期：${payback.reason}` : `回本期：约 ${payback.years.toFixed(2)} 期`);
  lines.push(`净现金流合计：${flows.reduce((sum, flow) => sum + flow, 0).toFixed(2)}（共 ${flows.length} 期）`);

  return ok(lines.join("\n"));
}
