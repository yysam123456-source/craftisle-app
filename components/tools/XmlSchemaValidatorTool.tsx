"use client";

/** XSD validator — XML on the left, the schema in the options block. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { parseXml } from "@/lib/tools-kit/xml-dom";
import { XSD_NOTES, formatXsdResult, parseSchema, validateXml } from "@/lib/tools-kit/xsd";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE_XSD = `<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema">
  <xs:element name="order">
    <xs:complexType>
      <xs:sequence>
        <xs:element name="item" maxOccurs="unbounded">
          <xs:complexType>
            <xs:sequence>
              <xs:element name="name" type="xs:string"/>
              <xs:element name="qty" type="xs:positiveInteger"/>
              <xs:element name="price" type="xs:decimal"/>
            </xs:sequence>
            <xs:attribute name="sku" type="xs:string" use="required"/>
          </xs:complexType>
        </xs:element>
        <xs:element name="status" type="xs:string" minOccurs="0"/>
      </xs:sequence>
      <xs:attribute name="id" type="xs:string" use="required"/>
    </xs:complexType>
  </xs:element>
</xs:schema>`;

const SAMPLE_XML = `<order id="A-1042">
  <item sku="P-1"><name>Pen</name><qty>2</qty><price>3.50</price></item>
  <item sku="P-2"><name>Notebook</name><qty>0</qty><price>7.00</price></item>
  <status>draft</status>
</order>`;

export default function XmlSchemaValidatorTool() {
  const [schemaText, setSchemaText] = useState(SAMPLE_XSD);

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const xml = parseXml(input);
    if (!xml.ok) return fail(xml.issues[0].message);
    const xsd = parseXml(schemaText);
    if (!xsd.ok) return fail(`Schema: ${xsd.issues[0].message}`);
    const schema = parseSchema(xsd.value);
    if (!schema.ok) return fail(schema.issues[0].message);
    const result = validateXml(xml.value, schema.value);
    if (!result.ok) return fail(result.issues[0].message);
    return ok(formatXsdResult(result.value));
  };

  return (
    <DualTextShell
      inputLabel="XML document"
      outputLabel="Validation report"
      initialInput={SAMPLE_XML}
      onRun={run}
      runLabel="Validate"
      downloadName="validation-report.txt"
      rows={14}
      hideDownload
      options={
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="xsd-source" className="text-sm font-medium">
              XSD schema
            </label>
            <button
              type="button"
              className="text-xs text-muted-foreground underline"
              onClick={() => setSchemaText(SAMPLE_XSD)}
            >
              Reset sample
            </button>
          </div>
          <textarea
            id="xsd-source"
            value={schemaText}
            onChange={(event) => setSchemaText(event.target.value)}
            spellCheck={false}
            rows={10}
            className="w-full rounded-md border bg-background px-3 py-2 font-mono text-xs"
          />
          <p className="text-xs text-muted-foreground">{XSD_NOTES[3]}</p>
        </div>
      }
    />
  );
}
