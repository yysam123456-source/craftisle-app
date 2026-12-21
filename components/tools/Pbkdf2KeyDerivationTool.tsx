"use client";

/** PBKDF2 key derivation with WebCrypto — real bits, never uploaded. */

import { Button } from "@/components/ui/button";
import { AsyncFieldRunner, type AsyncField } from "@/components/tools/crypto/AsyncFieldRunner";
import {
  bytesToHex,
  derivePbkdf2,
  randomBytes,
  type Pbkdf2Hash,
} from "@/lib/tools-kit/password-kit";
import { fail, ok, type ResultRow } from "@/lib/tools-kit/types";

const FIELDS: AsyncField[] = [
  {
    key: "password",
    label: "Password",
    kind: "password",
    placeholder: "The password to derive from",
    hint: "Shown as dots. It is never sent anywhere.",
  },
  {
    key: "salt",
    label: "Salt (UTF-8 text)",
    kind: "text",
    placeholder: "At least 8 characters is recommended",
  },
  {
    key: "iterations",
    label: "Iterations",
    kind: "number",
    min: 1,
    max: 600000,
    step: 1,
    hint: "Capped at 600,000 so the tab cannot hang.",
  },
  {
    key: "hash",
    label: "Hash algorithm",
    kind: "select",
    options: [
      { value: "SHA-256", label: "SHA-256" },
      { value: "SHA-512", label: "SHA-512" },
      { value: "SHA-384", label: "SHA-384" },
      { value: "SHA-1", label: "SHA-1 (legacy)" },
    ],
  },
  { key: "dkLen", label: "Output length (bytes)", kind: "number", min: 1, max: 1024, step: 1 },
];

export default function Pbkdf2KeyDerivationTool() {
  const compute = async (values: Record<string, string>) => {
    const password = values.password ?? "";
    const salt = new TextEncoder().encode(values.salt ?? "");
    const iterations = Number(values.iterations);
    const dkLen = Number(values.dkLen);
    if (!values.salt) return fail("Enter a salt. A unique random salt of at least 8 bytes is best.");
    if (iterations < 10000) {
      return fail("Use at least 10,000 iterations for a password-derived key (100,000+ is common).");
    }
    const outcome = await derivePbkdf2(password, salt, iterations, (values.hash || "SHA-256") as Pbkdf2Hash, dkLen);
    if (!outcome.ok) return outcome;
    const rows: ResultRow[] = [
      { label: "Derived key (hex)", value: outcome.value.hex },
      { label: "Derived key (base64)", value: outcome.value.base64 },
      { label: "PHC-like string", value: outcome.value.phcLike },
      { label: "Output", value: `${outcome.value.bytes} bytes`, hint: `${iterations} iterations` },
      { label: "Algorithm", value: `PBKDF2-${values.hash || "SHA-256"}` },
    ];
    return ok(rows);
  };

  return (
    <AsyncFieldRunner
      fields={FIELDS}
      initialValues={{ iterations: "210000", hash: "SHA-256", dkLen: "32" }}
      compute={compute}
      resultLabel="Derived key"
      runLabel="Derive with PBKDF2"
      actions={(set) => (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            // 16 random bytes shown as hex; the hex text itself is used as the salt.
            const salt = randomBytes(16);
            if (salt.ok) set("salt", bytesToHex(salt.value));
          }}
        >
          Random salt
        </Button>
      )}
      footnote={
        <p>
          This uses <code>crypto.subtle.pbkdf2</code> in your browser and needs HTTPS or localhost.
          PBKDF2 is not Argon2 or scrypt: it is easier to parallelise on GPUs, so use a high iteration
          count and a unique salt. The password and salt never leave this tab.
        </p>
      }
    />
  );
}
