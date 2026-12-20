"use client";

/**
 * Chinese Uppercase Number Converter — CNY financial uppercase with the 零 and
 * 整 rules.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { chineseFinancialUppercase } from "@/lib/tools-kit/math-number";
import { ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  {
    kind: "text",
    key: "amount",
    label: "Amount",
    placeholder: "1234567.89",
    hint: "Digits with an optional two-decimal part. Up to 12 integer digits (below one trillion).",
  },
];

function computeChineseUppercase(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const raw = (values.amount || "").trim();
  const result = chineseFinancialUppercase(raw);
  if (!result.ok) return result;

  const cleaned = raw.replace(/[,¥￥\s]/g, "");
  const [intPart, fracPart = ""] = cleaned.split(".");
  const jiao = fracPart.length > 0 ? fracPart[0] : "0";
  const fen = fracPart.length > 1 ? fracPart[1] : "0";

  return ok<ResultRow[]>([
    { label: "Uppercase", value: result.value },
    { label: "Amount read back", value: cleaned },
    { label: "Integer part", value: intPart.replace(/^0+(?=\d)/, "") },
    { label: "角 (tenths)", value: jiao },
    { label: "分 (hundredths)", value: fen },
  ]);
}

export default function ChineseUppercaseNumberConverterTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ amount: "1234567.89" }}
      compute={computeChineseUppercase}
      resultLabel="Financial uppercase"
      footnote="Only the RMB financial uppercase convention is implemented: 壹贰叁肆伍陆柒捌玖 with 拾佰仟 and the 万/亿 sections, continuous zeros collapsed to a single 零, 整 appended when both 角 and 分 are zero, and 零 inserted when the 角 digit is zero but 分 is not. Amounts of 10¹² and above are refused. The spoken reading (一百零五 rather than 壹佰零伍) is a different convention and is not produced here."
    />
  );
}
