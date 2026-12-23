"use client";

/** BIP-39 mnemonic generator: entropy → words, words → checksum, seed on demand. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/tools-kit/copy";
import { entropyBytesForWords, entropyToMnemonic, mnemonicToEntropy, mnemonicToSeed, numberedWords, randomEntropy, toHex } from "@/lib/tools-kit/bip39";

const LENGTHS = [12, 15, 18, 21, 24];

export default function Bip39MnemonicGeneratorTool() {
  const [length, setLength] = useState(12);
  const [phrase, setPhrase] = useState("");
  const [check, setCheck] = useState<{ valid: boolean; entropyHex: string } | null>(null);
  const [seed, setSeed] = useState<string | null>(null);
  const [passphrase, setPassphrase] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function generate() {
    setBusy(true);
    setError(null);
    setSeed(null);
    setCheck(null);
    try {
      const entropy = randomEntropy(entropyBytesForWords(length));
      const words = await entropyToMnemonic(entropy);
      setPhrase(words);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setError(null);
    setSeed(null);
    try {
      const parts = await mnemonicToEntropy(phrase);
      setCheck({ valid: parts.valid, entropyHex: parts.entropyHex });
    } catch (cause) {
      setCheck(null);
      setError((cause as Error).message);
    }
  }

  async function deriveSeed() {
    setError(null);
    try {
      const bytes = await mnemonicToSeed(phrase, passphrase);
      setSeed(toHex(bytes));
    } catch (cause) {
      setError((cause as Error).message);
    }
  }

  async function reveal() {
    setNote(null);
    const ok = await copyText(phrase);
    setNote(ok ? "Copied. Paste it into a password manager, not a chat window." : "Copy failed; select the words and copy manually.");
  }

  const words = numberedWords(phrase);

  return (
    <div className="space-y-5">
      <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm dark:bg-amber-950/20">
        These words are a wallet. They are generated in this tab with the browser's own random source and never sent anywhere — no
        request leaves the page. Write them on paper or into a password manager before you use the wallet, and never paste them into a
        chat, a screenshot or a note app.
      </div>

      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Words</span>
          <select
            value={length}
            onChange={(event) => setLength(Number(event.target.value))}
            className="h-9 rounded-md border bg-background px-2"
          >
            {LENGTHS.map((count) => (
              <option key={count} value={count}>
                {count} words ({entropyBytesForWords(count) * 8} bits)
              </option>
            ))}
          </select>
        </label>
        <Button size="sm" onClick={generate} disabled={busy}>
          {busy ? "Generating…" : "Generate mnemonic"}
        </Button>
        <Button size="sm" variant="outline" onClick={verify} disabled={!phrase.trim()}>
          Check phrase
        </Button>
        <Button size="sm" variant="outline" onClick={reveal} disabled={!phrase.trim()}>
          Copy phrase
        </Button>
        {note ? <span className="text-xs text-muted-foreground">{note}</span> : null}
      </div>

      <label className="flex flex-col gap-1 text-sm">
        <span className="text-xs text-muted-foreground">Phrase (generate, or paste one to verify)</span>
        <textarea
          value={phrase}
          onChange={(event) => {
            setPhrase(event.target.value);
            setCheck(null);
            setSeed(null);
          }}
          rows={3}
          spellCheck={false}
          className="w-full rounded-md border bg-background p-2 font-mono text-sm"
          placeholder="abandon abandon abandon …"
        />
      </label>

      {error ? <p className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">{error}</p> : null}

      {check ? (
        <p className={`rounded-md border p-3 text-sm ${check.valid ? "border-emerald-300 bg-emerald-50 dark:bg-emerald-950/20" : "border-destructive/40 text-destructive"}`}>
          {check.valid ? "Checksum valid." : "Checksum invalid — one word is wrong or out of order."} Entropy: <span className="font-mono">{check.entropyHex}</span>
        </p>
      ) : null}

      {words.length > 0 ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {words.map((entry) => (
            <div key={entry.position} className="flex items-baseline gap-2 rounded-md border px-2 py-1.5">
              <span className="w-5 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{entry.position}</span>
              <span className="font-mono text-sm">{entry.word}</span>
            </div>
          ))}
        </div>
      ) : null}

      <div className="rounded-md border p-3">
        <p className="text-sm font-medium">Seed phrase (BIP-39)</p>
        <div className="mt-2 flex flex-wrap items-end gap-3 text-sm">
          <label className="flex flex-1 flex-col gap-1">
            <span className="text-xs text-muted-foreground">Optional passphrase (the 25th word)</span>
            <input
              value={passphrase}
              onChange={(event) => {
                setPassphrase(event.target.value);
                setSeed(null);
              }}
              className="h-9 rounded-md border bg-background px-2"
              placeholder="leave blank if you did not set one"
            />
          </label>
          <Button size="sm" variant="outline" onClick={deriveSeed} disabled={!phrase.trim()}>
            Derive seed
          </Button>
        </div>
        {seed ? (
          <p className="mt-2 break-all rounded-md bg-muted p-2 font-mono text-xs">{seed}</p>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">
            64 bytes from PBKDF2-HMAC-SHA512, 2048 rounds, salt <span className="font-mono">"mnemonic" + passphrase</span>. Deriving is
            local and takes a moment; the result is what every wallet derives keys from.
          </p>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        The wordlist is the official BIP-39 English list of 2,048 words, embedded in this page. A valid phrase has 12, 15, 18, 21 or 24
        words and a four-to-eight bit checksum; the checker recomputes that checksum from SHA-256 of the entropy.
      </p>
    </div>
  );
}
