"use client";

/** GS1 mod-10 check digit for GTIN-8/12/13/14, SSCC and any plain digit body. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { gs1CheckDigit, isValidGtin, withCheckDigit } from "@/lib/tools-kit/gs1";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const fields: FieldSpec[] = [
  {
    kind: "text",
    key: "body",
    label: "不含校验位的数字",
    placeholder: "0950110153000",
    hint: "GTIN-13 写 12 位，GTIN-14 写 13 位，GTIN-12（UPC）写 11 位",
  },
];

function compute(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const body = (values.body ?? "").replace(/\s|-/g, "");
  if (!body) return fail("先输入一串数字，例如 0950110153000。");
  if (!/^\d+$/.test(body)) return fail("只接受数字，请去掉字母和符号。");
  const check = gs1CheckDigit(body);
  const full = withCheckDigit(body);
  const rows: ResultRow[] = [
    { label: "校验位", value: String(check) },
    { label: "完整号码", value: full },
    { label: "GTIN-13 写法", value: full.length === 13 ? full : full.length === 14 ? full.slice(0, 13) : "—", hint: "零售条码通常打 13 位" },
    { label: "GTIN-14 写法", value: full.length === 14 ? full : full.length === 13 ? `0${full}` : "—", hint: "箱码在左侧补 0" },
    { label: "校验结论", value: isValidGtin(full) ? "通过（末位与计算值一致）" : "不通过" },
  ];
  if (full.length === 12) rows.push({ label: "UPC-A", value: full, hint: "12 位即 UPC-A" });
  return ok(rows);
}

export default function Gs1CheckDigitCalculatorTool() {
  return (
    <FieldCalcShell
      fields={fields}
      initialValues={{ body: "0950110153000" }}
      compute={compute}
      resultLabel="校验位结果"
      footnote="算法是 GS1 的 mod-10：从右往左、以 3 和 1 交替加权，取补数到 10。位次从右数第二位开始算权重 3，所以位数不同结果也不同——贴标前用实际长度复算一次。"
    />
  );
}
