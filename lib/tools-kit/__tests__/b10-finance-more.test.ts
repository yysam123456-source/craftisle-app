import { describe, expect, it } from "vitest";
import { debtPayoffPlan, rentalYield, settleGroup, stockProfit } from "../finance-more";

describe("group settlement", () => {
  it("splits evenly and settles in as few transfers as possible", () => {
    const result = settleGroup(["A", "B", "C"], [
      { payer: "A", amount: 300, participants: ["A", "B", "C"] },
    ]);
    expect(result.total).toBe(300);
    expect(result.balances.A).toBeCloseTo(200, 6);
    expect(result.balances.B).toBeCloseTo(-100, 6);
    expect(result.transfers).toHaveLength(2);
    expect(result.transfers.every((transfer) => transfer.to === "A")).toBe(true);
  });

  it("handles expenses shared by a subset", () => {
    const result = settleGroup(["A", "B", "C"], [
      { payer: "B", amount: 90, participants: ["B", "C"] },
    ]);
    expect(result.balances.B).toBeCloseTo(45, 6);
    expect(result.balances.C).toBeCloseTo(-45, 6);
    expect(result.balances.A).toBe(0);
    expect(result.transfers).toEqual([{ from: "C", to: "B", amount: 45 }]);
  });

  it("ignores expenses whose participants are unknown", () => {
    const result = settleGroup(["A"], [{ payer: "A", amount: 50, participants: ["Z"] }]);
    expect(result.total).toBe(0);
    expect(result.transfers).toHaveLength(0);
  });
});

describe("debt payoff", () => {
  const debts = [
    { name: "card", balance: 5000, annualRatePercent: 18, minPayment: 150 },
    { name: "car", balance: 12000, annualRatePercent: 6, minPayment: 300 },
  ];

  it("avalanche targets the highest rate first", () => {
    const plan = debtPayoffPlan(debts, 500, "avalanche");
    expect(plan.order[0]).toBe("card");
    expect(plan.feasible).toBe(true);
    expect(plan.months).toBeGreaterThan(0);
  });

  it("snowball targets the smallest balance first", () => {
    const plan = debtPayoffPlan(debts, 500, "snowball");
    expect(plan.order[0]).toBe("card");
    expect(plan.feasible).toBe(true);
  });

  it("extra payment shortens the plan", () => {
    const slow = debtPayoffPlan(debts, 0, "avalanche");
    const fast = debtPayoffPlan(debts, 500, "avalanche");
    expect(fast.months).toBeLessThan(slow.months);
    expect(fast.totalInterest).toBeLessThan(slow.totalInterest);
  });
});

describe("stock profit", () => {
  it("nets fees and tax out of the gain", () => {
    const result = stockProfit({ buyPrice: 10, sellPrice: 12, shares: 1000, buyFee: 5, sellFee: 5, taxPercent: 20 });
    expect(result.cost).toBe(10005);
    expect(result.proceeds).toBe(11995);
    expect(result.grossProfit).toBe(1990);
    expect(result.tax).toBeCloseTo(398, 6);
    expect(result.netProfit).toBeCloseTo(1592, 6);
    expect(result.roiPercent).toBeCloseTo((1592 / 10005) * 100, 6);
  });

  it("adds dividends and reports the break-even price", () => {
    const result = stockProfit({ buyPrice: 10, sellPrice: 10, shares: 100, sellFee: 10, dividendPerShare: 0.5 });
    expect(result.dividendIncome).toBe(50);
    expect(result.netProfit).toBe(40);
    expect(result.breakEvenPrice).toBeCloseTo(10.1, 6);
  });

  it("charges no tax on a loss", () => {
    const result = stockProfit({ buyPrice: 20, sellPrice: 15, shares: 100, taxPercent: 25 });
    expect(result.tax).toBe(0);
    expect(result.netProfit).toBe(-500);
  });
});

describe("rental yield", () => {
  it("applies vacancy and costs to the net yield", () => {
    const result = rentalYield({ price: 2000000, monthlyRent: 6000, annualCosts: 12000, vacancyWeeks: 0 });
    expect(result.grossRent).toBe(72000);
    expect(result.grossYield).toBeCloseTo(3.6, 6);
    expect(result.netIncome).toBe(60000);
    expect(result.netYield).toBeCloseTo(3, 6);
  });

  it("counts vacancy weeks against the rent", () => {
    const result = rentalYield({ price: 1000000, monthlyRent: 5000, annualCosts: 0, vacancyWeeks: 4 });
    expect(result.effectiveRent).toBeCloseTo(60000 * (48 / 52), 6);
    expect(result.netYield).toBeLessThan(result.grossYield);
  });

  it("turns negative with a mortgage payment", () => {
    const result = rentalYield({ price: 1000000, monthlyRent: 4000, annualCosts: 6000, vacancyWeeks: 2, loanPaymentMonthly: 3500 });
    expect(result.monthlyCashFlow).toBeLessThan(0);
    expect(result.annualCashFlow).toBeCloseTo(result.monthlyCashFlow * 12, 6);
  });
});
