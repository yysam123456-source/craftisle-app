"use client";

/**
 * Prime Factorization Calculator — trial division up to 10^12, with a prime
 * check and a factor tree written as text.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { factorize, isPrime, MAX_FACTOR_N } from "@/lib/tools-kit/math-number";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  {
    kind: "number",
    key: "n",
    label: "Number to factor",
    placeholder: "360",
    min: 2,
    step: 1,
    hint: `Whole numbers below ${"10¹²"} — larger values would take too long by trial division.`,
  },
];

/** "360 → 2 × 180 → 2 × 90 → …" so the tree is readable as text. */
function factorTreeText(n: number, factors: { p: number; e: number }[]): string {
  const steps: string[] = [`${n}`];
  let remaining = n;
  for (const factor of factors) {
    for (let i = 0; i < factor.e; i += 1) {
      remaining /= factor.p;
      steps.push(`${remaining}`);
    }
  }
  return steps.join(" → ");
}

function computePrimeFactors(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const n = num(values.n);
  if (!Number.isFinite(n) || !Number.isInteger(n)) return fail("Enter a whole number.");
  if (n < 2) return fail("Enter a whole number of 2 or more — 0 and 1 have no prime factorisation.");
  if (n > MAX_FACTOR_N) {
    return fail(
      `Trial division is only practical up to 10¹² here, and ${fmt(n, 0)} is larger. A big prime just under a trillion already needs tens of thousands of trial divisions.`
    );
  }

  const factors = factorize(n);
  if (factors === null) return fail("This number is out of range for trial division.");
  if (factors.length === 0) return fail("No prime factors were found — check the number.");

  const prime = isPrime(n);
  const powerForm = factors.map((factor) => (factor.e === 1 ? `${factor.p}` : `${factor.p}^${factor.e}`)).join(" × ");
  const expandedForm = factors.flatMap((factor) => new Array<string>(factor.e).fill(String(factor.p))).join(" × ");
  const divisorSum = factors.reduce((product, factor) => {
    let sum = 1;
    let term = 1;
    for (let i = 0; i < factor.e; i += 1) {
      term *= factor.p;
      sum += term;
    }
    return product * sum;
  }, 1);

  return ok<ResultRow[]>([
    { label: "Prime factorization", value: powerForm },
    { label: "Expanded", value: expandedForm, hint: "every factor written separately" },
    { label: "Prime?", value: prime ? "yes — no divisor other than 1 and itself" : "no" },
    { label: "Distinct primes", value: String(factors.length) },
    { label: "Total prime factors (with multiplicity)", value: String(factors.reduce((sum, f) => sum + f.e, 0)) },
    { label: "Factor tree", value: factorTreeText(n, factors) },
    { label: "Sum of all divisors", value: fmt(divisorSum, 0), hint: "from the factorisation, not by enumeration" },
  ]);
}

export default function PrimeFactorizationCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ n: "360" }}
      compute={computePrimeFactors}
      resultLabel="Factorization"
      footnote="Trial division by 6k ± 1 after pulling out factors of 2 and 3, which reaches √n quickly. The cap is 10¹² and values above it are refused with an explanation instead of running for minutes — a large prime just under that limit already needs thousands of divisions. A number that survives to the end is reported as prime without a separate probabilistic test."
    />
  );
}
