"use client";

/** XML → JSON with the attribute prefix, text key and type coercion exposed. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { parseXml } from "@/lib/tools-kit/xml-dom";
import { DEFAULT_XML_OPTIONS, XML_TO_JSON_NOTES, xmlToJsonText, xmlSummary } from "@/lib/tools-kit/xml-to-json";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE_XML = `<?xml version="1.0"?>
<order id="A-1042" placed="2026-03-04">
  <customer email="ada@example.com">
    <name>Ada Lovelace</name>
    <vip>true</vip>
  </customer>
  <items>
    <item sku="P-1"><name>Pen</name><qty>2</qty><price>3.50</price></item>
    <item sku="P-2"><name>Notebook</name><qty>1</qty><price>7.00</price></item>
  </items>
  <note><![CDATA[Leave at the door & ring once]]></note>
</order>`;

export default function XmlToJsonConverterTool() {
  const [attributePrefix, setAttributePrefix] = useState("@");
  const [coerceTypes, setCoerceTypes] = useState(false);

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const document = parseXml(input);
    if (!document.ok) return fail(document.issues[0].message);
    const text = xmlToJsonText(document.value, { ...DEFAULT_XML_OPTIONS, attributePrefix, coerceTypes });
    return ok(`${text}\n\n/* ${xmlSummary(document.value)} */`);
  };

  return (
    <DualTextShell
      inputLabel="XML"
      outputLabel="JSON"
      initialInput={SAMPLE_XML}
      onRun={run}
      runLabel="Convert to JSON"
      downloadName="converted.json"
      downloadMime="application/json;charset=utf-8"
      rows={16}
      options={
        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-1">
              <label htmlFor="xml-attr-prefix" className="text-sm font-medium">
                Attribute prefix
              </label>
              <input
                id="xml-attr-prefix"
                value={attributePrefix}
                onChange={(event) => setAttributePrefix(event.target.value)}
                className="w-24 rounded-md border bg-background px-3 py-2 font-mono text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={coerceTypes} onChange={(event) => setCoerceTypes(event.target.checked)} />
              Convert numbers and booleans
            </label>
          </div>
          <ul className="space-y-1 text-xs text-muted-foreground">
            {XML_TO_JSON_NOTES.slice(0, 4).map((note) => (
              <li key={note}>· {note}</li>
            ))}
          </ul>
        </div>
      }
    />
  );
}
