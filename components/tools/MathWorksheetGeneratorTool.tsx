"use client";

/**
 * Math Worksheet Generator — reproducible arithmetic drills with an optional
 * answer key. The same seed always produces the same questions.
 */

import { useMemo, useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { createRng, hashSeed, randInt } from "@/lib/tools-kit/rng";
import { placeholderSvg, worksheetSvg, type WorksheetProblem } from "@/lib/tools-kit/svg-chart";

type Operator = "add" | "subtract" | "multiply" | "divide" | "mixed";

/** Ranges per difficulty, kept small so every answer is a clean whole number. */
const RANGES: Record<string, { add: [number, number]; mul: [number, number] }> = {
  easy: { add: [1, 10], mul: [1, 5] },
  medium: { add: [2, 20], mul: [2, 10] },
  hard: { add: [10, 99], mul: [2, 12] },
};

function buildProblems(
  seed: string,
  operator: Operator,
  difficulty: string,
  count: number
): WorksheetProblem[] {
  const rng = createRng(hashSeed(`${seed}|${operator}|${difficulty}|${count}`));
  const range = RANGES[difficulty] ?? RANGES.easy;
  const problems: WorksheetProblem[] = [];
  const seen = new Set<string>();

  let guard = 0;
  while (problems.length < count && guard < count * 20) {
    guard += 1;
    const kind: Exclude<Operator, "mixed"> =
      operator === "mixed"
        ? (["add", "subtract", "multiply", "divide"] as const)[randInt(rng, 0, 3)]
        : operator;

    let prompt = "";
    let answer = 0;

    if (kind === "add") {
      const a = randInt(rng, range.add[0], range.add[1]);
      const b = randInt(rng, range.add[0], range.add[1]);
      prompt = `${a} + ${b} =`;
      answer = a + b;
    } else if (kind === "subtract") {
      const a = randInt(rng, range.add[0], range.add[1]);
      const b = randInt(rng, range.add[0], a);
      prompt = `${a} − ${b} =`;
      answer = a - b;
    } else if (kind === "multiply") {
      const a = randInt(rng, range.mul[0], range.mul[1]);
      const b = randInt(rng, range.mul[0], range.mul[1]);
      prompt = `${a} × ${b} =`;
      answer = a * b;
    } else {
      const divisor = randInt(rng, range.mul[0], range.mul[1]);
      const quotient = randInt(rng, range.mul[0], range.mul[1]);
      prompt = `${divisor * quotient} ÷ ${divisor} =`;
      answer = quotient;
    }

    if (seen.has(prompt)) continue;
    seen.add(prompt);
    problems.push({ prompt, answer: String(answer) });
  }

  return problems;
}

export default function MathWorksheetGeneratorTool() {
  const [operator, setOperator] = useState<Operator>("mixed");
  const [difficulty, setDifficulty] = useState("easy");
  const [countText, setCountText] = useState("12");
  const [columnsText, setColumnsText] = useState("3");
  const [seed, setSeed] = useState("class-1");
  const [showAnswers, setShowAnswers] = useState(false);

  const state = useMemo(() => {
    const count = Number(countText);
    const columns = Number(columnsText);
    if (!Number.isInteger(count) || count < 1 || count > 60) {
      return { error: "The number of questions must be a whole number between 1 and 60." };
    }
    if (!Number.isInteger(columns) || columns < 1 || columns > 5) {
      return { error: "Columns must be between 1 and 5 so the text still fits." };
    }
    if (!seed.trim()) return { error: "Enter a seed — it is what makes the sheet reproducible." };
    return { error: null, problems: buildProblems(seed, operator, difficulty, count), columns };
  }, [operator, difficulty, countText, columnsText, seed]);

  const problems = state.problems ?? [];
  const svg = state.error
    ? placeholderSvg(state.error)
    : worksheetSvg({
        title: `Maths practice — ${operator}, ${difficulty}`,
        problems,
        columns: state.columns ?? 3,
        showAnswers,
      });

  return (
    <SvgSheetShell
      svg={svg}
      alt={state.error ? "Worksheet placeholder" : `Maths worksheet with ${problems.length} questions`}
      exportName={`worksheet-${seed || "sheet"}`}
      message={state.error}
      controls={
        <>
          <div className="space-y-1.5">
            <label htmlFor="ws-op" className="block text-sm font-medium">
              Operator
            </label>
            <select
              id="ws-op"
              value={operator}
              onChange={(event) => setOperator(event.target.value as Operator)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="add">Addition only</option>
              <option value="subtract">Subtraction only</option>
              <option value="multiply">Multiplication only</option>
              <option value="divide">Division only</option>
              <option value="mixed">Mixed — all four</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ws-level" className="block text-sm font-medium">
              Difficulty
            </label>
            <select
              id="ws-level"
              value={difficulty}
              onChange={(event) => setDifficulty(event.target.value)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="easy">Easy — within 10 and 5</option>
              <option value="medium">Medium — within 20 and 10</option>
              <option value="hard">Hard — two-digit and within 12</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ws-count" className="block text-sm font-medium">
              Questions
            </label>
            <input
              id="ws-count"
              type="number"
              min={1}
              max={60}
              value={countText}
              onChange={(event) => setCountText(event.target.value)}
              className="h-10 w-24 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ws-cols" className="block text-sm font-medium">
              Columns
            </label>
            <input
              id="ws-cols"
              type="number"
              min={1}
              max={5}
              value={columnsText}
              onChange={(event) => setColumnsText(event.target.value)}
              className="h-10 w-24 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ws-seed" className="block text-sm font-medium">
              Seed
            </label>
            <input
              id="ws-seed"
              type="text"
              value={seed}
              onChange={(event) => setSeed(event.target.value)}
              className="h-10 w-40 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showAnswers}
              onChange={(event) => setShowAnswers(event.target.checked)}
            />
            Include the answer key
          </label>
        </>
      }
      footnote="Questions are generated from a mulberry32 generator seeded by the seed, operator, difficulty and count — so the same inputs always give the same sheet, which is what makes an answer key reusable. Arithmetic only: no word problems and no diagrams. Duplicate questions within a sheet are filtered out."
    />
  );
}
