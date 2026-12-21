"use client";

/**
 * Basic Auth Decoder — inspect an Authorization header without sending it.
 */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { copyText } from "@/lib/tools-kit/copy";
import { parseBasicAuth } from "@/lib/tools-kit/encoding";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function BasicAuthDecoderTool() {
  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const parsed = parseBasicAuth(input);
    if (!parsed.ok) return fail(parsed.issues[0].message);
    const p = parsed.value;
    return ok(
      [
        `Username: ${p.username}`,
        `Password: ${p.password}`,
        `Raw base64: ${p.base64}`,
        "",
        "# This is a DECODE, not a verification. Anyone can read a Basic header — if you found credentials in a log, rotate them.",
        ...(p.note ? ["", `# ${p.note}`] : []),
      ].join("\n")
    );
  };

  return (
    <DualTextShell
      inputLabel="Authorization header or base64"
      outputLabel="Decoded credentials"
      inputPlaceholder="Basic dXNlcjpwYXNz"
      initialInput=""
      onRun={run}
      runLabel="Decode"
      downloadName="basic-auth-decoded.txt"
      options={
        <p className="text-xs text-muted-foreground">
          Accepts <span className="font-mono">Basic &lt;base64&gt;</span> or the bare base64 value. Credentials
          are decoded in your browser only — nothing is stored, logged or sent to a server.
        </p>
      }
      footer={
        <p className="text-sm text-muted-foreground">
          Basic auth is <strong>encoding, not encryption</strong>. A base64 header can be read by anyone who
          can see the request. If these are real credentials, rotate them and switch to a token-based
          scheme over HTTPS.
        </p>
      }
    />
  );
}
