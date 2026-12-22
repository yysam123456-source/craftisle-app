"use client";

/** Cache-Control analyzer — what the browser and a CDN will each do with it. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { analyseCacheHeaders } from "@/lib/tools-kit/net-records";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

/** Strip an optional "Header: name" prefix so a whole header block can be pasted. */
function pickHeaders(input: string) {
  const result = { cacheControl: "", expires: "", etag: "", lastModified: "", age: "" };
  const lines = input.split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(/^\s*([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!match) {
      if (line.trim() && !result.cacheControl) result.cacheControl = line.trim();
      continue;
    }
    const key = match[1].toLowerCase();
    const value = match[2].trim();
    if (key === "cache-control") result.cacheControl = value;
    else if (key === "expires") result.expires = value;
    else if (key === "etag") result.etag = value;
    else if (key === "last-modified") result.lastModified = value;
    else if (key === "age") result.age = value;
  }
  return result;
}

export default function HttpCacheHeaderAnalyzerTool() {
  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return fail("Paste a Cache-Control header value, or a block of headers.");
    const report = analyseCacheHeaders(pickHeaders(input));
    if (!report.ok) return report;

    const out: string[] = [];
    out.push(`# directives (${report.value.directives.length})`);
    for (const directive of report.value.directives) {
      out.push(`${directive.name}${directive.value !== undefined ? `=${directive.value}` : ""}\t${directive.effect}`);
    }
    out.push("");
    out.push(`browser   ${report.value.browser}`);
    out.push(`shared    ${report.value.shared}`);
    if (report.value.freshness !== null) out.push(`freshness ${report.value.freshness} seconds`);
    if (report.value.warnings.length) {
      out.push("");
      out.push("# warnings");
      for (const warning of report.value.warnings) out.push(`- ${warning}`);
    }
    return ok(out.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="Headers"
      outputLabel="Interpretation"
      inputPlaceholder={"Cache-Control: public, max-age=31536000, immutable, s-maxage=86400\nExpires: Thu, 01 Jan 2026 00:00:00 GMT\nETag: \"abc123\""}
      onRun={run}
      runLabel="Analyse"
      downloadName="cache-headers.txt"
      rows={6}
      footer={() => (
        <p>
          The two caches that matter behave differently: <span className="font-mono">max-age</span> governs the browser,{" "}
          <span className="font-mono">s-maxage</span> governs a CDN and wins where both appear. <span className="font-mono">no-store</span>{" "}
          forbids storing anything at all, while <span className="font-mono">no-cache</span> still stores the response and
          merely forces a revalidation first — a distinction that decides whether a private page can be reached with the
          back button. <span className="font-mono">Expires</span> is the HTTP/1.0 fallback and is ignored when max-age is
          present. Pasting a whole header block is fine; unnamed lines are read as the Cache-Control value.
        </p>
      )}
    />
  );
}
