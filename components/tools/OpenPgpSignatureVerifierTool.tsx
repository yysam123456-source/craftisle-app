"use client";

/**
 * Detached OpenPGP signature verifier: message + signature + public key in,
 * a verdict with the signing key id out.
 */

import { useState } from "react";
import { ShieldCheck, ShieldX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { verifyDetached, type VerifyResult } from "@/lib/tools-kit/openpgp";

const formatDate = (seconds: number | null) =>
  seconds === null ? "—" : new Date(seconds * 1000).toISOString().replace("T", " ").slice(0, 16) + " UTC";

export default function OpenPgpSignatureVerifierTool() {
  const [message, setMessage] = useState("");
  const [signature, setSignature] = useState("");
  const [publicKey, setPublicKey] = useState("");
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const verify = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    const outcome = await verifyDetached(message, signature, publicKey);
    if (outcome.ok) setResult(outcome.value);
    else setError(outcome.issues[0].message);
    setBusy(false);
  };

  const ready = message.trim() !== "" && signature.trim() !== "" && publicKey.trim() !== "";

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <Label htmlFor="pgp-message">Signed text</Label>
        <Textarea
          id="pgp-message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="The exact text that was signed"
          className="min-h-24 font-mono text-sm"
        />
        <p className="text-xs text-muted-foreground">
          Byte for byte: a trailing newline, a converted line ending or a changed space all break the signature.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="pgp-signature">Signature</Label>
          <Textarea
            id="pgp-signature"
            value={signature}
            onChange={(event) => setSignature(event.target.value)}
            placeholder="-----BEGIN PGP SIGNATURE-----"
            className="min-h-40 font-mono text-xs"
          />
          <p className="text-xs text-muted-foreground">A detached signature (.sig or .asc).</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pgp-key">Public key</Label>
          <Textarea
            id="pgp-key"
            value={publicKey}
            onChange={(event) => setPublicKey(event.target.value)}
            placeholder="-----BEGIN PGP PUBLIC KEY BLOCK-----"
            className="min-h-40 font-mono text-xs"
          />
          <p className="text-xs text-muted-foreground">The signer’s public key, ASCII armoured.</p>
        </div>
      </div>

      <Button onClick={verify} disabled={!ready || busy}>
        <ShieldCheck className="mr-2 h-4 w-4" />
        {busy ? "Verifying…" : "Verify signature"}
      </Button>

      {error ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>
      ) : null}

      {result ? (
        <div
          className={`rounded-lg border p-4 ${result.valid ? "border-emerald-500/40 bg-emerald-500/5" : "border-destructive/40 bg-destructive/5"}`}
        >
          <div className="flex items-center gap-2">
            {result.valid ? (
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
            ) : (
              <ShieldX className="h-5 w-5 text-destructive" />
            )}
            <p className="font-medium">{result.valid ? "Signature is valid" : "Signature does not match"}</p>
            <Badge variant={result.valid ? "secondary" : "destructive"}>{result.algorithm}</Badge>
            <Badge variant="outline">{result.hash}</Badge>
          </div>
          {result.reason ? <p className="mt-2 text-sm text-destructive">{result.reason}</p> : null}
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Signer</dt>
              <dd>{result.signer ?? "No user id in the key block"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Key id</dt>
              <dd className="font-mono">{result.keyId}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Signature created</dt>
              <dd>{formatDate(result.created)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Digest</dt>
              <dd>{result.hash}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-muted-foreground">
            A valid signature proves the message came with this key. Whether the key belongs to the person you think
            it does is a separate question: check the fingerprint against a channel you already trust.
          </p>
        </div>
      ) : null}
    </div>
  );
}
