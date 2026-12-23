/**
 * Planning arithmetic — comparing loan offers, paying one off early, retirement
 * funding, a household budget and a net-worth sheet.
 *
 * Each function returns the numbers a decision needs (a gap, a ratio, a month
 * count) rather than a single headline, because the headline is what hides the
 * disagreement between two offers.
 */

import { monthlyPayment } from "./finance-calc";

/* ----------------------------------------------------------- loan compare */

export interface LoanOfferInput {
  name: string;
  principal: number;
  annualRatePercent: number;
  months: number;
}

export interface LoanOfferRow {
  name: string;
  principal: number;
  months: number;
  payment: number;
  totalInterest: number;
  totalPaid: number;
  best: boolean;
}

/** Cheapest offer is the one with the lowest total interest. */
export function compareLoans(offers: LoanOfferInput[]): LoanOfferRow[] {
  const rows: LoanOfferRow[] = offers
    .filter((offer) => offer.principal > 0 && offer.months > 0)
    .map((offer) => {
      const payment = monthlyPayment(offer.principal, offer.annualRatePercent, offer.months);
      const totalPaid = payment * offer.months;
      return {
        name: offer.name || "未命名",
        principal: offer.principal,
        months: offer.months,
        payment,
        totalInterest: totalPaid - offer.principal,
        totalPaid,
        best: false,
      };
    });

  if (rows.length > 1) {
    const cheapest = Math.min(...rows.map((row) => row.totalInterest));
    for (const row of rows) {
      if (Math.abs(row.totalInterest - cheapest) < 1e-6) row.best = true;
    }
  }
  return rows;
}

/* ------------------------------------------------------------ loan payoff */

export interface PayoffResult {
  months: number;
  totalInterest: number;
  totalPaid: number;
  feasible: boolean;
}

/**
 * Months until the balance clears at a fixed payment. Returns `feasible: false`
 * when the payment does not cover the first month's interest.
 */
export function loanPayoff(input: {
  balance: number;
  annualRatePercent: number;
  payment: number;
}): PayoffResult {
  const rate = input.annualRatePercent / 100 / 12;
  let balance = input.balance;
  let interest = 0;
  let months = 0;

  if (balance <= 0) return { months: 0, totalInterest: 0, totalPaid: 0, feasible: true };
  if (input.payment <= balance * rate) {
    return { months: Number.POSITIVE_INFINITY, totalInterest: Number.POSITIVE_INFINITY, totalPaid: Number.POSITIVE_INFINITY, feasible: false };
  }

  while (balance > 0 && months < 1200) {
    const charge = balance * rate;
    interest += charge;
    balance = balance + charge - input.payment;
    months += 1;
  }

  return {
    months,
    totalInterest: interest,
    totalPaid: input.balance + interest,
    feasible: balance <= 0,
  };
}

/* ------------------------------------------------------------- retirement */

export interface RetirementPlan {
  yearsToRetire: number;
  projectedCorpus: number;
  safeAnnualIncome: number;
  annualSpending: number;
  gap: number;
  fundedRatio: number;
  requiredCorpus: number;
}

/** Corpus growth to retirement and the income a withdrawal rate supports. */
export function retirementPlan(input: {
  currentAge: number;
  retirementAge: number;
  currentSavings: number;
  monthlyContribution: number;
  annualRatePercent: number;
  annualSpending: number;
  withdrawalRatePercent: number;
}): RetirementPlan {
  const yearsToRetire = Math.max(0, input.retirementAge - input.currentAge);
  const months = yearsToRetire * 12;
  const rate = input.annualRatePercent / 100 / 12;
  const growth = Math.pow(1 + rate, months);
  const corpus =
    input.currentSavings * growth + (rate === 0 ? input.monthlyContribution * months : (input.monthlyContribution * (growth - 1)) / rate);
  const withdrawal = input.withdrawalRatePercent / 100;
  const safeAnnualIncome = corpus * withdrawal;
  const requiredCorpus = withdrawal > 0 ? input.annualSpending / withdrawal : Number.POSITIVE_INFINITY;

  return {
    yearsToRetire,
    projectedCorpus: corpus,
    safeAnnualIncome,
    annualSpending: input.annualSpending,
    gap: input.annualSpending - safeAnnualIncome,
    fundedRatio: requiredCorpus > 0 && Number.isFinite(requiredCorpus) ? corpus / requiredCorpus : 0,
    requiredCorpus,
  };
}

/* ----------------------------------------------------------------- budget */

export type BudgetKind = "need" | "want" | "save";

export interface BudgetItem {
  name: string;
  amount: number;
  kind: BudgetKind;
}

export interface BudgetPlan {
  income: number;
  allocated: number;
  remaining: number;
  needs: number;
  wants: number;
  savings: number;
  shares: { need: number; want: number; save: number };
  overBudget: boolean;
}

export function budgetPlan(income: number, items: BudgetItem[]): BudgetPlan {
  const sum = (kind: BudgetKind) => items.filter((item) => item.kind === kind).reduce((total, item) => total + item.amount, 0);
  const needs = sum("need");
  const wants = sum("want");
  const savings = sum("save");
  const allocated = needs + wants + savings;
  const share = (value: number) => (income > 0 ? (value / income) * 100 : 0);

  return {
    income,
    allocated,
    remaining: income - allocated,
    needs,
    wants,
    savings,
    shares: { need: share(needs), want: share(wants), save: share(savings) },
    overBudget: allocated > income,
  };
}

/* -------------------------------------------------------------- net worth */

export type BalanceKind = "asset" | "liability";

export interface BalanceItem {
  name: string;
  amount: number;
  kind: BalanceKind;
}

export interface NetWorth {
  assets: number;
  liabilities: number;
  net: number;
  debtRatio: number;
  largestAsset: { name: string; amount: number } | null;
  largestLiability: { name: string; amount: number } | null;
}

export function netWorth(items: BalanceItem[]): NetWorth {
  const assets = items.filter((item) => item.kind === "asset").reduce((total, item) => total + item.amount, 0);
  const liabilities = items.filter((item) => item.kind === "liability").reduce((total, item) => total + item.amount, 0);
  const pick = (kind: BalanceKind) => {
    const list = items.filter((item) => item.kind === kind);
    if (!list.length) return null;
    const top = list.reduce((a, b) => (a.amount >= b.amount ? a : b));
    return { name: top.name, amount: top.amount };
  };

  return {
    assets,
    liabilities,
    net: assets - liabilities,
    debtRatio: assets > 0 ? liabilities / assets : 0,
    largestAsset: pick("asset"),
    largestLiability: pick("liability"),
  };
}
