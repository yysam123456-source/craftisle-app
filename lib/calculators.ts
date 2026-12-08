/**
 * Calculator formulas — finance, business and health. Pure functions.
 * Covers P1-7 (business metrics), P1-8 (financial calculators) and P2-12 (health).
 */

export interface CalcResult {
  label: string;
  value: number | string;
  unit?: string;
  hint?: string;
}

const num = (v: number | string, fallback = 0) => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
};

const fmt = (n: number, digits = 2) => Number.isFinite(n) ? n.toFixed(digits) : "—";

// ---------------------------------------------------------------------------
// P1-8 Financial calculators — overseas scenarios (mortgage / SIP / inflation)
// ---------------------------------------------------------------------------

/** Compound interest with periodic contributions. */
export function compoundInterest(principal: number, ratePct: number, years: number, contribution: number, perYear = 12): CalcResult[] {
  const r = ratePct / 100 / perYear;
  const n = years * perYear;
  const grownPrincipal = principal * Math.pow(1 + r, n);
  const grownContrib = r === 0 ? contribution * n : contribution * ((Math.pow(1 + r, n) - 1) / r);
  const total = grownPrincipal + grownContrib;
  const invested = principal + contribution * n;
  return [
    { label: "Future value", value: fmt(total), unit: "currency" },
    { label: "Total invested", value: fmt(invested), unit: "currency" },
    { label: "Interest earned", value: fmt(total - invested), unit: "currency" },
    { label: "Growth multiple", value: fmt(invested > 0 ? total / invested : 0), unit: "×" },
  ];
}

/** CAGR between two values. */
export function cagr(begin: number, end: number, years: number): CalcResult[] {
  const value = begin > 0 && years > 0 ? (Math.pow(end / begin, 1 / years) - 1) * 100 : 0;
  return [
    { label: "CAGR", value: fmt(value), unit: "%" },
    { label: "Total return", value: fmt(begin > 0 ? ((end - begin) / begin) * 100 : 0), unit: "%" },
  ];
}

/** Mortgage / amortized loan monthly payment. */
export function mortgage(principal: number, annualRatePct: number, years: number): CalcResult[] {
  const r = annualRatePct / 100 / 12;
  const n = years * 12;
  const payment = r === 0 ? principal / n : (principal * r) / (1 - Math.pow(1 + r, -n));
  const totalPaid = payment * n;
  return [
    { label: "Monthly payment", value: fmt(payment), unit: "currency" },
    { label: "Total paid", value: fmt(totalPaid), unit: "currency" },
    { label: "Total interest", value: fmt(totalPaid - principal), unit: "currency" },
    { label: "Payments", value: n, unit: "months" },
  ];
}

/** SIP (systematic investment plan) future value. */
export function sip(monthly: number, annualRatePct: number, years: number): CalcResult[] {
  return compoundInterest(0, annualRatePct, years, monthly, 12);
}

/** inflation-adjusted future value. */
export function inflation(present: number, ratePct: number, years: number): CalcResult[] {
  const future = present * Math.pow(1 + ratePct / 100, years);
  const purchasingPower = present / Math.pow(1 + ratePct / 100, years);
  return [
    { label: "Future cost", value: fmt(future), unit: "currency" },
    { label: "Present buying power needed", value: fmt(purchasingPower), unit: "currency" },
    { label: "Rule of 72 doubling", value: fmt(ratePct !== 0 ? 72 / ratePct : 0), unit: "years" },
  ];
}

/** EMI (same as mortgage, labelled for the overseas audience). */
export function emi(principal: number, annualRatePct: number, months: number): CalcResult[] {
  const r = annualRatePct / 100 / 12;
  const payment = r === 0 ? principal / months : (principal * r) / (1 - Math.pow(1 + r, -months));
  return [
    { label: "EMI", value: fmt(payment), unit: "currency" },
    { label: "Total payable", value: fmt(payment * months), unit: "currency" },
    { label: "Interest", value: fmt(payment * months - principal), unit: "currency" },
  ];
}

