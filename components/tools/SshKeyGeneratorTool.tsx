"use client";

/** SSH key pair generator: Web Crypto makes the pair, ssh-keygen reads it. */

import { useState } from "react";
import { Copy, Download, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { SSH_KEY_NOTES, generateSshKey, type SshKeyBundle, type SshKeyType } from "@/lib/tools-kit/ssh-keygen";

export default function SshKeyGeneratorTool() {
  const [keyType, setKeyType] = useState<SshKeyType>("ed25519");
  const [comment, setComment] = useState("");
  const [bundle, setBundle] = useState<SshKeyBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<"public" | "private" | null>(null);

  const generate = async () => {
    setBusy(true);
    setError(null);
    const result = await generateSshKey({ keyType, comment });
    if (result.ok) {
      setBundle(result.value);
    } else {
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
          <Label htmlFor="ssh-type">Key type</Label>
          <select
            id="ssh-type"
            value={keyType}
            onChange={(event) => setKeyType(event.target.value as SshKeyType)}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="ed25519">Ed25519 (recommended)</option>
            <option value="ecdsa-p256">ECDSA P-256</option>
            <option value="rsa-2048">RSA 2048 (legacy hosts)</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ssh-comment">Comment</Label>
          <Input
            id="ssh-comment"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="laptop-2026"
          />
          <p className="text-xs text-muted-foreground">Ends up at the end of the public line, conventionally user@host.</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={generate} disabled={busy}>
          <Play className="mr-2 h-4 w-4" />
          {busy ? "Generating…" : "Generate key pair"}
        </Button>
        <span className="text-xs text-muted-foreground">The pair is created in this page; the private half is never sent anywhere.</span>
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {bundle ? (
        <div className="space-y-4">
          <p className="text-sm">
            <span className="font-medium">Fingerprint</span>{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{bundle.fingerprint}</code>{" "}
            <span className="text-muted-foreground">— the same value ssh-keygen -l prints.</span>
          </p>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="ssh-pub">Public key (authorized_keys)</Label>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => copy("public", bundle.publicKey)}>
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                  {copied === "public" ? "Copied" : "Copy"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => downloadText(`${bundle.publicKey}\n`, "id_key.pub")}>
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  Download
                </Button>
              </div>
            </div>
            <Textarea id="ssh-pub" readOnly value={bundle.publicKey} rows={3} className="font-mono text-xs" />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="ssh-priv">Private key (openssh-key-v1, unencrypted)</Label>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => copy("private", bundle.privateKey)}>
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                  {copied === "private" ? "Copied" : "Copy"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => downloadText(bundle.privateKey, "id_key")}>
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  Download
                </Button>
              </div>
            </div>
            <Textarea id="ssh-priv" readOnly value={bundle.privateKey} rows={8} className="font-mono text-xs" />
          </div>
        </div>
      ) : null}

      <ul className="space-y-1 text-xs text-muted-foreground">
        {SSH_KEY_NOTES.map((note) => (
          <li key={note}>· {note}</li>
        ))}
      </ul>
    </div>
  );
}
