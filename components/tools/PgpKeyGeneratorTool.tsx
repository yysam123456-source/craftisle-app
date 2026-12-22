"use client";

/** OpenPGP key generator: one user id, Ed25519 or RSA 2048, both halves out as armour. */

import { useState } from "react";
import { Copy, Download, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { PGP_KEY_NOTES, generatePgpKey, type PgpKeyAlgorithm, type PgpKeyBundle } from "@/lib/tools-kit/pgp-keygen";

const groupFingerprint = (fingerprint: string) => fingerprint.match(/.{1,4}/g)?.join(" ") ?? fingerprint;

export default function PgpKeyGeneratorTool() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [comment, setComment] = useState("");
  const [algorithm, setAlgorithm] = useState<PgpKeyAlgorithm>("ed25519");
  const [bundle, setBundle] = useState<PgpKeyBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<"public" | "private" | null>(null);

  const generate = async () => {
    setBusy(true);
    setError(null);
    const result = await generatePgpKey({ name, email, comment, algorithm });
    if (result.ok) setBundle(result.value);
    else {
      setBundle(null);
      setError(result.issues[0].message);
    }
    setBusy(false);
  };

  const copy = async (which: "public" | "private", value: string) => {
    if (await copyText(value)) {
      setCopied(which);
      window.setTimeout(() => setCopied(null), 1500);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="pgp-name">Name</Label>
          <Input id="pgp-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pgp-email">Email</Label>
          <Input
            id="pgp-email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            type="email"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pgp-comment">Comment (optional)</Label>
          <Input
            id="pgp-comment"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="work, 2026, laptop"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pgp-algorithm">Algorithm</Label>
          <select
            id="pgp-algorithm"
            value={algorithm}
            onChange={(event) => setAlgorithm(event.target.value as PgpKeyAlgorithm)}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="ed25519">EdDSA (Ed25519)</option>
            <option value="rsa-2048">RSA 2048</option>
          </select>
        </div>
      </div>

      <Button onClick={generate} disabled={busy || name.trim() === "" || email.trim() === ""}>
        <KeyRound className="mr-2 h-4 w-4" />
        {busy ? "Generating…" : "Generate key pair"}
      </Button>

      {error ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>
      ) : null}

      {bundle ? (
        <div className="space-y-4">
          <dl className="grid gap-2 rounded-lg border bg-muted/30 p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">User id</dt>
              <dd className="break-all">{bundle.userId}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Algorithm</dt>
              <dd>{bundle.algorithm}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-muted-foreground">Fingerprint</dt>
              <dd className="break-all font-mono text-xs">{groupFingerprint(bundle.fingerprint)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Key id</dt>
              <dd className="font-mono">{bundle.keyId}</dd>
            </div>
          </dl>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="pgp-public">Public key</Label>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => copy("public", bundle.publicKey)}>
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                  {copied === "public" ? "Copied" : "Copy"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => downloadText(`${bundle.keyId}.pub.asc`, bundle.publicKey)}
                >
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  ASC
                </Button>
              </div>
            </div>
            <Textarea readOnly value={bundle.publicKey} className="min-h-36 font-mono text-xs" />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="pgp-private">Private key</Label>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => copy("private", bundle.privateKey)}>
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                  {copied === "private" ? "Copied" : "Copy"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => downloadText(`${bundle.keyId}.sec.asc`, bundle.privateKey)}
                >
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  ASC
                </Button>
              </div>
            </div>
            <Textarea readOnly value={bundle.privateKey} className="min-h-36 font-mono text-xs" />
          </div>

          <ul className="space-y-1 text-xs text-muted-foreground">
            {PGP_KEY_NOTES.map((note) => (
              <li key={note}>• {note}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
