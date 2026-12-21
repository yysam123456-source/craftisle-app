"use client";

/**
 * Argon2 Hash Password Verifier — re-derives and compares a PHC string locally.
 */

import { useState } from "react";
import { AsyncToolRunner } from "@/components/tools/crypto/AsyncToolRunner";
import { argon2Verify, describeArgon2Params, parseArgon2Phc } from "@/lib/tools-kit/password-kit";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function Argon2HashPasswordVerifierTool() {
  const [password, setPassword] = useState("");

  const onRun = async (phc: string): Promise<ToolOutcome<string>> => {
    if (!phc.trim()) return fail("Paste a PHC Argon2 string first.");
    if (!password) return fail("Enter the password you want to check.");
    const parsed = parseArgon2Phc(phc);
    if (!parsed.ok) return parsed;
    const review = describeArgon2Params(parsed.value);
    if (!review.ok) return review;
    const verified = await argon2Verify(password, phc);
    if (!verified.ok) return verified;

    return ok(
      [
        verified.value.matches ? "✅ MATCH — the password derives the stored hash." : "❌ NO MATCH — the password does not derive this hash.",
        "",
        `Stored hash: ${verified.value.expected}`,
        `Computed:    ${verified.value.actual}`,
        "",
        ...review.value.lines,
        ...(review.value.warnings.length ? ["", "# Parameter warnings:", ...review.value.warnings.map((warning) => `# ${warning}`)] : []),
        "",
        "# This is a real re-derivation with @noble/hashes in your browser, not a format-only check.",
      ].join("\n")
    );
  };

  return (
    <AsyncToolRunner
      inputLabel="Stored PHC hash"
      inputPlaceholder="$argon2id$v=19$m=65536,t=3,p=4$…"
      onRun={onRun}
      runLabel="Verify password"
      downloadName="argon2-verify.txt"
      controls={
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label htmlFor="a2v-pass" className="block text-sm font-medium">
              Password to check
            </label>
            <input
              id="a2v-pass"
              type="password"
              value={password}
              autoComplete="off"
              onChange={(event) => setPassword(event.target.value)}
              className="h-10 w-full max-w-md rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            The hash is re-derived with the parameters embedded in the PHC string and compared to the stored
            value. The engine is loaded on first use and cached afterwards.
          </p>
        </div>
      }
      footnote={
        <p>
          A match means the password produces this hash. It does not tell you where the hash came from or
          whether the account is yours. Nothing is uploaded, logged or stored by this tool.
        </p>
      }
    />
  );
}
