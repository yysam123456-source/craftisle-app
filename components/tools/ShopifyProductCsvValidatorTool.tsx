"use client";

/** Shopify product CSV validator — per-row import errors, errors first. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { ok } from "@/lib/tools-kit/types";
import { sortIssues, validateShopifyCsv } from "@/lib/tools-kit/shopify-csv";

const SAMPLE = [
  "Handle,Title,Vendor,Type,Published,Variant SKU,Variant Price,Image Src",
  "cotton-tee,Cotton Tee,Acme,Shirt,TRUE,SKU-1,19.99,https://cdn.example.com/a.jpg",
  "cotton-tee,,,,,,,",
  "mug,Coffee Mug,Acme,Home,TRUE,SKU-1,abc,/images/b.jpg",
].join("\n");

export default function ShopifyProductCsvValidatorTool() {
  return (
    <DualTextShell
      inputLabel="Shopify product CSV"
      outputLabel="Report"
      initialInput={SAMPLE}
      runLabel="Validate"
      downloadName="shopify-report.txt"
      rows={14}
      onRun={(input) => {
        const report = validateShopifyCsv(input);
        const errors = report.issues.filter((i) => i.level === "error");
        const warnings = report.issues.filter((i) => i.level === "warning");
        const lines = [
          `行数 ${report.rows} · 产品 ${report.products} · 变体 ${report.variants}`,
          `错误 ${errors.length} · 警告 ${warnings.length}`,
          "",
          ...sortIssues(report.issues).map(
            (issue) => `[${issue.level === "error" ? "错误" : "警告"}] 第 ${issue.row} 行 · ${issue.field}: ${issue.message}`
          ),
          report.issues.length === 0 ? "没有发现问题。" : "",
        ];
        return ok(lines.join("\n").trim());
      }}
    />
  );
}
