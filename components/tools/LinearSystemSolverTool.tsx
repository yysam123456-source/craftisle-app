"use client";

/**
 * Linear System Solver — 2x2 or 3x3 systems from augmented rows, classified as
 * unique, inconsistent or dependent.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt } from "@/lib/tools-kit/format";
import { formatMatrix, parseAugmented, rref, solveLinearSystem } from "@/lib/tools-kit/math-linear";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";
import { determinant } from "@/lib/tools-kit/math-linear";

const FIELDS: FieldSpec[] = [
  {
    kind: "select",
    key: "size",
    label: "System size",
    options: [
      { value: "2", label: "2 × 2 — two equations, two unknowns" },
      { value: "3", label: "3 × 3 — three equations, three unknowns" },
    ],
  },
  {
    kind: "text",
    key: "row1",
    label: "Row 1 — coefficients then the right-hand side",
    placeholder: "1 1 | 3",
    hint: "Coefficients and the constant, separated by spaces. A | is optional.",
  },
  { kind: "text", key: "row2", label: "Row 2", placeholder: "1 -1 | 1" },
  { kind: "text", key: "row3", label: "Row 3 (3 × 3 only)", placeholder: "2 1 -1 | 8" },
];

function computeSystem(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const size = values.size === "3" ? 3 : 2;
  const rows = [values.row1, values.row2, values.row3].slice(0, size);
  if (rows.some((row) => !row || !row.trim())) {
    return fail(`Enter all ${size} rows, for example "1 1 | 3".`);
  }

  const parsed = parseAugmented(rows.join("\n"));
  if (!parsed.ok) return parsed;
  const matrix = parsed.value;

  for (const [index, row] of matrix.entries()) {
    if (row.length !== size + 1) {
      return fail(
        `Row ${index + 1} has ${row.length} entries but needs ${size + 1}: ${size} coefficients plus the right-hand side.`
      );
    }
  }
  if (matrix.length !== size) {
    return fail(`Enter exactly ${size} rows for a ${size} × ${size} system.`);
  }

  const result = solveLinearSystem(matrix);
  if (!result.ok) return result;
  const r = result.value;

  const coefficients = matrix.map((row) => row.slice(0, size));
  const det = determinant(coefficients);

  const rowsOut: ResultRow[] = [
    {
      label: "Classification",
      value:
        r.status === "unique"
          ? "Unique solution"
          : r.status === "none"
            ? "No solution — the equations contradict each other"
            : "Infinitely many solutions — the equations are dependent",
    },
    { label: "Rank of the coefficients", value: String(r.rank) },
    { label: "Rank of the augmented matrix", value: String(r.augmentedRank) },
    { label: "Determinant", value: det === null ? "—" : fmt(det, 6), hint: "zero determinant means no unique solution" },
  ];

  if (r.status === "unique" && r.solution) {
    r.solution.forEach((value, index) => {
      rowsOut.push({ label: `x${index + 1}`, value: fmt(value, 6) });
    });
  } else if (r.status === "infinite") {
    rowsOut.push({
      label: "Free variables",
      value: String(size - r.rank),
      hint: "the reduced rows below show the general form",
    });
  }

  const reduced = rref(matrix);
  return ok([
    ...rowsOut,
    { label: "Reduced row echelon form", value: formatMatrix(reduced.matrix, 4) },
  ]);
}

export default function LinearSystemSolverTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ size: "2", row1: "1 1 | 3", row2: "1 -1 | 1" }}
      compute={computeSystem}
      resultLabel="Solution"
      footnote="Gauss-Jordan elimination with partial pivoting; a pivot below 1e-9 counts as zero, which is what decides 'unique', 'no solution' and 'infinitely many'. Systems here stop at 3 × 3, and a dependent system is reported with its free-variable count and the reduced rows rather than an enumerated family."
    />
  );
}
