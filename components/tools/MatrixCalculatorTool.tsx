"use client";

/**
 * Matrix Calculator — multiply, add, subtract, scale, transpose, determinant
 * and inverse for matrices up to 4 x 4.
 */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import {
  determinant,
  inverse,
  matrixAdd,
  matrixMul,
  matrixScale,
  matrixSub,
  matrixTranspose,
  parseMatrix,
} from "@/lib/tools-kit/math-linear";
import { formatMatrix } from "@/lib/tools-kit/math-linear";
import { fmt, num } from "@/lib/tools-kit/format";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

type Operation = "multiply" | "add" | "subtract" | "transpose" | "determinant" | "inverse" | "scale";

const OPERATIONS: { value: Operation; label: string }[] = [
  { value: "multiply", label: "A × B" },
  { value: "add", label: "A + B" },
  { value: "subtract", label: "A − B" },
  { value: "scale", label: "k × A" },
  { value: "transpose", label: "Aᵀ (transpose)" },
  { value: "determinant", label: "det(A)" },
  { value: "inverse", label: "A⁻¹ (inverse)" },
];

const SAMPLE = "1 2\n3 4\n\n5 6\n7 8";

export default function MatrixCalculatorTool() {
  const [operation, setOperation] = useState<Operation>("multiply");
  const [scalar, setScalar] = useState("2");

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");

    // Matrices are separated by a blank line.
    const blocks = input
      .split(/\n\s*\n/)
      .map((block) => block.trim())
      .filter(Boolean);

    const first = parseMatrix(blocks[0] ?? "");
    if (!first.ok) return fail(`Matrix A: ${first.issues[0].message}`);
    const a = first.value;

    const needsSecond = operation === "multiply" || operation === "add" || operation === "subtract";
    let b: number[][] | null = null;
    if (needsSecond) {
      if (blocks.length < 2) {
        return fail("Add the second matrix below the first, separated by a blank line.");
      }
      const second = parseMatrix(blocks[1]);
      if (!second.ok) return fail(`Matrix B: ${second.issues[0].message}`);
      b = second.value;
    }

    const header = `Operation: ${OPERATIONS.find((entry) => entry.value === operation)?.label ?? operation}`;
    const lines: string[] = [header, ""];

    if (operation === "multiply") {
      const product = matrixMul(a, b as number[][]);
      if (!product.ok) return product;
      lines.push("Result:", formatMatrix(product.value));
    } else if (operation === "add" || operation === "subtract") {
      if (a.length !== (b as number[][]).length || a[0].length !== (b as number[][])[0].length) {
        return fail(
          `Addition needs matching shapes: A is ${a.length}×${a[0].length} but B is ${(b as number[][]).length}×${(b as number[][])[0].length}.`
        );
      }
      const result = operation === "add" ? matrixAdd(a, b as number[][]) : matrixSub(a, b as number[][]);
      lines.push("Result:", formatMatrix(result));
    } else if (operation === "scale") {
      const k = num(scalar);
      if (!Number.isFinite(k)) return fail("Enter a numeric scalar in the k field.");
      lines.push(`Scalar k = ${fmt(k, 4)}`, "", "Result:", formatMatrix(matrixScale(a, k)));
    } else if (operation === "transpose") {
      lines.push("Result:", formatMatrix(matrixTranspose(a)));
    } else if (operation === "determinant") {
      const det = determinant(a);
      if (det === null) return fail("Only a square matrix has a determinant — matrix A must have as many rows as columns.");
      lines.push(`det(A) = ${fmt(det, 6)}`);
      lines.push("", det === 0 ? "The matrix is singular: it has no inverse." : "The matrix is invertible.");
    } else if (operation === "inverse") {
      const inv = inverse(a);
      if (!inv.ok) return inv;
      lines.push("Result:", formatMatrix(inv.value, 6));
    }

    lines.push("", "Matrix A:", formatMatrix(a));
    if (b) lines.push("", "Matrix B:", formatMatrix(b));

    return ok(lines.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="Matrix A — and matrix B after a blank line"
      outputLabel="Result"
      inputPlaceholder={SAMPLE}
      initialInput=""
      onRun={run}
      runLabel="Calculate"
      downloadName="matrix-result.txt"
      options={
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <label htmlFor="mx-op" className="block text-sm font-medium">
              Operation
            </label>
            <select
              id="mx-op"
              value={operation}
              onChange={(event) => setOperation(event.target.value as Operation)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              {OPERATIONS.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="mx-k" className="block text-sm font-medium">
              Scalar k
            </label>
            <input
              id="mx-k"
              type="number"
              step="any"
              value={scalar}
              onChange={(event) => setScalar(event.target.value)}
              className="h-10 w-28 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            One row per line, entries separated by spaces or commas. Put a blank line between matrix A and
            matrix B. Matrices are limited to 4 × 4.
          </p>
        </div>
      }
      footer={
        <p className="text-sm text-muted-foreground">
          Gaussian elimination with partial pivoting; a pivot below 1e-9 is treated as zero, so a
          numerically singular matrix is reported as having no inverse rather than returning huge
          numbers. Matrices stop at 4 × 4 and only square matrices get a determinant or an inverse.
        </p>
      }
    />
  );
}
