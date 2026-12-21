"use client";

/** scrypt derivation with the approved noble module, loaded on first use. */

import { Button } from "@/components/ui/button";
import { AsyncFieldRunner, type AsyncField } from "@/components/tools/crypto/AsyncFieldRunner";
import {
  bytesToHex,
  randomBytes,
  scryptKeyDerivation,
  scryptMemoryBytes,
} from "@/lib/tools-kit/password-kit";
import { fail, ok, type ResultRow } from "@/lib/tools-kit/types";

const FIELDS: AsyncField[] = [
  { key: "password", label: "Password", kind: "password", placeholder: "The password to derive from" },
  {
    key: "N",
    label: "N (cost, power of two)",
    kind: "number",
    min: 2,
    max: 1048576,
    step: 1,
    hint: "16384 or higher is common for password hashing.",
  },
  { key: "r", label: "r (block size)", kind: "number", min: 1, max: 1024, step: 1 },
  { key: "p", label: "p (parallelism)", kind: "number", min: 1, max: 256, step: 1 },
  {
    key: "salt",
    label: "Salt (UTF-8 text)",
    kind: "text",
    placeholder: "At least 8 characters is recommended",
  },
  { key: "dkLen", label: "Output length (bytes)", kind: "number", min: 1, max: 1024, step: 1 },
];

function describeMemory(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MiB`;
  return `${(bytes / 1024).toFixed(0)} KiB`;
}

export default function ScryptKeyDerivationTool() {
  const compute = async (values: Record<string, string>) => {
    const N = Number(values.N);
    const r = Number(values.r);
    const p = Number(values.p);
    const dkLen = Number(values.dkLen);
    if (!Number.isInteger(N) || N < 2 || (N & (N - 1)) !== 0) {
      return fail("N must be a power of two (2, 4, 8, …) and at least 2.");
    }
    if (!Number.isInteger(r) || r < 1 || r > 1024) return fail("r must be an integer from 1 to 1024.");
    if (!Number.isInteger(p) || p < 1 || p > 256) return fail("p must be an integer from 1 to 256.");
    if (!Number.isInteger(dkLen) || dkLen < 1 || dkLen > 1024) {
      return fail("Output length must be between 1 and 1024 bytes.");
    }
    if (!values.salt) return fail("Enter a salt. A unique random salt of at least 8 bytes is best.");

    const salt = new TextEncoder().encode(values.salt);
    const params = { N, r, p, salt, dkLen };
    const memory = scryptMemoryBytes(params);
    const derived = await scryptKeyDerivation(values.password ?? "", params);
    if (!derived.ok) return derived;

    const warnings: string[] = [];
    if (N < 16384) warnings.push(`N=${N} is below the 16,384 often used for password hashing.`);
    if (salt.length < 8) warnings.push("The salt is shorter than 8 bytes.");
    if (memory > 512 * 1024 * 1024) warnings.push("This uses over 512 MiB — check the device has enough memory.");

    const rows: ResultRow[] = [
      { label: "Derived key (hex)", value: derived.value.hex },
      { label: "Derived key (base64)", value: derived.value.base64 },
      { label: "Memory estimate", value: describeMemory(memory), hint: "128 × N × r" },
      { label: "Parameters", value: `N=${N}, r=${r}, p=${p}` },
      { label: "Output", value: `${dkLen} bytes` },
      ...warnings.map((warning) => ({ label: "Warning", value: warning })),
    ];
    return ok(rows);
  };

  return (
    <AsyncFieldRunner
      fields={FIELDS}
      initialValues={{ N: "16384", r: "8", p: "1", dkLen: "32" }}
      compute={compute}
      resultLabel="Derived key"
      runLabel="Derive with scrypt"
      actions={(set) => (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            const salt = randomBytes(16);
            if (salt.ok) set("salt", bytesToHex(salt.value));
          }}
        >
          Random salt
        </Button>
      )}
      footnote={
        <p>
          The first run downloads the approved <code>@noble/hashes</code> scrypt module (lazy-loaded,
          cached afterwards). scrypt is deliberately memory-hard; the <code>128 × N × r</code> estimate
          is shown before you commit to large parameters. Nothing is uploaded.
        </p>
      }
    />
  );
}
