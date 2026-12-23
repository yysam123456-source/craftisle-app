import { describe, expect, it } from "vitest";
import {
  compareUnitPrices,
  decliningBalance,
  electricityCost,
  fuelCost,
  monthlyForGoal,
  monthsToGoal,
  splitBill,
  straightLine,
  sumOfYearsDigits,
  unitSavingPercent,
} from "../finance-calc2";

describe("bill split", () => {
  it("adds tax and tip on the subtotal then divides", () => {
    const result = splitBill({ subtotal: 100, taxPercent: 8, tipPercent: 15, people: 4 });
    expect(result.tax).toBe(8);
    expect(result.tip).toBe(15);
    expect(result.total).toBe(123);
    expect(result.perPerson).toBe(30.75);
    expect(result.leftoverCents).toBe(0);
  });

  it("reports the leftover cent when the share does not divide evenly", () => {
    const result = splitBill({ subtotal: 10, taxPercent: 0, tipPercent: 0, people: 3 });
    expect(result.perPerson).toBeCloseTo(3.33, 2);
    expect(result.leftoverCents).toBe(-1);
  });
});

describe("depreciation", () => {
  it("straight line reaches salvage exactly", () => {
    const result = straightLine({ cost: 10000, salvage: 1000, lifeYears: 5 });
    expect(result.firstYearDepreciation).toBe(1800);
    expect(result.rows).toHaveLength(5);
    expect(result.rows[4].bookValue).toBe(1000);
    expect(result.totalDepreciation).toBe(9000);
  });

  it("declining balance never goes below salvage", () => {
    const result = decliningBalance({ cost: 10000, salvage: 1000, lifeYears: 5 });
    expect(result.rows[0].depreciation).toBe(4000);
    expect(result.rows.every((row) => row.bookValue >= 1000 - 1e-6)).toBe(true);
  });

  it("sum of years digits fronts the depreciation", () => {
    const result = sumOfYearsDigits({ cost: 10000, salvage: 1000, lifeYears: 5 });
    expect(result.rows[0].depreciation).toBeCloseTo(3000, 2);
    expect(result.rows[4].depreciation).toBeCloseTo(600, 2);
    expect(result.totalDepreciation).toBe(9000);
  });
});

describe("running costs", () => {
  it("electricity scales with watts, hours and the tariff", () => {
    const result = electricityCost({ watts: 2000, hoursPerDay: 1, days: 30, ratePerKwh: 0.6 });
    expect(result.kwh).toBe(60);
    expect(result.cost).toBeCloseTo(36, 6);
    expect(result.yearlyCost).toBeCloseTo(438, 0);
  });

  it("fuel cost doubles for a round trip", () => {
    const one = fuelCost({ distanceKm: 100, litresPer100km: 8, pricePerLitre: 7.5 });
    const both = fuelCost({ distanceKm: 100, litresPer100km: 8, pricePerLitre: 7.5, roundTrip: true });
    expect(one.litres).toBe(8);
    expect(one.cost).toBe(60);
    expect(both.cost).toBe(120);
    expect(one.costPerKm).toBeCloseTo(0.6, 6);
  });
});

describe("savings goals", () => {
  it("counts months and interest for a deposit plan", () => {
    const plan = monthsToGoal({ target: 10000, current: 0, monthly: 500, annualRatePercent: 0 });
    expect(plan.months).toBe(20);
    expect(plan.interest).toBe(0);
    expect(plan.reached).toBe(true);
  });

  it("returns zero months when already there", () => {
    expect(monthsToGoal({ target: 1000, current: 1500, monthly: 0, annualRatePercent: 3 }).months).toBe(0);
  });

  it("solves the deposit needed for a deadline", () => {
    const plan = monthlyForGoal({ target: 12000, current: 0, months: 12, annualRatePercent: 0 });
    expect(plan.monthly).toBeCloseTo(1000, 6);
    const withInterest = monthlyForGoal({ target: 12000, current: 0, months: 12, annualRatePercent: 6 });
    expect(withInterest.monthly).toBeLessThan(1000);
  });
});

describe("unit prices", () => {
  it("normalises grams and litres to a common base", () => {
    const rows = compareUnitPrices([
      { name: "A", price: 3, quantity: 500, unit: "g" },
      { name: "B", price: 5, quantity: 1, unit: "kg" },
      { name: "C", price: 2, quantity: 2, unit: "l" },
    ]);
    expect(rows[0].normalized).toBeCloseTo(6, 6);
    expect(rows[1].normalized).toBeCloseTo(5, 6);
    expect(rows[1].best).toBe(true);
    expect(rows[2].base).toBe("litre");
    expect(rows[2].best).toBe(false);
  });

  it("does not mark a lone row as best", () => {
    const rows = compareUnitPrices([{ name: "only", price: 1, quantity: 1, unit: "count" }]);
    expect(rows[0].best).toBe(false);
  });

  it("computes the saving against the dearer option", () => {
    expect(unitSavingPercent(6, 5)).toBeCloseTo(16.666, 2);
    expect(unitSavingPercent(0, 5)).toBe(0);
  });
});
