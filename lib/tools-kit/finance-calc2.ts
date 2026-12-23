/**
 * Everyday money arithmetic — splitting a bill, depreciation schedules, running
 * cost of appliances and vehicles, savings goals, and unit-price comparison.
 *
 * Rounding is applied at the point money becomes final (a per-head share, a
 * yearly book value) and never mid-schedule, so the rows still add up.
 */

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/* ---------------------------------------------------------------- bill split */

export interface BillSplit {
  subtotal: number;
  tax: number;
  tip: number;
  total: number;
  people: number;
  perPerson: number;
  /** Cents left over after every head paid the rounded share. */
  leftoverCents: number;
}

export function splitBill(input: {
  subtotal: number;
  taxPercent: number;
  tipPercent: number;
  people: number;
}): BillSplit {
  const people = Math.max(1, Math.floor(input.people));
  const tax = (input.subtotal * input.taxPercent) / 100;
  const tip = (input.subtotal * input.tipPercent) / 100;
  const total = input.subtotal + tax + tip;
  const perPerson = round2(total / people);
  return {
    subtotal: round2(input.subtotal),
    tax: round2(tax),
    tip: round2(tip),
    total: round2(total),
    people,
    perPerson,
    leftoverCents: Math.round((perPerson * people - total) * 100),
  };
}

/* ------------------------------------------------------------- depreciation */

export interface DepRow {
  year: number;
  depreciation: number;
  bookValue: number;
}

export interface DepResult {
  method: "straight-line" | "declining" | "sum-of-years";
  rows: DepRow[];
  totalDepreciation: number;
  firstYearDepreciation: number;
}

function finishSchedule(method: DepResult["method"], cost: number, years: number[]): DepResult {
  const rows: DepRow[] = [];
  let book = cost;
  years.forEach((amount, index) => {
    book = Math.max(0, book - amount);
    rows.push({ year: index + 1, depreciation: round2(amount), bookValue: round2(book) });
  });
  return {
    method,
    rows,
    totalDepreciation: round2(rows.reduce((sum, row) => sum + row.depreciation, 0)),
    firstYearDepreciation: rows[0]?.depreciation ?? 0,
  };
}

export function straightLine(input: { cost: number; salvage: number; lifeYears: number }): DepResult {
  const years = Math.max(1, Math.floor(input.lifeYears));
  const annual = (input.cost - input.salvage) / years;
  return finishSchedule("straight-line", input.cost, Array.from({ length: years }, () => annual));
}

/**
 * Declining balance. The default rate is the double-declining convention
 * (200% / life), and depreciation stops once the book value reaches salvage.
 */
export function decliningBalance(input: {
  cost: number;
  salvage: number;
  lifeYears: number;
  ratePercent?: number;
}): DepResult {
  const years = Math.max(1, Math.floor(input.lifeYears));
  const rate = (input.ratePercent ?? 200 / years) / 100;
  const amounts: number[] = [];
  let book = input.cost;
  for (let i = 0; i < years; i += 1) {
    const raw = book * rate;
    const room = book - input.salvage;
    const amount = Math.max(0, Math.min(raw, room));
    amounts.push(amount);
    book -= amount;
  }
  return finishSchedule("declining", input.cost, amounts);
}

export function sumOfYearsDigits(input: { cost: number; salvage: number; lifeYears: number }): DepResult {
  const years = Math.max(1, Math.floor(input.lifeYears));
  const base = input.cost - input.salvage;
  const weight = (years * (years + 1)) / 2;
  const amounts = Array.from({ length: years }, (_, i) => (base * (years - i)) / weight);
  return finishSchedule("sum-of-years", input.cost, amounts);
}

/* --------------------------------------------------------------- electricity */

export interface ElectricityCost {
  kwh: number;
  cost: number;
  costPerDay: number;
  kwhPerDay: number;
  monthlyCost: number;
  yearlyCost: number;
}

/** `watts` is the running draw, `days` the number of days in the period. */
export function electricityCost(input: {
  watts: number;
  hoursPerDay: number;
  days: number;
  ratePerKwh: number;
}): ElectricityCost {
  const kwhPerDay = (input.watts / 1000) * input.hoursPerDay;
  const kwh = kwhPerDay * input.days;
  const cost = kwh * input.ratePerKwh;
  return {
    kwh,
    cost,
    costPerDay: kwhPerDay * input.ratePerKwh,
    kwhPerDay,
    monthlyCost: kwhPerDay * 30.44 * input.ratePerKwh,
    yearlyCost: kwhPerDay * 365 * input.ratePerKwh,
  };
}

/* --------------------------------------------------------------------- fuel */

