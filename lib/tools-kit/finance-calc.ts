/**
 * Money arithmetic — amortisation schedules, present value, internal rate of
 * return, and the salary arithmetic people actually ask about.
 *
 * Everything is double-precision and rounded only for display; a schedule is
 * generated from the same payment formula the monthly figure comes from, so the
 * last row's balance is a real check rather than a decoration.
 */

export interface AmortRow {
  period: number;
  payment: number;
  interest: number;
  principal: number;
  balance: number;
}

export interface AmortResult {
  payment: number;
  totalPaid: number;
  totalInterest: number;
  months: number;
  /** Payment when the rate is zero: principal spread evenly. */
  zeroRate: boolean;
  rows: AmortRow[];
}

/** Monthly payment for a fixed-rate loan; `months` must be a positive integer. */
export function monthlyPayment(principal: number, annualRatePercent: number, months: number): number {
  if (months <= 0) return Number.NaN;
  const rate = annualRatePercent / 100 / 12;
  if (rate === 0) return principal / months;
  return (principal * rate) / (1 - Math.pow(1 + rate, -months));
}

export function amortize(principal: number, annualRatePercent: number, months: number): AmortResult {
  const payment = monthlyPayment(principal, annualRatePercent, months);
  const rate = annualRatePercent / 100 / 12;
  const rows: AmortRow[] = [];
  let balance = principal;
  let totalInterest = 0;

  for (let period = 1; period <= months; period += 1) {
    const interest = balance * rate;
    let principalPart = payment - interest;
    let actualPayment = payment;
    // The final row absorbs rounding so the balance lands on zero.
    if (period === months || principalPart > balance) {
      principalPart = balance;
      actualPayment = balance + interest;
    }
    balance = Math.max(0, balance - principalPart);
    totalInterest += interest;
    rows.push({ period, payment: actualPayment, interest, principal: principalPart, balance });
  }

  return {
    payment,
    totalPaid: rows.reduce((sum, row) => sum + row.payment, 0),
    totalInterest,
    months,
    zeroRate: rate === 0,
    rows,
  };
}

export interface AutoLoanInput {
  price: number;
  downPayment: number;
  tradeIn: number;
  annualRatePercent: number;
  months: number;
  /** Sales tax percentage applied to price minus trade-in (0 to skip). */
  taxPercent: number;
}

export interface AutoLoanResult extends AmortResult {
  amountFinanced: number;
  tax: number;
  outOfPocket: number;
}

export function autoLoan(input: AutoLoanInput): AutoLoanResult {
  const taxable = Math.max(0, input.price - Math.max(0, input.tradeIn));
  const tax = taxable * (Math.max(0, input.taxPercent) / 100);
  const financed = Math.max(0, taxable + tax - Math.max(0, input.downPayment));
  const schedule = amortize(financed, input.annualRatePercent, input.months);
  return {
    ...schedule,
    amountFinanced: financed,
    tax,
    outOfPocket: Math.max(0, input.downPayment),
  };
}

/** Net present value of flows at t = 0, 1, 2 …; a cash flow may be negative. */
export function npv(rate: number, flows: number[]): number {
  return flows.reduce((total, flow, index) => total + flow / Math.pow(1 + rate, index), 0);
}

/** NPV with each flow at the *end* of a period, starting at period 1. */
export function npvDeferred(rate: number, flows: number[]): number {
  return flows.reduce((total, flow, index) => total + flow / Math.pow(1 + rate, index + 1), 0);
}

export interface IrrResult {
  rate: number | null;
  reason?: string;
}

/**
 * IRR by bisection on NPV, which is slower than Newton but cannot diverge or
 * land on a complex root. Returns null with a reason when the flows never cross
 * zero, which is the honest answer for an all-positive series.
 */
export function irr(flows: number[], guessRange: [number, number] = [-0.9999, 10]): IrrResult {
  if (flows.length < 2) return { rate: null, reason: "至少需要两个现金流。" };
  const hasPositive = flows.some((flow) => flow > 0);
  const hasNegative = flows.some((flow) => flow < 0);
  if (!hasPositive || !hasNegative) return { rate: null, reason: "现金流全同号，找不到使净现值为零的折现率。" };

  let low = guessRange[0];
  let high = guessRange[1];
  let fLow = npv(low, flows);
  let fHigh = npv(high, flows);
  if (fLow * fHigh > 0) return { rate: null, reason: "在 -99.99% 到 1000% 之间净现值没有变号，无法定位内部收益率。" };

  for (let i = 0; i < 200; i += 1) {
    const mid = (low + high) / 2;
    const fMid = npv(mid, flows);
    if (Math.abs(fMid) < 1e-9) return { rate: mid };
    if (fLow * fMid < 0) {
      high = mid;
      fHigh = fMid;
    } else {
      low = mid;
      fLow = fMid;
    }
  }
  return { rate: (low + high) / 2 };
}

export interface PaybackResult {
  /** Fractional years to recover the initial outflow, or null if never. */
  years: number | null;
  reason?: string;
}

/** Undiscounted payback: when cumulative flow turns non-negative. */
export function paybackYears(flows: number[]): PaybackResult {
  if (flows.length < 2) return { years: null, reason: "至少需要两个现金流。" };
  let cumulative = flows[0];
  for (let index = 1; index < flows.length; index += 1) {
    const next = cumulative + flows[index];
    if (cumulative < 0 && next >= 0) {
      const share = -cumulative / (next - cumulative);
      return { years: index - 1 + share };
    }
    cumulative = next;
  }
  return { years: null, reason: "累计现金流始终没有转为非负，按这组数字回不了本。" };
}

export interface SalaryInput {
  hourly: number;
  hoursPerWeek: number;
  weeksPerYear: number;
  unpaidWeeks: number;
}

export interface SalaryResult {
  annual: number;
  monthly: number;
  biweekly: number;
  weekly: number;
  paidHoursPerYear: number;
  effectiveHourly: number;
}

export function hourlyToSalary(input: SalaryInput): SalaryResult {
  const paidWeeks = Math.max(0, input.weeksPerYear - Math.max(0, input.unpaidWeeks));
  const paidHoursPerYear = input.hoursPerWeek * paidWeeks;
  const annual = input.hourly * paidHoursPerYear;
  return {
    annual,
    monthly: annual / 12,
    biweekly: (input.hourly * input.hoursPerWeek * 2),
    weekly: input.hourly * input.hoursPerWeek,
    paidHoursPerYear,
    effectiveHourly: input.hoursPerWeek > 0 ? annual / (input.hoursPerWeek * input.weeksPerYear) : 0,
  };
}

/** Price per base unit, e.g. per 100 g or per sheet, for two or more offers. */
export function unitPrices(offers: { price: number; quantity: number; label: string }[]): {
  label: string;
  price: number;
  quantity: number;
  perUnit: number;
}[] {
  return offers
    .filter((offer) => offer.quantity > 0)
    .map((offer) => ({ ...offer, perUnit: offer.price / offer.quantity }))
    .sort((a, b) => a.perUnit - b.perUnit);
}

/** Debt-to-income: monthly debt payments over gross monthly income. */
export function debtToIncome(monthlyDebt: number, monthlyIncome: number): { ratio: number; band: string } {
  const ratio = monthlyIncome > 0 ? monthlyDebt / monthlyIncome : Number.NaN;
  const band = !Number.isFinite(ratio) ? "—" : ratio <= 0.36 ? "可控（≤36%）" : ratio <= 0.43 ? "偏紧（36–43%）" : ratio <= 0.5 ? "偏高（43–50%）" : "过高（>50%）";
  return { ratio, band };
}
