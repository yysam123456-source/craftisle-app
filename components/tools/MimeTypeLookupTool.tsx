"use client";

/** MIME type lookup — extension → type and type → extensions. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { extensionsFor, findMimes } from "@/lib/tools-kit/net-tables";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function MimeTypeLookupTool() {
  const run = (input: string): ToolOutcome<string> => {
    const queries = input.split(/[\s,]+/).map((token) => token.trim()).filter(Boolean);
    if (queries.length === 0) return fail("Type a file extension or a MIME type.");

    const out: string[] = [];
    for (const query of queries) {
      if (query.includes("/")) {
        const extensions = extensionsFor(query);
        out.push(`${query}\textensions: ${extensions.length ? extensions.join(", ") : "(none registered in this table)"}`);
        continue;
      }
      const hits = findMimes(query);
      if (hits.length === 0) {
        out.push(`.${query.replace(/^\./, "")}\tnot in the table`);
        continue;
      }
      for (const hit of hits) {
        out.push(`.${query.replace(/^\./, "")}\t${hit.type}${hit.note ? `\t${hit.note}` : ""}`);
      }
    }
    return ok(out.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="Extensions or MIME types"
      outputLabel="Mapping"
      inputPlaceholder={"webp\napplication/json\n.csv, mkv"}
      onRun={run}
      runLabel="Look up"
      downloadName="mime-types.txt"
      rows={4}
      footer={() => (
        <p>
          Browsers decide how to treat a response from the <span className="font-mono">Content-Type</span> header, not from
          the file name, so a server that sends <span className="font-mono">application/octet-stream</span> for an image
          forces a download instead of rendering it. The table lists the types a web server is expected to send, plus the
          two form encodings and the binary fallback browsers use when they cannot tell. Several extensions map to one
          type and a few types cover several extensions, which is why both directions are answered. Values are matched
          locally from a committed table; no file is read and no request is made.
        </p>
      )}
    />
  );
}
