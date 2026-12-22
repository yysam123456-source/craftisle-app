"use client";

/** CSR generator: the key pair is created in the page, so it never travels. */

import { useState } from "react";
import { Copy, Download, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { CSR_NOTES, buildCsr, type KeyType } from "@/lib/tools-kit/csr";

type Bundle = { csrPem: string; privateKeyPem: string };

export default function CsrGeneratorTool() {
  const [commonName, setCommonName] = useState("");
  const [organization, setOrganization] = useState("");
  const [organizationalUnit, setOrganizationalUnit] = useState("");
  const [country, setCountry] = useState("");
  const [state, setState] = useState("");
  const [locality, setLocality] = useState("");
  const [email, setEmail] = useState("");
  const [sans, setSans] = useState("");
  const [keyType, setKeyType] = useState<KeyType>("ec-p256");
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<"csr" | "key" | null>(null);

  const generate = async () => {
    setBusy(true);
    setError(null);
    const result = await buildCsr({
      subject: {
        commonName,
        organization,
        organizationalUnit,
        country,
        state,
        locality,
        email,
      },
      sans: sans.split(/[\s,]+/).filter(Boolean),
      keyType,
    });
    if (result.ok) {
      setBundle({ csrPem: result.value.csrPem, privateKeyPem: result.value.privateKeyPem });
    } else {
      setBundle(null);
      setError(result.issues[0].message);
    }
    setBusy(false);
  };

  const copy = async (which: "csr" | "key", value: string) => {
    if (await copyText(value)) {
      setCopied(which);
      window.setTimeout(() => setCopied(null), 1500);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="csr-cn">Common name (required)</Label>
          <Input id="csr-cn" value={commonName} onChange={(event) => setCommonName(event.target.value)} placeholder="example.com" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="csr-o">Organization</Label>
          <Input id="csr-o" value={organization} onChange={(event) => setOrganization(event.target.value)} placeholder="Example Ltd" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="csr-ou">Organizational unit</Label>
          <Input id="csr-ou" value={organizationalUnit} onChange={(event) => setOrganizationalUnit(event.target.value)} placeholder="Operations" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="csr-c">Country (two letters)</Label>
          <Input id="csr-c" value={country} onChange={(event) => setCountry(event.target.value)} placeholder="CN" maxLength={2} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="csr-st">State or province</Label>
          <Input id="csr-st" value={state} onChange={(event) => setState(event.target.value)} placeholder="Fujian" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="csr-l">Locality</Label>
          <Input id="csr-l" value={locality} onChange={(event) => setLocality(event.target.value)} placeholder="Fuzhou" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="csr-email">Contact email</Label>
          <Input id="csr-email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="ops@example.com" />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="csr-san">Subject alternative names</Label>
          <Input
            id="csr-san"
            value={sans}
            onChange={(event) => setSans(event.target.value)}
            placeholder="example.com www.example.com 192.0.2.10"
          />
          <p className="text-xs text-muted-foreground">Space or comma separated. DNS names and IP addresses only.</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="csr-key">Key</Label>
          <select
            id="csr-key"
            value={keyType}
            onChange={(event) => setKeyType(event.target.value as KeyType)}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="ec-p256">ECDSA P-256 (small, fast)</option>
            <option value="rsa-2048">RSA 2048 (widest support)</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={generate} disabled={busy || commonName.trim() === ""}>
          <Play className="mr-2 h-4 w-4" />
          {busy ? "Generating…" : "Generate CSR"}
        </Button>
        <span className="text-xs text-muted-foreground">The key pair is created by your browser; nothing is sent anywhere.</span>
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {bundle ? (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="csr-out">Certificate request (PEM)</Label>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => copy("csr", bundle.csrPem)}>
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                  {copied === "csr" ? "Copied" : "Copy"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => downloadText(bundle.csrPem, "request.csr")}>
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  Download
                </Button>
              </div>
            </div>
            <Textarea id="csr-out" readOnly value={bundle.csrPem} rows={10} className="font-mono text-xs" />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="csr-key-out">Private key (PKCS#8)</Label>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => copy("key", bundle.privateKeyPem)}>
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                  {copied === "key" ? "Copied" : "Copy"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => downloadText(bundle.privateKeyPem, "private-key.pem")}>
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  Download
                </Button>
              </div>
            </div>
            <Textarea id="csr-key-out" readOnly value={bundle.privateKeyPem} rows={8} className="font-mono text-xs" />
          </div>
        </div>
      ) : null}

      <ul className="space-y-1 text-xs text-muted-foreground">
        {CSR_NOTES.map((note) => (
          <li key={note}>· {note}</li>
        ))}
      </ul>
    </div>
  );
}
