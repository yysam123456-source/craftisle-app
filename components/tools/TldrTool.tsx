"use client";

/**
 * tldr: the community cheat sheets, fetched straight from the tldr-pages
 * repository. No API key, no server of ours in the middle — if the network is
 * blocked the page says so instead of pretending it is loading.
 */

import { useState } from "react";
import { Button } from "@/components/ui/button";

const PLATFORMS = ["common", "linux", "osx", "windows"] as const;
type Platform = (typeof PLATFORMS)[number];

const EXAMPLES = ["tar", "ffmpeg", "git-rebase", "docker", "rsync", "curl", "ssh", "systemctl"];

function rawUrl(platform: Platform, command: string): string {
  const slug = command.trim().toLowerCase().replace(/\s+/g, "-");
  return `https://raw.githubusercontent.com/tldr-pages/tldr/main/pages/${platform}/${encodeURIComponent(slug)}.md`;
}

export default function TldrTool() {
  const [command, setCommand] = useState("tar");
  const [platform, setPlatform] = useState<Platform>("common");
  const [page, setPage] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load(target = command) {
    const slug = target.trim().toLowerCase().replace(/\s+/g, "-");
    if (!slug) return;
    setBusy(true);
    setStatus(null);
    setPage(null);
    const order: Platform[] = [platform, ...PLATFORMS.filter((entry) => entry !== platform)];
    try {
      for (const candidate of order) {
        const response = await fetch(rawUrl(candidate, slug), { cache: "no-store" });
        if (response.ok) {
          setPage(await response.text());
          setPlatform(candidate);
          setStatus(null);
          return;
        }
      }
      setStatus(`No tldr page for "${slug}". Try the tool name alone, e.g. docker not "docker run".`);
    } catch {
      setStatus("Could not reach the tldr-pages repository. Check the network and try again; nothing is cached here.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-1 flex-col gap-1">
          <span className="text-xs text-muted-foreground">Command</span>
          <input
            value={command}
            onChange={(event) => setCommand(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void load();
            }}
            placeholder="tar, git-rebase, ffmpeg"
            className="h-9 rounded-md border bg-background px-2 font-mono"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Platform</span>
          <select value={platform} onChange={(event) => setPlatform(event.target.value as Platform)} className="h-9 rounded-md border bg-background px-2">
            {PLATFORMS.map((entry) => (
              <option key={entry} value={entry}>
                {entry}
              </option>
            ))}
          </select>
        </label>
        <Button size="sm" onClick={() => load()} disabled={busy}>
          {busy ? "Fetching…" : "Show examples"}
        </Button>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        {EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            className="rounded-full border px-2 py-0.5 font-mono text-muted-foreground"
            onClick={() => {
              setCommand(example);
              void load(example);
            }}
          >
            {example}
          </button>
        ))}
      </div>

      {status ? <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">{status}</p> : null}

      {page ? (
        <>
          <p className="text-xs text-muted-foreground">
            Source: tldr-pages / pages / {platform}. Pages are community-written; check flags against your own version with{" "}
            <span className="font-mono">--help</span> before running something destructive.
          </p>
          <pre className="overflow-x-auto rounded-lg border bg-muted/30 p-4 text-sm leading-relaxed">{page}</pre>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(page);
              }}
            >
              Copy page
            </Button>
          </div>
        </>
      ) : null}

      <p className="text-xs text-muted-foreground">
        tldr is the "too long, didn't read" manual: the few invocations people actually use, instead of the full man page. This page
        requests the Markdown straight from GitHub, so it shows whatever the project has published today.
      </p>
    </div>
  );
}