export function roi(gain: number, cost: number): CalcResult[] {
  return [
    { label: "ROI", value: fmt(cost !== 0 ? ((gain - cost) / cost) * 100 : 0), unit: "%" },
    { label: "Net profit", value: fmt(gain - cost), unit: "currency" },
  ];
}

// ---------------------------------------------------------------------------
// P1-7 Business metrics
// ---------------------------------------------------------------------------

export function grossMargin(revenue: number, cogs: number): CalcResult[] {
  const profit = revenue - cogs;
  return [
    { label: "Gross profit", value: fmt(profit), unit: "currency" },
    { label: "Gross margin", value: fmt(revenue !== 0 ? (profit / revenue) * 100 : 0), unit: "%" },
    { label: "Markup", value: fmt(cogs !== 0 ? (profit / cogs) * 100 : 0), unit: "%" },
  ];
}

export function breakEven(fixedCost: number, price: number, variableCost: number): CalcResult[] {
  const contribution = price - variableCost;
  return [
    { label: "Contribution / unit", value: fmt(contribution), unit: "currency" },
    { label: "Break-even units", value: contribution > 0 ? Math.ceil(fixedCost / contribution) : "n/a", unit: "units" },
    { label: "Break-even revenue", value: contribution > 0 ? fmt(Math.ceil(fixedCost / contribution) * price) : "n/a", unit: "currency" },
  ];
}

export function runway(cash: number, monthlyBurn: number): CalcResult[] {
  return [
    { label: "Runway", value: monthlyBurn > 0 ? fmt(cash / monthlyBurn, 1) : "∞", unit: "months" },
    { label: "Monthly burn", value: fmt(monthlyBurn), unit: "currency" },
  ];
}

export function hourlyRate(annualSalary: number, hoursPerWeek: number, weeks = 52): CalcResult[] {
  const hours = hoursPerWeek * weeks;
  return [
    { label: "Effective hourly rate", value: hours > 0 ? fmt(annualSalary / hours) : "—", unit: "currency/h" },
    { label: "Annual hours", value: hours, unit: "h" },
  ];
}

export function vatAdd(amount: number, ratePct: number): CalcResult[] {
  const tax = amount * ratePct / 100;
  return [
    { label: "Net", value: fmt(amount), unit: "currency" },
    { label: "VAT", value: fmt(tax), unit: "currency" },
    { label: "Gross", value: fmt(amount + tax), unit: "currency" },
  ];
}

export function vatRemove(gross: number, ratePct: number): CalcResult[] {
  const net = gross / (1 + ratePct / 100);
  return [
    { label: "Gross", value: fmt(gross), unit: "currency" },
    { label: "VAT included", value: fmt(gross - net), unit: "currency" },
    { label: "Net", value: fmt(net), unit: "currency" },
  ];
}

export function discount(original: number, percent: number): CalcResult[] {
  const saved = original * percent / 100;
  return [
    { label: "Final price", value: fmt(original - saved), unit: "currency" },
    { label: "You save", value: fmt(saved), unit: "currency" },
  ];
}

// ---------------------------------------------------------------------------
// P2-12 Health & life calculators
// ---------------------------------------------------------------------------

export function bmi(weightKg: number, heightCm: number): CalcResult[] {
  const m = heightCm / 100;
  const value = m > 0 ? weightKg / (m * m) : 0;
  const band = value < 18.5 ? "Underweight" : value < 25 ? "Normal" : value < 30 ? "Overweight" : "Obese";
  return [
    { label: "BMI", value: fmt(value, 1) },
    { label: "Category", value: band },
  ];
}

export function bmr(weightKg: number, heightCm: number, age: number, sex: "male" | "female"): CalcResult[] {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === "male" ? 5 : -161);
  return [
    { label: "BMR (Mifflin-St Jeor)", value: fmt(base, 0), unit: "kcal/day" },
    { label: "Sedentary TDEE", value: fmt(base * 1.2, 0), unit: "kcal/day" },
    { label: "Moderate TDEE", value: fmt(base * 1.55, 0), unit: "kcal/day" },
  ];
}

