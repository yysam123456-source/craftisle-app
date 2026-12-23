"use client";

/** Karnaugh map / Quine–McCluskey minimiser with the truth table underneath. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { grayGrid, minimize } from "@/lib/tools-kit/karnaugh";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const fields: FieldSpec[] = [
  {
    kind: "select",
    key: "vars",
    label: "变量数",
    options: [
      { value: "2", label: "2 个变量（4 格）" },
      { value: "3", label: "3 个变量（8 格）" },
      { value: "4", label: "4 个变量（16 格）" },
      { value: "5", label: "5 个变量（32 格）" },
    ],
  },
  { kind: "text", key: "minterms", label: "为 1 的格（最小项）", placeholder: "1,3,5,7", hint: "十进制编号，支持 1,3,5-7 区间写法" },
  { kind: "text", key: "dontcares", label: "无关项（可选）", placeholder: "9,11" },
];

function compute(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const width = Number(values.vars ?? "3");
  const result = minimize(values.minterms ?? "", values.dontcares ?? "", width);
  const hardIssues = result.issues.filter((issue) => issue.includes("看不懂"));
  if (hardIssues.length) return fail(hardIssues[0]);

  const rows: ResultRow[] = [
    { label: "最简与或式", value: result.expression },
    { label: "乘积项个数", value: String(result.terms.length), hint: "每个乘积项对应卡诺图上的一个圈" },
    { label: "本质蕴涵项", value: String(result.essential.length) },
  ];
  for (const term of result.terms) {
    rows.push({ label: `项 ${term.expression}`, value: `覆盖 ${term.covers.join(", ") || "—"}`, hint: term.pattern });
  }
  for (const issue of result.issues.filter((issue) => !hardIssues.includes(issue))) {
    rows.push({ label: "提醒", value: issue });
  }
  return ok(rows);
}

export default function KarnaughMapSolverTool() {
  const truthTable = (values: Record<string, string>): React.ReactNode => {
    const width = Number(values.vars ?? "3");
    const result = minimize(values.minterms ?? "", values.dontcares ?? "", width);
    const grid = grayGrid(width);
    return (
      <div className="space-y-3">
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/60">
              <tr>
                <th className="px-2 py-1">#</th>
                {result.variables.map((name) => (
                  <th key={name} className="px-2 py-1">{name}</th>
                ))}
                <th className="px-2 py-1">F</th>
              </tr>
            </thead>
            <tbody>
              {result.truth.map((row) => (
                <tr key={row.index} className="border-t">
                  <td className="px-2 py-1 font-mono">{row.index}</td>
                  {row.bits.split("").map((bit, index) => (
                    <td key={`${row.index}-${index}`} className="px-2 py-1 font-mono">{bit}</td>
                  ))}
                  <td className={`px-2 py-1 font-mono ${row.value === "1" ? "text-emerald-700 dark:text-emerald-300" : row.value === "X" ? "text-amber-600" : "text-muted-foreground"}`}>
                    {row.value}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-center text-xs">
            <tbody>
              {grid.map((rowCells, rowIndex) => (
                <tr key={rowIndex} className="border-t">
                  {rowCells.map((cell) => {
                    const cellValue = result.truth[cell]?.value ?? "0";
                    return (
                      <td
                        key={cell}
                        className={`px-3 py-2 font-mono ${cellValue === "1" ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100" : cellValue === "X" ? "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100" : ""}`}
                        title={`格 ${cell}`}
                      >
                        {cellValue}
                        <span className="ml-1 text-[10px] text-muted-foreground">{cell}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <FieldCalcShell
      fields={fields}
      initialValues={{ vars: "3", minterms: "1,3,5,7", dontcares: "" }}
      compute={compute}
      resultLabel="化简结果"
      footnote={(values) => (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">
            用 Quine–McCluskey 求全部质蕴涵项，再取本质项并按覆盖数补齐。网格按格雷码排布，相邻格只差一位，和手画卡诺图一致。
          </p>
          {truthTable(values)}
        </div>
      )}
    />
  );
}
