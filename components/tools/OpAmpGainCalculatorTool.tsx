"use client";

/** Op-amp stage solver: gain, output swing and the caveats that matter. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { opAmpSolve, type AmpConfig } from "@/lib/tools-kit/electronics";
import { fail, ok, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const CONFIGS: { value: AmpConfig; label: string }[] = [
  { value: "non-inverting", label: "同相放大（非反相）" },
  { value: "inverting", label: "反相放大" },
  { value: "buffer", label: "电压跟随器" },
  { value: "difference", label: "差分放大（另一端接地）" },
];

/** Parse a field that tolerates a unit suffix like "10k" or "4.7u". */
export function parseQuantity(input: string, suffix: string): number {
  const text = input.trim().toLowerCase().replace(suffix.toLowerCase(), "").replace(/[,\s]/g, "");
  if (!text) return Number.NaN;
  const match = /^(-?\d*\.?\d+)([a-zµ]*)$/.exec(text);
  if (!match) return Number.NaN;
  const value = Number(match[1]);
  const scale: Record<string, number> = {
    "": 1, p: 1e-12, n: 1e-9, u: 1e-6, "µ": 1e-6, m: 1e-3, k: 1e3, meg: 1e6, g: 1e9,
  };
  const factor = scale[match[2]];
  return factor === undefined ? Number.NaN : value * factor;
}

function solve(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const config = (values.config || "non-inverting") as AmpConfig;
  const r1 = config === "buffer" ? 1 : parseQuantity(values.r1 ?? "", "Ω");
  const r2 = config === "buffer" ? 0 : parseQuantity(values.r2 ?? "", "Ω");
  const vin = parseQuantity(values.vin ?? "", "V");

  if (Number.isNaN(vin)) return fail("输入电压看不懂，用数字，可带单位，例如 0.5 或 500m。");
  if (config !== "buffer" && (Number.isNaN(r1) || Number.isNaN(r2))) {
    return fail("电阻看不懂，用数字，可带 k / M 后缀，例如 10k。");
  }
  if (config !== "buffer" && r1 === 0) return fail("R1 不能为 0：这会把增益推到无穷。");

  const result = opAmpSolve({ config, r1, r2, vin });
  const gainDb = Number.isFinite(result.gain) && result.gain !== 0 ? 20 * Math.log10(Math.abs(result.gain)) : Number.NaN;

  const rows: ResultRow[] = [
    { label: "增益", value: Number.isFinite(result.gain) ? result.gain.toFixed(3).replace(/\.?0+$/, "") : "—" },
    { label: "增益（dB）", value: Number.isFinite(gainDb) ? `${gainDb.toFixed(1)} dB` : "—", hint: "只反映幅度，不含相位" },
    { label: "输出电压", value: Number.isFinite(result.vout) ? `${result.vout.toFixed(4).replace(/\.?0+$/, "")} V` : "—" },
    { label: "输出摆幅", value: Number.isFinite(result.vout) ? `±${Math.abs(result.vout).toFixed(3)} V` : "—" },
    { label: "说明", value: result.note },
  ];

  if (config === "buffer") rows.splice(1, 1);
  if (Number.isFinite(r2) && r2 > 0) {
    rows.push({ label: "R2 / R1", value: (r2 / Math.max(r1, Number.EPSILON)).toFixed(3), hint: "反馈网络比例" });
  }
  if (Number.isFinite(result.vout) && Math.abs(result.vout) > 15) {
    rows.push({ label: "注意", value: "输出超过常见运放的 ±15 V 供电轨，实际会削顶，需要更高电源或降低增益。" });
  }
  if (Number.isFinite(result.gain) && Math.abs(result.gain) > 1000) {
    rows.push({ label: "注意", value: "增益很高，实际受增益带宽积限制，可用带宽大约为 GBW / 增益。" });
  }
  return ok(rows);
}

export default function OpAmpGainCalculatorTool() {
  return (
    <FieldCalcShell
      fields={[
        { kind: "select", key: "config", label: "电路", options: CONFIGS, hint: "跟随器忽略 R1/R2" },
        { kind: "text", key: "r1", label: "R1（输入电阻）", placeholder: "10k", hint: "支持 k / M / m 后缀" },
        { kind: "text", key: "r2", label: "R2（反馈电阻）", placeholder: "100k" },
        { kind: "text", key: "vin", label: "输入电压 Vin", placeholder: "0.1", hint: "单位 V" },
      ]}
      initialValues={{ config: "non-inverting", r1: "10k", r2: "100k", vin: "0.1" }}
      compute={solve}
      resultLabel="增益与输出"
      footnote={<p className="text-xs text-muted-foreground">理想运放模型：开环增益无穷、输入阻抗无穷、输出可到电源轨。实际电路还要看增益带宽积、压摆率和输入偏置电流。</p>}
    />
  );
}