export function bodyFat(weightKg: number, waistCm: number, neckCm: number, heightCm: number, sex: "male" | "female"): CalcResult[] {
  const diff = neckCm - waistCm;
  const value = sex === "male"
    ? 495 / (1.032492 - 0.00028574 * (waistCm - neckCm) * 3.281 - 0.8107 * Math.log10(waistCm * 0.3937 - neckCm * 0.3937) + 0.0008842 * heightCm * 0.3937) - 450
    : 495 / (1.019295 - 0.00028574 * (waistCm + neckCm) * 3.281 + 0.0008842 * heightCm * 0.3937 - 0.8107 * Math.log10((waistCm + neckCm) * 0.3937)) - 450;
  return [
    { label: "Estimated body fat", value: fmt(Number.isFinite(value) && diff < 0 ? value : 0, 1), unit: "%", hint: "US Navy method — estimate only" },
  ];
}

export function tipSplit(bill: number, tipPct: number, people: number): CalcResult[] {
  const tip = bill * tipPct / 100;
  const total = bill + tip;
  return [
    { label: "Tip", value: fmt(tip), unit: "currency" },
    { label: "Total", value: fmt(total), unit: "currency" },
    { label: "Per person", value: people > 0 ? fmt(total / people) : "—", unit: "currency" },
  ];
}

export function fuelCost(distanceKm: number, consumptionL100km: number, pricePerL: number): CalcResult[] {
  const liters = distanceKm * consumptionL100km / 100;
  return [
    { label: "Fuel used", value: fmt(liters, 1), unit: "L" },
    { label: "Cost", value: fmt(liters * pricePerL), unit: "currency" },
    { label: "Cost / km", value: distanceKm > 0 ? fmt(liters * pricePerL / distanceKm) : "—", unit: "currency/km" },
  ];
}

export const FINANCIAL_CALCS = [
  { id: "compound", label: "Compound interest", fn: compoundInterest, fields: ["principal", "ratePct", "years", "contribution"] },
  { id: "cagr", label: "CAGR", fn: cagr, fields: ["begin", "end", "years"] },
  { id: "mortgage", label: "Mortgage", fn: mortgage, fields: ["principal", "annualRatePct", "years"] },
  { id: "sip", label: "SIP", fn: sip, fields: ["monthly", "annualRatePct", "years"] },
  { id: "inflation", label: "Inflation", fn: inflation, fields: ["present", "ratePct", "years"] },
  { id: "emi", label: "EMI", fn: emi, fields: ["principal", "annualRatePct", "months"] },
  { id: "roi", label: "ROI", fn: roi, fields: ["gain", "cost"] },
] as const;

export const BUSINESS_CALCS = [
  { id: "margin", label: "Gross margin", fn: grossMargin, fields: ["revenue", "cogs"] },
  { id: "breakeven", label: "Break-even", fn: breakEven, fields: ["fixedCost", "price", "variableCost"] },
  { id: "runway", label: "Runway", fn: runway, fields: ["cash", "monthlyBurn"] },
  { id: "hourly", label: "Effective hourly rate", fn: hourlyRate, fields: ["annualSalary", "hoursPerWeek"] },
  { id: "vat-add", label: "Add VAT", fn: vatAdd, fields: ["amount", "ratePct"] },
  { id: "vat-remove", label: "Remove VAT", fn: vatRemove, fields: ["gross", "ratePct"] },
  { id: "discount", label: "Discount", fn: discount, fields: ["original", "percent"] },
] as const;

export const HEALTH_CALCS = [
  { id: "bmi", label: "BMI", fn: bmi, fields: ["weightKg", "heightCm"] },
  { id: "bmr", label: "BMR / TDEE", fn: bmr, fields: ["weightKg", "heightCm", "age"], sex: true },
  { id: "bodyfat", label: "Body fat (Navy)", fn: bodyFat, fields: ["weightKg", "waistCm", "neckCm", "heightCm"], sex: true },
  { id: "tip", label: "Tip split", fn: tipSplit, fields: ["bill", "tipPct", "people"] },
  { id: "fuel", label: "Fuel cost", fn: fuelCost, fields: ["distanceKm", "consumptionL100km", "pricePerL"] },
] as const;
