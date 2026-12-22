"use client";

/** XPath tester — XML on the left, expression above, matches on the right. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { parseXml } from "@/lib/tools-kit/xml-dom";
import { XPATH_NOTES, evaluateXPath } from "@/lib/tools-kit/xpath";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE_XML = `<?xml version="1.0"?>
<catalog owner="Ada">
  <book id="b1" class="fiction hardcover">
    <title>Alpha</title>
    <price currency="USD">8.95</price>
  </book>
  <book id="b2" class="fiction">
    <title>Beta</title>
    <price currency="USD">12.99</price>
  </book>
  <book id="b3" class="reference">
    <title>Delta</title>
    <price currency="EUR">45.00</price>
  </book>
</catalog>`;

const EXAMPLES = ["/catalog/book/title", "//book[@id='b2']/price", "//book[price>10]/title", "//@id", "//book[last()]"];

export default function XpathTesterTool() {
  const [expression, setExpression] = useState("//book[price>10]/title");

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const document = parseXml(input);
    if (!document.ok) return fail(document.issues[0].message);
    const result = evaluateXPath(document.value, expression);
    if (!result.ok) return fail(result.issues[0].message);
    const { matches } = result.value;
    if (matches.length === 0) return ok("No match. The expression is valid, but nothing in this document matches it.");
    return ok(
      `${matches.length} match${matches.length === 1 ? "" : "es"}\n\n${matches
        .map((match) => `${match.path} = ${JSON.stringify(match.value)}`)
        .join("\n")}`
    );
  };

  return (
    <DualTextShell
      inputLabel="XML document"
      outputLabel="Matches (path = value)"
      initialInput={SAMPLE_XML}
      onRun={run}
      runLabel="Evaluate"
      downloadName="xpath-matches.txt"
      rows={16}
      hideDownload
      options={
        <div className="space-y-3">
          <div className="space-y-1">
            <label htmlFor="xpath-expression" className="text-sm font-medium">
              XPath expression
            </label>
            <input
              id="xpath-expression"
              value={expression}
              onChange={(event) => setExpression(event.target.value)}
              spellCheck={false}
              className="w-full rounded-md border bg-background px-3 py-2 font-mono text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => setExpression(example)}
                className="rounded-full border px-2.5 py-1 font-mono text-xs text-muted-foreground hover:border-primary hover:text-primary"
              >
                {example}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">{XPATH_NOTES[2]}</p>
        </div>
      }
    />
  );
}