export interface FuelCost {
  distanceKm: number;
  litres: number;
  cost: number;
  costPerKm: number;
  costPer100km: number;
}

export function fuelCost(input: {
  distanceKm: number;
  litresPer100km: number;
  pricePerLitre: number;
  roundTrip?: boolean;
}): FuelCost {
  const distance = input.roundTrip ? input.distanceKm * 2 : input.distanceKm;
  const litres = (distance / 100) * input.litresPer100km;
  const cost = litres * input.pricePerLitre;
  return {
    distanceKm: distance,
    litres,
    cost,
    costPerKm: distance > 0 ? cost / distance : 0,
    costPer100km: input.litresPer100km * input.pricePerLitre,
  };
}

/* ------------------------------------------------------------ savings goals */

export interface SavingsPlan {
  months: number;
  contributions: number;
  interest: number;
  finalBalance: number;
  reached: boolean;
}

const MAX_MONTHS = 1200;

/** Months to reach `target` with a fixed monthly deposit and monthly interest. */
export function monthsToGoal(input: {
  target: number;
  current: number;
  monthly: number;
  annualRatePercent: number;
}): SavingsPlan {
  const rate = input.annualRatePercent / 100 / 12;
  let balance = input.current;
  let contributions = 0;
  let months = 0;

  if (balance >= input.target) {
    return { months: 0, contributions: 0, interest: 0, finalBalance: balance, reached: true };
  }

  while (balance < input.target && months < MAX_MONTHS) {
    balance = balance * (1 + rate) + input.monthly;
    contributions += input.monthly;
    months += 1;
    if (input.monthly <= 0 && rate <= 0) break;
  }

  return {
    months,
    contributions,
    interest: balance - input.current - contributions,
    finalBalance: balance,
    reached: balance >= input.target,
  };
}

/** Deposit needed each month to hit `target` in exactly `months`. */
export function monthlyForGoal(input: {
  target: number;
  current: number;
  months: number;
  annualRatePercent: number;
}): { monthly: number; contributions: number; interest: number } {
  const months = Math.max(1, Math.floor(input.months));
  const rate = input.annualRatePercent / 100 / 12;
  const growth = Math.pow(1 + rate, months);
  const futureCurrent = input.current * growth;
  const remaining = input.target - futureCurrent;
  const monthly = rate === 0 ? remaining / months : (remaining * rate) / (growth - 1);
  const contributions = monthly * months;
  return { monthly, contributions, interest: Math.max(0, input.target - input.current - contributions) };
}

/* ------------------------------------------------------------- unit prices */

export type MeasureUnit = "g" | "kg" | "ml" | "l" | "count";

export interface UnitPriceItem {
  name: string;
  price: number;
  quantity: number;
  unit: MeasureUnit;
}

export interface UnitPriceRow {
  name: string;
  price: number;
  normalized: number;
  /** Base used for `normalized`: kg, litre, or item. */
  base: "kg" | "litre" | "item";
  quantityText: string;
  best: boolean;
}

const TO_BASE: Record<MeasureUnit, { factor: number; base: UnitPriceRow["base"] }> = {
  g: { factor: 0.001, base: "kg" },
  kg: { factor: 1, base: "kg" },
  ml: { factor: 0.001, base: "litre" },
  l: { factor: 1, base: "litre" },
  count: { factor: 1, base: "item" },
};

/**
 * Price per base unit, grouped by base so grams and millilitres are never
 * compared with each other. `best` marks the cheapest row inside its own base.
 */
export function compareUnitPrices(items: UnitPriceItem[]): UnitPriceRow[] {
  const rows: UnitPriceRow[] = items
    .filter((item) => Number.isFinite(item.price) && Number.isFinite(item.quantity) && item.quantity > 0)
    .map((item) => {
      const { factor, base } = TO_BASE[item.unit];
      const baseQuantity = item.quantity * factor;
      return {
        name: item.name,
        price: item.price,
        normalized: item.price / baseQuantity,
        base,
        quantityText: `${item.quantity}${item.unit}`,
        best: false,
      };
    });

  for (const base of ["kg", "litre", "item"] as const) {
    const group = rows.filter((row) => row.base === base);
    if (group.length < 2) continue;
    const cheapest = Math.min(...group.map((row) => row.normalized));
    for (const row of group) {
      if (Math.abs(row.normalized - cheapest) < 1e-9) row.best = true;
    }
  }
  return rows;
}

/** Percentage saved by buying the cheaper of two comparable unit prices. */
export function unitSavingPercent(expensive: number, cheap: number): number {
  if (expensive <= 0) return 0;
  return ((expensive - cheap) / expensive) * 100;
}
