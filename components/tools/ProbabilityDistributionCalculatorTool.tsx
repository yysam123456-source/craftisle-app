"use client";

/**
 * Probability Distribution Calculator — binomial, Poisson and normal, with
 * point and cumulative probabilities plus mean and variance.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt, num } from "@/lib/tools-kit/format";
import {
  binomialCdf,
  binomialPmf,
  normalCdf,
  poissonCdf,
  poissonPmf,
} from "@/lib/tools-kit/math-stats";
import { ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";
import { fail } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  {
    kind: "select",
    key: "distribution",
    label: "Distribution",
    options: [
      { value: "binomial", label: "Binomial — n trials, probability p" },
      { value: "poisson", label: "Poisson — mean λ" },
      { value: "normal", label: "Normal — mean μ, standard deviation σ" },
    ],
  },
  { kind: "number", key: "n", label: "n — number of trials (binomial)", placeholder: "20", min: 1, step: 1 },
  { kind: "number", key: "p", label: "p — probability per trial (binomial)", placeholder: "0.5", min: 0, max: 1, step: 0.01 },
  { kind: "number", key: "lambda", label: "λ — mean count (Poisson)", placeholder: "3", min: 0, step: 0.1 },
  { kind: "number", key: "mu", label: "μ — mean (normal)", placeholder: "0", step: 0.1 },
  { kind: "number", key: "sigma", label: "σ — standard deviation (normal)", placeholder: "1", min: 0, step: 0.1 },
  { kind: "number", key: "k", label: "k / x — the value to evaluate", placeholder: "10", step: 1 },
];

function computeDistribution(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const distribution = values.distribution ?? "binomial";
  const k = num(values.k);
  if (!Number.isFinite(k)) return fail("Enter the value k (or x) to evaluate.");

  if (distribution === "binomial") {
    const n = num(values.n);
    const p = num(values.p);
    if (!Number.isFinite(n) || !Number.isInteger(n) || n < 1) return fail("Binomial n must be a whole number of 1 or more.");
    if (n > 2000) {
      return fail(
        "Binomial n is capped at 2000 here. Above that the direct sum is slow and inaccurate — use the normal approximation instead."
      );
    }
    if (!Number.isFinite(p) || p < 0 || p > 1) return fail("p must be between 0 and 1 (for example 0.5 for a fair coin).");
    if (!Number.isInteger(k) || k < 0 || k > n) return fail(`k must be a whole number between 0 and ${n}.`);

    const mean = n * p;
    const variance = n * p * (1 - p);
    return ok<ResultRow[]>([
      { label: "P(X = k)", value: fmt(binomialPmf(n, k, p), 8), hint: "exactly k successes" },
      { label: "P(X ≤ k)", value: fmt(binomialCdf(n, k, p), 8) },
      { label: "P(X ≥ k)", value: fmt(1 - binomialCdf(n, k - 1, p), 8) },
      { label: "Mean", value: fmt(mean, 6), hint: "n × p" },
      { label: "Variance", value: fmt(variance, 6), hint: "np(1 − p)" },
      { label: "Standard deviation", value: fmt(Math.sqrt(variance), 6) },
      {
        label: "Normal approximation",
        value: mean >= 5 && n - mean >= 5 ? "reasonable here" : "not reliable — fewer than 5 expected successes or failures",
      },
    ]);
  }

  if (distribution === "poisson") {
    const lambda = num(values.lambda);
    if (!Number.isFinite(lambda) || lambda <= 0) return fail("λ must be a number above 0.");
    if (!Number.isInteger(k) || k < 0) return fail("k must be a whole number of 0 or more.");

    return ok<ResultRow[]>([
      { label: "P(X = k)", value: fmt(poissonPmf(lambda, k), 8) },
      { label: "P(X ≤ k)", value: fmt(poissonCdf(lambda, k), 8) },
      { label: "P(X ≥ k)", value: fmt(1 - poissonCdf(lambda, k - 1), 8) },
      { label: "Mean", value: fmt(lambda, 6), hint: "λ" },
      { label: "Variance", value: fmt(lambda, 6), hint: "λ" },
      { label: "Standard deviation", value: fmt(Math.sqrt(lambda), 6) },
    ]);
  }

  const mu = num(values.mu);
  const sigma = num(values.sigma);
  if (!Number.isFinite(mu)) return fail("Enter the normal mean μ.");
  if (!Number.isFinite(sigma) || sigma <= 0) return fail("The standard deviation σ must be above 0.");

  return ok<ResultRow[]>([
    { label: "P(X ≤ x)", value: fmt(normalCdf(k, mu, sigma), 8), hint: "left tail" },
    { label: "P(X ≥ x)", value: fmt(1 - normalCdf(k, mu, sigma), 8), hint: "right tail" },
    { label: "z score", value: fmt((k - mu) / sigma, 6) },
    { label: "Mean", value: fmt(mu, 6) },
    { label: "Variance", value: fmt(sigma * sigma, 6) },
    { label: "Standard deviation", value: fmt(sigma, 6) },
  ]);
}

export default function ProbabilityDistributionCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ distribution: "binomial", n: "20", p: "0.5", k: "10" }}
      compute={computeDistribution}
      resultLabel="Probabilities"
      footnote="Binomial and Poisson probabilities are summed in log space, so P(X = 500) for n = 1000 stays finite instead of underflowing; binomial n is capped at 2000 and larger values are refused with a pointer to the normal approximation. The normal CDF uses the Abramowitz & Stegun 7.1.26 erf approximation, accurate to about 1.5e-7 — plenty for a four-to-eight decimal readout, and stated here so the precision claim is checkable."
    />
  );
}
