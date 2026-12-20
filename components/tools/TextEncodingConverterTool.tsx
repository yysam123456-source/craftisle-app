"use client";

/**
 * Text Encoding Converter — text ⇄ hex/base64 with UTF-8, UTF-16 and the
 * decode-only CJK encodings. The GBK limitation is stated on the page, not
 * hidden in a code comment.
 */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import {
  convertText,
  ENCODINGS,
  repairMojibake,
  type CharEncoding,
  type TransferFormat,
} from "@/lib/tools-kit/text-encoding";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const FORMATS: { value: TransferFormat; label: string }[] = [
  { value: "text", label: "Text" },
  { value: "hex", label: "Hex bytes" },
  { value: "base64", label: "Base64" },
];

export default function TextEncodingConverterTool() {
  const [inputFormat, setInputFormat] = useState<TransferFormat>("text");
  const [outputFormat, setOutputFormat] = useState<TransferFormat>("hex");
  const [encoding, setEncoding] = useState<CharEncoding>("utf-8");
  const [garbled, setGarbled] = useState("");
  const [candidates, setCandidates] = useState<string[]>([]);

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const result = convertText(input, { inputFormat, outputFormat, encoding });
    if (!result.ok) return fail(result.issues[0].message);
    return ok(result.value.output);
  };

  const handleRepair = () => {
    const result = repairMojibake(garbled);
    setCandidates(
      result.ok ? result.value : [result.issues[0]?.message ?? "No alternative decoding differed."]
    );
  };

  return (
    <DualTextShell
      inputLabel={`Input (${FORMATS.find((f) => f.value === inputFormat)?.label})`}
      outputLabel={`Output (${FORMATS.find((f) => f.value === outputFormat)?.label})`}
      inputPlaceholder="Hello 世界"
      initialInput=""
      onRun={run}
      runLabel="Convert"
      downloadName="encoded.txt"
      options={
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-1.5">
              <label htmlFor="tec-in" className="block text-sm font-medium">
                Input format
              </label>
              <select
                id="tec-in"
                value={inputFormat}
                onChange={(event) => setInputFormat(event.target.value as TransferFormat)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                {FORMATS.map((format) => (
                  <option key={format.value} value={format.value}>
                    {format.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="tec-out" className="block text-sm font-medium">
                Output format
              </label>
              <select
                id="tec-out"
                value={outputFormat}
                onChange={(event) => setOutputFormat(event.target.value as TransferFormat)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                {FORMATS.map((format) => (
                  <option key={format.value} value={format.value}>
                    {format.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="tec-enc" className="block text-sm font-medium">
                Character encoding
              </label>
              <select
                id="tec-enc"
                value={encoding}
                onChange={(event) => setEncoding(event.target.value as CharEncoding)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                {ENCODINGS.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="tec-repair" className="block text-sm font-medium">
              Garbled text to diagnose (optional)
            </label>
            <textarea
              id="tec-repair"
              value={garbled}
              rows={3}
              spellCheck={false}
              placeholder="Paste mojibake here, e.g. Ã© or 锟斤拷"
              onChange={(event) => {
                setGarbled(event.target.value);
                setCandidates([]);
              }}
              className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs"
            />
            <button
              type="button"
              onClick={handleRepair}
              className="rounded-md border border-input px-3 py-1.5 text-sm hover:bg-muted"
            >
              Try to repair it
            </button>
            {candidates.length > 0 && (
              <ul className="space-y-1.5" aria-live="polite">
                {candidates.map((candidate, index) => (
                  <li
                    key={index}
                    className="rounded-md border bg-background px-3 py-2 font-mono text-xs"
                  >
                    {candidate}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            Browsers ship decoders for UTF-8, UTF-16LE/BE, GBK, GB18030, Big5, Shift_JIS, EUC-KR and
            Windows-1252, but encoders only for UTF-8. UTF-16 is encoded by hand here. GBK-family
            encodings are listed as decode only: you can read bytes stored in GBK, you cannot write
            them.
          </p>
        </div>
      }
      footer={(output) => {
        if (!output) return null;
        const summary =
          outputFormat === "hex"
            ? `${Math.floor(output.replace(/\s/g, "").length / 2)} byte(s) of hex output.`
            : outputFormat === "base64"
              ? `${output.length} base64 character(s).`
              : `${output.length} character(s) of text.`;
        return (
          <p className="text-sm text-muted-foreground">
            {summary} Everything runs in this tab — no upload, no server round trip.
          </p>
        );
      }}
    />
  );
}
