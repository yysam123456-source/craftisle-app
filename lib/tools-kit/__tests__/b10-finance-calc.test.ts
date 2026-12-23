import { describe, expect, it } from "vitest";
import {
  amortize,
  autoLoan,
  debtToIncome,
  hourlyToSalary,
  irr,
  monthlyPayment,
  npv,
  npvDeferred,
  paybackYears,
  unitPrices,
} from "../finance-calc";

describe("amortisation", () => {
  it("matches the standard 30-year payment", () => {
    expect(monthlyPayment(100000, 6, 360)).toBeCloseTo(599.55, 2);
    const result = amortize(100000, 6, 360);
    expect(result.rows).toHaveLength(360);
    expect(result.rows[359].balance).toBeCloseTo(0, 6);
    expect(result.totalInterest).toBeGreaterThan(115000);
    expect(result.totalInterest).toBeLessThan(116000);
    expect(result.zeroRate).toBe(false);
  });

  it("splits the payment into interest and principal correctly on row 1", () => {
    const result = amortize(1200, 12, 12);
    expect(result.rows[0].interest).toBeCloseTo(12, 6);
    expect(result.rows[0].principal).toBeCloseTo(result.payment - 12, 6);
    expect(result.rows[11].balance).toBeCloseTo(0, 6);
  });

  it("handles a zero rate as an even split", () => {
    const result = amortize(1200, 0, 12);
    expect(result.payment).toBeCloseTo(100, 6);
    expect(result.totalInterest).toBe(0);
    expect(result.zeroRate).toBe(true);
  });
});

describe("auto loan", () => {
  it("finances price minus trade-in and down payment, plus tax", () => {
    const result = autoLoan({ price: 30000, downPayment: 5000, tradeIn: 2000, annualRatePercent: 5, months: 60, taxPercent: 0 });
    expect(result.amountFinanced).toBeCloseTo(23000, 6);
    expect(result.payment).toBeGreaterThan(430);
    expect(result.payment).toBeLessThan(440);
    expect(result.rows[59].balance).toBeCloseTo(0, 6);

    const taxed = autoLoan({ price: 30000, downPayment: 0, tradeIn: 0, annualRatePercent: 0, months: 12, taxPercent: 10 });
    expect(taxed.tax).toBeCloseTo(3000, 6);
    expect(taxed.amountFinanced).toBeCloseTo(33000, 6);
    expect(taxed.payment).toBeCloseTo(2750, 6);
  });
});

describe("npv and irr", () => {
  it("discounts flows at the start of each period", () => {
    expect(npv(0.1, [-1000, 500, 500, 500])).toBeCloseTo(243.43, 1);
    expect(npvDeferred(0.1, [500, 500, 500])).toBeCloseTo(1243.43, 1);
    expect(npv(0, [1, 2, 3])).toBeCloseTo(6, 10);
  });

  it("finds the IRR of a level return", () => {
    const result = irr([-1000, 500, 500, 500]);
    expect(result.rate).not.toBeNull();
    expect(result.rate ?? 0).toBeCloseTo(0.2337, 3);
  });

  it("refuses series that never cross zero", () => {
    expect(irr([100, 200, 300]).rate).toBeNull();
    expect(irr([100, 200, 300]).reason).toContain("全同号");
    expect(irr([-100]).rate).toBeNull();
  });

  it("computes payback in fractional years", () => {
    expect(paybackYears([-1000, 400, 400, 400])?.years).toBeCloseTo(2.5, 6);
    expect(paybackYears([-1000, 100]).years).toBeNull();
  });
});

describe("salary", () => {
  it("annualises an hourly rate with unpaid weeks", () => {
    const full = hourlyToSalary({ hourly: 25, hoursPerWeek: 40, weeksPerYear: 52, unpaidWeeks: 0 });
    expect(full.annual).toBeCloseTo(52000, 6);
    expect(full.monthly).toBeCloseTo(4333.33, 1);

    const withPto = hourlyToSalary({ hourly: 25, hoursPerWeek: 40, weeksPerYear: 52, unpaidWeeks: 4 });
    expect(withPto.annual).toBeCloseTo(48000, 6);
    expect(withPto.effectiveHourly).toBeCloseTo(48000 / 2080, 6);
  });
});

describe("unit price and DTI", () => {
  it("sorts offers by price per unit", () => {
    const ranked = unitPrices([
      { label: "500 张", price: 12, quantity: 500 },
      { label: "1000 张", price: 20, quantity: 1000 },
    ]);
    expect(ranked[0].label).toBe("1000 张");
    expect(ranked[0].perUnit).toBeCloseTo(0.02, 6);
  });

  it("bands debt-to-income", () => {
    expect(debtToIncome(1200, 5000).band).toContain("可控");
    expect(debtToIncome(2600, 5000).band).toContain("过高");
    expect(debtToIncome(100, 0).band).toBe("—");
  });
});
