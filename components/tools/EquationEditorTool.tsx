"use client";

/**
 * Equation Editor — one-click LaTeX templates, live MathML output and a
 * rendered preview in the footer.
 */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { EQUATION_TEMPLATES, LATEX_SUBSET, latexToMathml } from "@/lib/tools-kit/latex";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const DEFAULT_TEMPLATE = EQUATION_TEMPLATES.find((entry) => entry.id === "quadratic")?.latex ?? "\\frac{a}{b}";

export default function EquationEditorTool() {
  const [templateId, setTemplateId] = useState("quadratic");

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const result = latexToMathml(input);
    if (!result.ok) return fail(result.issues[0].message);
    return ok(result.value.element);
  };

  return (
    <DualTextShell
      key={templateId}
      inputLabel="LaTeX source"
      outputLabel="MathML"
      initialInput={DEFAULT_TEMPLATE}
      inputPlaceholder={"x = \\frac{-b \\pm \\sqrt{b^{2} - 4ac}}{2a}"}
      onRun={run}
      runLabel="Convert"
      downloadName="equation.mathml"
      downloadMime="application/mathml+xml"
      options={
        <div className="space-y-2">
          <p className="text-sm font-medium">Templates</p>
          <div className="flex flex-wrap gap-2">
            {EQUATION_TEMPLATES.map((template) => (
              <button
                key={template.id}
                type="button"
                onClick={() => setTemplateId(template.id)}
                className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                  templateId === template.id
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-input hover:bg-muted"
                }`}
              >
                {template.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Picking a template reloads the source box with that snippet — anything you typed is replaced, so
            copy it out first if you want to keep it.
          </p>
        </div>
      }
      footer={(output) => {
        if (!output) return null;
        // `output` is the full <math> element produced by latexToMathml, which
        // escapes every text node — safe to inject as a live preview.
        const mathml = output;
        return (
          <div className="space-y-2">
            <p className="text-sm font-medium">Preview</p>
            <div
              className="overflow-x-auto rounded-lg border bg-white p-3 text-black [&_math]:text-lg"
              // The MathML is produced by latexToMathml, which escapes every text node.
              dangerouslySetInnerHTML={{ __html: mathml }}
            />
            <p className="text-xs">
              MathML renders natively in Chrome 109+, Safari and Firefox. The subset supported here is{" "}
              {LATEX_SUBSET.length} forms: fractions, roots, super/subscripts, Greek letters, operators,
              function names, \text{"{}"}, delimiters and the cases / pmatrix / bmatrix / matrix environments.
            </p>
          </div>
        );
      }}
    />
  );
}
