import { describe, expect, it } from "vitest";
import { budgetPlan, compareLoans, loanPayoff, netWorth, retirementPlan } from "../finance-plan";

describe("loan comparison", () => {
  it("marks the offer with the least total interest", () => {
    const rows = compareLoans([
      { name: "A", principal: 100000, annualRatePercent: 4, months: 60 },
      { name: "B", principal: 100000, annualRatePercent: 3.5, months: 60 },
      { name: "C", principal: 100000, annualRatePercent: 3, months: 84 },
    ]);
    expect(rows).toHaveLength(3);
    expect(rows.find((row) => row.best)?.name).toBe("B");
    expect(rows[0].payment).toBeGreaterThan(rows[1].payment);
  });

  it("does not mark a single offer as best", () => {
    const rows = compareLoans([{ name: "only", principal: 5000, annualRatePercent: 5, months: 12 }]);
    expect(rows[0].best).toBe(false);
    expect(rows[0].totalInterest).toBeGreaterThan(0);
  });

  it("skips rows with no principal or term", () => {
    expect(compareLoans([{ name: "bad", principal: 0, annualRatePercent: 5, months: 12 }])).toHaveLength(0);
  });
});

describe("loan payoff", () => {
  it("clears a balance and reports the interest", () => {
    const result = loanPayoff({ balance: 10000, annualRatePercent: 0, payment: 1000 });
    expect(result.months).toBe(10);
    expect(result.totalInterest).toBe(0);
    expect(result.feasible).toBe(true);
  });

  it("flags a payment that only covers interest", () => {
    const result = loanPayoff({ balance: 10000, annualRatePercent: 24, payment: 150 });
    expect(result.feasible).toBe(false);
    expect(result.months).toBe(Number.POSITIVE_INFINITY);
  });

  it("is faster with a bigger payment", () => {
    const slow = loanPayoff({ balance: 20000, annualRatePercent: 6, payment: 500 });
    const fast = loanPayoff({ balance: 20000, annualRatePercent: 6, payment: 800 });
    expect(fast.months).toBeLessThan(slow.months);
    expect(fast.totalInterest).toBeLessThan(slow.totalInterest);
  });
});

describe("retirement", () => {
  it("grows the corpus with contributions and returns", () => {
    const plan = retirementPlan({
      currentAge: 30,
      retirementAge: 60,
      currentSavings: 50000,
      monthlyContribution: 1000,
      annualRatePercent: 5,
      annualSpending: 60000,
      withdrawalRatePercent: 4,
    });
    expect(plan.yearsToRetire).toBe(30);
    expect(plan.projectedCorpus).toBeGreaterThan(1000000);
    expect(plan.requiredCorpus).toBe(1500000);
    expect(plan.fundedRatio).toBeCloseTo(plan.projectedCorpus / 1500000, 6);
  });

  it("reports a shortfall when spending outruns the corpus", () => {
    const plan = retirementPlan({
      currentAge: 55,
      retirementAge: 60,
      currentSavings: 10000,
      monthlyContribution: 100,
      annualRatePercent: 4,
      annualSpending: 80000,
      withdrawalRatePercent: 4,
    });
    expect(plan.gap).toBeGreaterThan(0);
    expect(plan.fundedRatio).toBeLessThan(1);
  });

  it("handles retiring today", () => {
    const plan = retirementPlan({
      currentAge: 60,
      retirementAge: 60,
      currentSavings: 2000000,
      monthlyContribution: 0,
      annualRatePercent: 5,
      annualSpending: 60000,
      withdrawalRatePercent: 4,
    });
    expect(plan.yearsToRetire).toBe(0);
    expect(plan.projectedCorpus).toBe(2000000);
    expect(plan.safeAnnualIncome).toBe(80000);
  });
});

describe("budget", () => {
  it("totals the buckets and the shares", () => {
    const plan = budgetPlan(10000, [
      { name: "rent", amount: 4000, kind: "need" },
      { name: "food", amount: 1500, kind: "need" },
      { name: "travel", amount: 1000, kind: "want" },
      { name: "savings", amount: 2000, kind: "save" },
    ]);
    expect(plan.allocated).toBe(8500);
    expect(plan.remaining).toBe(1500);
    expect(plan.shares.need).toBeCloseTo(55, 6);
    expect(plan.overBudget).toBe(false);
  });

  it("flags an over-budget plan", () => {
    const plan = budgetPlan(1000, [{ name: "rent", amount: 1200, kind: "need" }]);
    expect(plan.overBudget).toBe(true);
    expect(plan.remaining).toBe(-200);
  });
});

describe("net worth", () => {
  it("nets assets against liabilities", () => {
    const sheet = netWorth([
      { name: "cash", amount: 20000, kind: "asset" },
      { name: "flat", amount: 500000, kind: "asset" },
      { name: "mortgage", amount: 300000, kind: "liability" },
    ]);
    expect(sheet.assets).toBe(520000);
    expect(sheet.liabilities).toBe(300000);
    expect(sheet.net).toBe(220000);
    expect(sheet.largestAsset?.name).toBe("flat");
    expect(sheet.debtRatio).toBeCloseTo(300000 / 520000, 6);
  });

  it("returns a null top item for an empty side", () => {
    const sheet = netWorth([{ name: "cash", amount: 100, kind: "asset" }]);
    expect(sheet.largestLiability).toBeNull();
    expect(sheet.net).toBe(100);
  });
});
