"use client";

/** JWK ↔ PEM for bare RSA/EC keys, using WebCrypto in this tab. */

import { useState } from "react";
import { AsyncToolRunner } from "@/components/tools/crypto/AsyncToolRunner";
import { jwkToPem, pemToJwk } from "@/lib/tools-kit/jwk-pem";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

type Direction = "jwk-to-pem" | "pem-to-jwk";

export default function JwkPemConverterTool() {
  const [direction, setDirection] = useState<Direction>("jwk-to-pem");
  const [kind, setKind] = useState<"public" | "private">("public");

  const run = async (input: string): Promise<ToolOutcome<string>> => {
    if (!input.trim()) return fail("Paste a JWK or a PEM block first.");
    if (direction === "jwk-to-pem") {
      let jwk: JsonWebKey;
      try {
        jwk = JSON.parse(input) as JsonWebKey;
      } catch {
        return fail("That is not valid JSON — paste a complete JWK object.");
      }
      const outcome = await jwkToPem(jwk, kind);
      if (!outcome.ok) return outcome;
      return ok(outcome.value);
    }
    const outcome = await pemToJwk(input);
    if (!outcome.ok) return outcome;
    return ok(JSON.stringify(outcome.value.jwk, null, 2));
  };

  return (
    <AsyncToolRunner
      inputLabel={direction === "jwk-to-pem" ? "JWK (JSON)" : "PEM (PUBLIC or PRIVATE KEY)"}
      inputPlaceholder={direction === "jwk-to-pem" ? '{"kty":"EC","crv":"P-256","x":"…","y":"…"}' : "-----BEGIN PUBLIC KEY-----"}
      outputLabel={direction === "jwk-to-pem" ? "PEM" : "JWK"}
      onRun={run}
      runLabel="Convert"
      downloadName={direction === "jwk-to-pem" ? "key.pem" : "key.jwk.json"}
      controls={
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <label htmlFor="jp-direction" className="block text-sm font-medium">Direction</label>
            <select id="jp-direction" value={direction} onChange={(event) => setDirection(event.target.value as Direction)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm">
              <option value="jwk-to-pem">JWK → PEM</option>
              <option value="pem-to-jwk">PEM → JWK</option>
            </select>
          </div>
          {direction === "jwk-to-pem" ? (
            <div className="space-y-1.5">
              <label htmlFor="jp-kind" className="block text-sm font-medium">Key part</label>
              <select id="jp-kind" value={kind} onChange={(event) => setKind(event.target.value as "public" | "private")}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm">
                <option value="public">Public (SPKI)</option>
                <option value="private">Private (PKCS8)</option>
              </select>
            </div>
          ) : null}
          <p className="text-xs text-muted-foreground">
            RSA and EC only. OKP depends on browser support, and X.509 certificates or encrypted
            private keys are not accepted. Keys stay in this tab.
          </p>
        </div>
      }
      footnote={<p>WebCrypto needs HTTPS or localhost. No key is uploaded, logged or saved by this page.</p>}
    />
  );
}
