"use client";

/** Combinational logic from a netlist, with a full truth table. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { buildLogicTable, parseLogic, tableTsv } from "@/lib/tools-kit/logic";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE = `# 半加器
IN a b
XOR s a b
AND c a b
OUT sum s
OUT carry c`;

function run(input: string): ToolOutcome<string> {
  const parsed = parseLogic(input);
  if (!parsed.ok) return fail(parsed.issues[0].message);
  const table = buildLogicTable(parsed.value);
  if (table.issues.length) return fail(table.issues[0]);
  if (!table.exhaustive) {
    return ok(`输入 ${table.inputs.length} 个（${table.inputs.join(", ")}），超过穷举上限。\n输出：${table.outputs.join(", ")}`);
  }
  return ok(tableTsv(table));
}

export default function LogicCircuitSimulatorTool() {
  return (
    <DualTextShell
      inputLabel="门级网表"
      outputLabel="真值表（TSV）"
      inputPlaceholder="IN a b&#10;AND g1 a b&#10;OUT y g1"
      initialInput={SAMPLE}
      onRun={run}
      runLabel="生成真值表"
      rows={10}
      downloadName="truth-table.tsv"
      downloadMime="text/tab-separated-values;charset=utf-8"
      footer={() => (
          <div className="space-y-1 text-xs text-muted-foreground">
            <p>支持 AND / OR / NOT / NAND / NOR / XOR / XNOR / BUF，先写输出名再写输入：<code>AND g1 a b</code>。</p>
            <p>用 <code>IN a b</code> 声明输入、<code>OUT y g1</code> 声明输出；输入不超过 12 个时输出完整真值表，可直接粘贴进表格。</p>
            <p>存在组合环路时会明确报错，而不是给出看似正常的结果。</p>
          </div>
      )}
    />
  );
}
