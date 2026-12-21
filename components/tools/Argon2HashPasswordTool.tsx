"use client";

/**
 * Argon2 Hash Password — real Argon2 via the lazily imported @noble/hashes.
 */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { AsyncToolRunner } from "@/components/tools/crypto/AsyncToolRunner";
import { argon2Hash, describeArgon2Params, randomBytes } from "@/lib/tools-kit/password-kit";
import { bytesToHex, type Argon2Variant } from "@/lib/tools-kit/password-kit";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function Argon2HashPasswordTool() {
  const [variant, setVariant] = useState<Argon2Variant>("argon2id");
  const [m, setM] = useState(65536);
  const [t, setT] = useState(3);
  const [p, setP] = useState(4);
  const [saltText, setSaltText] = useState("craftisle-salt");
  const [dkLen, setDkLen] = useState(32);

  const onRun = async (password: string): Promise<ToolOutcome<string>> => {
    if (!password) return fail("Enter a password first.");
    if (saltText.length < 8) return fail("Use a salt of at least 8 characters.");
    const params = {
      variant,
      version: 19,
      m,
      t,
      p,
      salt: new TextEncoder().encode(saltText),
      dkLen,
    };
    const review = describeArgon2Params(params);
    const derived = await argon2Hash(password, params);
    if (!derived.ok) return derived;
    if (!review.ok) return review;

    return ok(
      [
        `PHC: ${derived.value.phc}`,
        `Hex: ${derived.value.hex}`,
        `Output: ${derived.value.bytes} bytes`,
        "",
        ...review.value.lines,
        "",
        "# This hash was computed in your browser with @noble/hashes, which is loaded on first use.",
        ...(review.value.warnings.length
          ? ["", "# Parameter warnings:", ...review.value.warnings.map((warning) => `# ${warning}`)]
          : []),
      ].join("\n")
    );
  };

  const numberField = (id: string, label: string, value: number, setter: (n: number) => void, min: number, max: number) => (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(event) => setter(Number(event.target.value))}
        className="h-10 w-32 rounded-md border border-input bg-background px-3 text-sm"
      />
    </div>
  );

  return (
    <AsyncToolRunner
      inputLabel="Password"
      inputType="password"
      inputPlaceholder="The password to hash"
      onRun={onRun}
      runLabel="Hash with Argon2"
      downloadName="argon2-hash.txt"
      warnSecret
      controls={
        <>
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-1.5">
              <label htmlFor="a2-variant" className="block text-sm font-medium">
                Variant
              </label>
              <select
                id="a2-variant"
                value={variant}
                onChange={(event) => setVariant(event.target.value as Argon2Variant)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="argon2id">argon2id (recommended)</option>
                <option value="argon2i">argon2i</option>
                <option value="argon2d">argon2d</option>
              </select>
            </div>
            {numberField("a2-m", "Memory (KiB)", m, setM, 8, 1048576)}
            {numberField("a2-t", "Iterations", t, setT, 1, 100)}
            {numberField("a2-p", "Parallelism", p, setP, 1, 16)}
            {numberField("a2-len", "Output bytes", dkLen, setDkLen, 4, 1024)}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[16rem] flex-1 space-y-1.5">
              <label htmlFor="a2-salt" className="block text-sm font-medium">
                Salt (at least 8 characters)
              </label>
              <input
                id="a2-salt"
                type="text"
                value={saltText}
                onChange={(event) => setSaltText(event.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const salt = randomBytes(16);
                if (salt.ok) setSaltText(bytesToHex(salt.value));
              }}
            >
              Random salt
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            The first run downloads @noble/hashes (about 0.9 MB) once and caches it. The hash is computed
            locally; the password and salt are never uploaded.
          </p>
        </>
      }
      footnote={
        <p>
          A PHC string bundles algorithm, version, parameters, salt and hash in one line. Store that string,
          not the bare hex. Argon2id is the usual choice for password hashing. Weak parameters are flagged
          above. Nothing is stored by this page — copy the result.
        </p>
      }
    />
  );
}
