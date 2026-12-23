"use client";

/** DC operating point of a resistive netlist, solved by nodal analysis. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { dcReport, parseNetlist, solveDc } from "@/lib/tools-kit/dc";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE = `# 5 V 分压 + 一个电流源注入
V1 1 0 5
R1 1 2 1k
R2 2 0 1k
R3 2 0 10k`;

function run(input: string): ToolOutcome<string> {
  const netlist = parseNetlist(input);
  if (!netlist.ok) return fail(netlist.issues[0].message);
  const solved = solveDc(netlist.value);
  if (!solved.ok) return fail(solved.issues[0].message);
  return ok(dcReport(solved.value));
}

export default function DcCircuitLabTool() {
  return (
    <DualTextShell
      inputLabel="网表"
      outputLabel="工作点"
      inputPlaceholder="V1 1 0 5&#10;R1 1 2 1k&#10;R2 2 0 1k"
      initialInput={SAMPLE}
      onRun={run}
      runLabel="求解"
      rows={12}
      downloadName="dc-operating-point.md"
      downloadMime="text/markdown;charset=utf-8"
      footer={(output) => (
        <div className="space-y-1 text-xs text-muted-foreground">
          <p>每行一个元件：电阻 <code>R1 a b 1k</code>、电压源 <code>V1 a b 5</code>、电流源 <code>I1 a b 1m</code>（电流由 a 经电源流向 b）。</p>
          <p>节点 0 / GND 为参考地；数值支持 k、M、m、u、n 后缀。功率正值为元件消耗，负值为电源输出。</p>
          {output ? null : <p>点「求解」看结果。</p>}
        </div>
      )}
    />
  );
}
