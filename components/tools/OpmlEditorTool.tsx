"use client";

/** Edit OPML folders and feeds as an indented plain-text outline. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { parseOpml, serializeOpml, type OpmlOutline } from "@/lib/tools-kit/xml-tools";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

function toLines(outlines: OpmlOutline[], depth = 0): string[] {
  const lines: string[] = [];
  for (const outline of outlines) {
    const indent = "  ".repeat(depth);
    if (outline.children?.length) {
      lines.push(`${indent}${outline.text} (folder)`);
      lines.push(...toLines(outline.children, depth + 1));
    } else {
      lines.push(`${indent}${outline.text} | ${outline.xmlUrl ?? ""}`);
    }
  }
  return lines;
}

function fromLines(input: string): ToolOutcome<OpmlOutline[]> {
  const rows = input.split(/\r?\n/).map((line) => line.replace(/\t/g, "  ")).filter((line) => line.trim());
  if (rows.length === 0) return fail("Paste an outline first.");
  const root: OpmlOutline[] = [];
  const stack: { depth: number; outline: OpmlOutline }[] = [];
  for (let index = 0; index < rows.length; index += 1) {
    const raw = rows[index];
    const leading = raw.match(/^\s*/)?.[0].length ?? 0;
    const depth = Math.floor(leading / 2);
    const text = raw.trim();
    if (text.endsWith("(folder)")) {
      const outline: OpmlOutline = { text: text.replace(/\s*\(folder\)$/, "") };
      while (stack.length > 0 && stack[stack.length - 1].depth >= depth) stack.pop();
      if (stack.length === 0) root.push(outline);
      else {
        const parent = stack[stack.length - 1].outline;
        parent.children = [...(parent.children ?? []), outline];
      }
      stack.push({ depth, outline });
      continue;
    }
    const [name, url] = text.split("|").map((part) => part.trim());
    if (!name || !url) return fail(`Line ${index + 1} needs "name | feed URL" or a "(folder)" marker.`);
    const outline: OpmlOutline = { text: name, type: "rss", xmlUrl: url };
    while (stack.length > 0 && stack[stack.length - 1].depth >= depth) stack.pop();
    if (stack.length === 0) root.push(outline);
    else {
      const parent = stack[stack.length - 1].outline;
      parent.children = [...(parent.children ?? []), outline];
    }
  }
  return ok(root);
}

export default function OpmlEditorTool() {
  const [direction, setDirection] = useState<"edit" | "xml">("edit");

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    if (direction === "edit") {
      const outcome = parseOpml(input);
      if (!outcome.ok) return outcome;
      return ok(toLines(outcome.value).join("\n"));
    }
    const outcome = fromLines(input);
    if (!outcome.ok) return outcome;
    return ok(serializeOpml(outcome.value));
  };

  return (
    <DualTextShell
      inputLabel={direction === "edit" ? "OPML XML" : "Outline (indent with two spaces)"}
      outputLabel={direction === "edit" ? "Editable outline" : "OPML XML"}
      inputPlaceholder={direction === "edit" ? '<?xml version="1.0"?><opml version="1.0">…' : "News (folder)\n  Example | https://example.com/feed.xml"}
      onRun={run}
      runLabel={direction === "edit" ? "Open outline" : "Build OPML"}
      downloadName={direction === "edit" ? "opml-outline.txt" : "subscriptions.opml"}
      downloadMime="text/xml;charset=utf-8"
      options={
        <div className="space-y-1.5">
          <label htmlFor="opml-direction" className="block text-sm font-medium">Direction</label>
          <select id="opml-direction" value={direction} onChange={(event) => setDirection(event.target.value as "edit" | "xml")}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm">
            <option value="edit">OPML → editable outline</option>
            <option value="xml">Outline → OPML XML</option>
          </select>
        </div>
      }
      footer={() => (
        <p>
          Only OPML 1.0/1.1 folders and feeds with the common attributes are handled. Unknown extension
          nodes are dropped when rebuilding. Feed URLs are never requested or validated — this is an
          offline editor, and nothing is uploaded.
        </p>
      )}
    />
  );
}
