/**
 * Shopify product CSV checks.
 *
 * The file Shopify exports is a wide table where one product spans several
 * rows and only the first row carries the product fields (Handle, Title, …).
 * Almost every import failure traces back to that shape being broken: a blank
 * handle on a row that is not a variant, or two products reusing a handle.
 */

import { parseCsvGrid } from "./csv-table";

export interface ShopifyIssue {
  row: number;
  field: string;
  message: string;
  level: "error" | "warning";
}

export interface ShopifyReport {
  headers: string[];
  rows: number;
  products: number;
  variants: number;
  issues: ShopifyIssue[];
}

/** Headers Shopify requires for a product import; the list is stable across plans. */
export const REQUIRED_HEADERS = ["Handle", "Title", "Vendor", "Type", "Published"];

/** Columns whose values must parse as a number when present. */
const NUMERIC_FIELDS = ["Variant Price", "Variant Compare At Price", "Variant Grams", "Variant Inventory Qty"];

const TRUE_FALSE = new Set(["TRUE", "FALSE", "true", "false", "1", "0"]);

export function validateShopifyCsv(text: string): ShopifyReport {
  const grid = parseCsvGrid(text, ",").filter((row) => row.some((cell) => cell.trim() !== ""));
  const issues: ShopifyIssue[] = [];
  if (grid.length === 0) {
    return { headers: [], rows: 0, products: 0, variants: 0, issues: [{ row: 0, field: "-", message: "文件为空。", level: "error" }] };
  }
  const headers = grid[0].map((h) => h.trim());
  const col = (name: string) => headers.indexOf(name);

  for (const required of REQUIRED_HEADERS) {
    if (col(required) === -1) {
      issues.push({ row: 1, field: required, message: `缺少必需列「${required}」，Shopify 导入会整批失败。`, level: "error" });
    }
  }

  const body = grid.slice(1);
  const seenHandles = new Map<string, { title: string; row: number }>();
  const seenSkus = new Map<string, number>();
  let variants = 0;
  let lastHandle = "";

  body.forEach((row, i) => {
    const rowNumber = i + 2;
    const get = (name: string) => {
      const index = col(name);
      return index === -1 ? "" : (row[index] ?? "").trim();
    };
    const handle = get("Handle");
    const isProductRow = handle !== "";
    if (isProductRow) {
      lastHandle = handle;
      const previous = seenHandles.get(handle);
      const title = get("Title");
      if (!previous) {
        if (!title) {
          issues.push({ row: rowNumber, field: "Title", message: "产品行缺少 Title。", level: "error" });
        } else {
          seenHandles.set(handle, { title, row: rowNumber });
        }
      } else if (title) {
        // Shopify repeats the handle on every variant row, so a repeat is only
        // a collision when the second row also carries a Title.
        issues.push({
          row: rowNumber,
          field: "Handle",
          message: `Handle「${handle}」与第 ${previous.row} 行重复，两个产品会互相覆盖。`,
          level: "error",
        });
      }
    } else {
      if (!lastHandle) {
        issues.push({
          row: rowNumber,
          field: "Handle",
          message: "该行的 Handle 为空，但它前面没有产品行可归属。",
          level: "error",
        });
      }
    }

    for (const field of NUMERIC_FIELDS) {
      const value = get(field);
      if (!value) continue;
      if (!/^-?\d+(\.\d+)?$/.test(value)) {
        issues.push({ row: rowNumber, field, message: `「${value}」不是数字。`, level: "error" });
        continue;
      }
      if (Number(value) < 0 && field !== "Variant Inventory Qty") {
        issues.push({ row: rowNumber, field, message: `不能为负数：${value}。`, level: "error" });
      }
    }

    const published = get("Published");
    if (isProductRow && published && !TRUE_FALSE.has(published)) {
      issues.push({ row: rowNumber, field: "Published", message: `Published 应为 TRUE/FALSE，实际为「${published}」。`, level: "warning" });
    }

    const sku = get("Variant SKU");
    if (sku) {
      variants += 1;
      const first = seenSkus.get(sku);
      if (first) {
        issues.push({ row: rowNumber, field: "Variant SKU", message: `SKU「${sku}」与第 ${first} 行重复，库存会被合并。`, level: "error" });
      } else {
        seenSkus.set(sku, rowNumber);
      }
    }

    const image = get("Image Src");
    if (image && !/^https?:\/\/\S+$/i.test(image)) {
      issues.push({ row: rowNumber, field: "Image Src", message: "图片必须是 http(s) 绝对地址。", level: "warning" });
    }

    const optionName = get("Option1 Name");
    const optionValue = get("Option1 Value");
    if (optionName === "Title" && optionValue === "Default Title" && body.length > 1) {
      issues.push({
        row: rowNumber,
        field: "Option1 Value",
        message: "这一行看起来是「Default Title」占位，导入后会变成真实选项值。",
        level: "warning",
      });
    }
  });

  // A product is a unique handle; a variant is a row that names an SKU. A file
  // with no SKU column still imports, so variants may legitimately be 0.
  return { headers, rows: body.length, products: seenHandles.size, variants, issues };
}

/** Issues grouped by level, errors first — the order a fix list should be read in. */
export function sortIssues(issues: readonly ShopifyIssue[]): ShopifyIssue[] {
  return [...issues].sort((a, b) => {
    if (a.level !== b.level) return a.level === "error" ? -1 : 1;
    return a.row - b.row;
  });
}
