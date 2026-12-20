"use client";

/**
 * Recipe Scaler — multiplies the quantities in a recipe and leaves times and
 * temperatures alone.
 */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { num } from "@/lib/tools-kit/format";
import { scaleRecipe } from "@/lib/tools-kit/math-rate";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE = `Pancakes (serves 4)
200 g plain flour
2 eggs
300 ml milk
1/2 tsp salt
1 1/2 tbsp sugar
Bake at 180C for 20 minutes`;

export default function RecipeScalerTool() {
  const [mode, setMode] = useState<"factor" | "servings">("servings");
  const [factor, setFactor] = useState("2");
  const [fromServings, setFromServings] = useState("4");
  const [toServings, setToServings] = useState("6");
  const [rounding, setRounding] = useState<"decimal" | "eighths">("decimal");

  const resolvedFactor = (): ToolOutcome<number> => {
    if (mode === "factor") {
      const value = num(factor);
      if (!Number.isFinite(value) || value <= 0) return fail("Enter a scale factor above 0, for example 1.5 or 0.5.");
      return ok(value);
    }
    const from = num(fromServings);
    const to = num(toServings);
    if (!Number.isFinite(from) || from <= 0) return fail("Enter the original number of servings.");
    if (!Number.isFinite(to) || to <= 0) return fail("Enter the new number of servings.");
    return ok(to / from);
  };

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const factorResult = resolvedFactor();
    if (!factorResult.ok) return factorResult;
    const scaled = scaleRecipe(input, factorResult.value, { mode: rounding });
    if (!scaled.ok) return fail(scaled.issues[0].message);
    return ok(scaled.value);
  };

  return (
    <DualTextShell
      inputLabel="Recipe text"
      outputLabel="Scaled recipe"
      inputPlaceholder={SAMPLE}
      initialInput=""
      onRun={run}
      runLabel="Scale recipe"
      downloadName="scaled-recipe.txt"
      options={
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <label htmlFor="rs-mode" className="block text-sm font-medium">
              Scale by
            </label>
            <select
              id="rs-mode"
              value={mode}
              onChange={(event) => setMode(event.target.value === "factor" ? "factor" : "servings")}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="servings">Servings (old → new)</option>
              <option value="factor">A multiplier</option>
            </select>
          </div>
          {mode === "factor" ? (
            <div className="space-y-1.5">
              <label htmlFor="rs-factor" className="block text-sm font-medium">
                Multiplier
              </label>
              <input
                id="rs-factor"
                type="number"
                min={0}
                step={0.1}
                value={factor}
                onChange={(event) => setFactor(event.target.value)}
                className="h-10 w-28 rounded-md border border-input bg-background px-3 text-sm"
              />
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <label htmlFor="rs-from" className="block text-sm font-medium">
                  Original servings
                </label>
                <input
                  id="rs-from"
                  type="number"
                  min={1}
                  value={fromServings}
                  onChange={(event) => setFromServings(event.target.value)}
                  className="h-10 w-32 rounded-md border border-input bg-background px-3 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="rs-to" className="block text-sm font-medium">
                  New servings
                </label>
                <input
                  id="rs-to"
                  type="number"
                  min={1}
                  value={toServings}
                  onChange={(event) => setToServings(event.target.value)}
                  className="h-10 w-32 rounded-md border border-input bg-background px-3 text-sm"
                />
              </div>
            </>
          )}
          <div className="space-y-1.5">
            <label htmlFor="rs-round" className="block text-sm font-medium">
              Round amounts
            </label>
            <select
              id="rs-round"
              value={rounding}
              onChange={(event) => setRounding(event.target.value === "eighths" ? "eighths" : "decimal")}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="decimal">Two decimals</option>
              <option value="eighths">Nearest 1/8 (cups and spoons)</option>
            </select>
          </div>
        </div>
      }
      footer={
        <p className="text-sm text-muted-foreground">
          Quantities in cups, grams, spoons and millilitres are multiplied. Any number followed by a
          temperature or a time unit is left exactly as written — doubling 25 minutes of baking
          would ruin the dish, and guessing is worse than telling you. Unit conversion is not done
          here either; use the unit converter if you need cups to millilitres.
        </p>
      }
    />
  );
}
