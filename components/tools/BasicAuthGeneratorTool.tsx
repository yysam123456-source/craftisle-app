"use client";

/**
 * Basic Auth Generator — build the `Basic <base64>` header locally.
 */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { basicAuthHeader } from "@/lib/tools-kit/encoding";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function BasicAuthGeneratorTool() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const run = (input: string): ToolOutcome<string> => {
    // The textarea is a scratchpad; the header is generated from the two fields.
    if (!username && !password) return ok("");
    return ok(`${basicAuthHeader(username, password)}\n\n# username: ${username}\n# password: ${password.length} character(s)`);
  };

  return (
    <DualTextShell
      inputLabel="Scratchpad (unused)"
      outputLabel="Authorization header"
      inputPlaceholder="The header is generated from the fields below."
      initialInput=""
      onRun={run}
      runLabel="Generate header"
      downloadName="basic-auth-header.txt"
      options={
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <label htmlFor="bag-user" className="block text-sm font-medium">
              Username
            </label>
            <input
              id="bag-user"
              type="text"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              className="h-10 w-48 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="bag-pass" className="block text-sm font-medium">
              Password
            </label>
            <input
              id="bag-pass"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="h-10 w-48 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            The value is computed in your browser and never leaves the tab — no account, no upload, no
            server-side log.
          </p>
        </div>
      }
      footer={
        <p className="text-sm text-muted-foreground">
          Basic auth must be sent over HTTPS: base64 is trivially reversible. Treat the generated header as
          a secret and don&apos;t paste it into shared documents.
        </p>
      }
    />
  );
}
