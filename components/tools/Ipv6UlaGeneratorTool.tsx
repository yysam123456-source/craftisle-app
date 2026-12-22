"use client";

/**
 * IPv6 ULA generator — RFC 4193 unique local addresses (fd00::/8).
 * A /48 is drawn from 40 random bits; each run also gets three /64 subnets.
 */

import { useState } from "react";
import { Copy, Check, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/tools-kit/copy";
import { formatIPv6, randomUlaPrefix, ulaSubnet } from "@/lib/tools-kit/net-addressing";

function buildSet(subnets: number): { prefix: string; lines: string[] } {
  const prefix = randomUlaPrefix();
  const lines: string[] = [];
  for (let i = 0; i < subnets; i += 1) {
    const result = ulaSubnet(prefix, i);
    if (result.ok) lines.push(`${result.value}\t(subnet ${i})`);
  }
  return { prefix, lines };
}

export default function Ipv6UlaGeneratorTool() {
  const [subnets, setSubnets] = useState(3);
  const [set, setSet] = useState(() => buildSet(3));
  const [copied, setCopied] = useState(false);

  const regenerate = (count: number) => {
    setSubnets(count);
    setSet(buildSet(count));
    setCopied(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5">
          <label htmlFor="ula-count" className="block text-sm font-medium">
            Subnets to derive
          </label>
          <select
            id="ula-count"
            value={subnets}
            onChange={(event) => regenerate(Number(event.target.value))}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            {[1, 3, 5, 8].map((count) => (
              <option key={count} value={count}>
                {count} × /64
              </option>
            ))}
          </select>
        </div>
        <Button type="button" onClick={() => regenerate(subnets)}>
          <RefreshCw className="mr-2 h-4 w-4" aria-hidden />
          New prefix
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={async () => {
            await copyText([set.prefix, ...set.lines].join("\n"));
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? <Check className="mr-2 h-4 w-4" aria-hidden /> : <Copy className="mr-2 h-4 w-4" aria-hidden />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>

      <div aria-live="polite" className="space-y-3">
        <div className="rounded-md border border-input bg-muted/40 p-4">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Global ID (/48)</p>
          <p className="mt-1 font-mono text-lg">{set.prefix}</p>
        </div>
        <ul className="space-y-1 font-mono text-sm">
          {set.lines.map((line) => (
            <li key={line} className="rounded border border-input px-3 py-2">
              {line}
            </li>
          ))}
        </ul>
      </div>

      <p className="text-sm text-muted-foreground">
        A unique local address starts with <span className="font-mono">fd</span> (the <span className="font-mono">fc00::/7</span>{" "}
        space) and carries a 40-bit global ID, giving a <span className="font-mono">/48</span> you can subnet into 65,536{" "}
        <span className="font-mono">/64</span>s. RFC 4193 asks for the ID to come from a good random source and to stay
        stable per site, so keep the prefix you generate rather than regenerating it on every deploy. Addresses are
        routed only inside your own network — they are not internet-routable and are not a substitute for a provider
        allocation. Generation happens in your browser with <span className="font-mono">crypto</span>-grade randomness
        where available; nothing is uploaded and no prefix is logged anywhere.
      </p>
    </div>
  );
}
