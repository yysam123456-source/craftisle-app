/**
 * Group money and investment arithmetic — settling shared expenses, ranking
 * debt payoff strategies, share-sale profit after fees and tax, and rental
 * yield with vacancy and financing.
 *
 * The settling and payoff functions return the *order* as well as the totals,
 * because "lowest interest" and "fastest first win" produce different orders
 * and the difference is the whole reason to ask.
 */

/* ----------------------------------------------------------- group expenses */

export interface GroupExpense {
  payer: string;
  amount: number;
  /** Everyone who shares this expense, payer included. */
  participants: string[];
}

export interface Transfer {
  from: string;
  to: string;
  amount: number;
}

export interface GroupSettlement {
  total: number;
  paid: Record<string, number>;
  owed: Record<string, number>;
  /** paid − owed; positive means the group owes them. */
  balances: Record<string, number>;
  transfers: Transfer[];
}

export function settleGroup(members: string[], expenses: GroupExpense[]): GroupSettlement {
  const paid: Record<string, number> = {};
  const owed: Record<string, number> = {};
  for (const member of members) {
    paid[member] = 0;
    owed[member] = 0;
  }

  for (const expense of expenses) {
    if (!Number.isFinite(expense.amount) || expense.amount <= 0) continue;
    const sharers = expense.participants.filter((name) => members.includes(name));
    if (!sharers.length) continue;
    if (paid[expense.payer] === undefined) paid[expense.payer] = 0;
    paid[expense.payer] += expense.amount;
    const share = expense.amount / sharers.length;
    for (const name of sharers) owed[name] += share;
  }

  const balances: Record<string, number> = {};
  for (const member of members) balances[member] = paid[member] - owed[member];

  const creditors = members
    .filter((member) => balances[member] > 0.005)
    .map((member) => ({ name: member, amount: balances[member] }))
    .sort((a, b) => b.amount - a.amount);
  const debtors = members
    .filter((member) => balances[member] < -0.005)
    .map((member) => ({ name: member, amount: -balances[member] }))
    .sort((a, b) => b.amount - a.amount);

  const transfers: Transfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].amount, creditors[j].amount);
    if (amount > 0.005) {
      transfers.push({ from: debtors[i].name, to: creditors[j].name, amount: Math.round(amount * 100) / 100 });
    }
    debtors[i].amount -= amount;
    creditors[j].amount -= amount;
    if (debtors[i].amount <= 0.005) i += 1;
    if (creditors[j].amount <= 0.005) j += 1;
  }

  return {
    total: Object.values(paid).reduce((sum, value) => sum + value, 0),
    paid,
    owed,
    balances,
    transfers,
  };
}

/* -------------------------------------------------------------- debt payoff */

export interface Debt {
  name: string;
  balance: number;
  annualRatePercent: number;
  minPayment: number;
}

export interface DebtPlan {
  strategy: "avalanche" | "snowball";
  months: number;
  totalInterest: number;
  order: string[];
  feasible: boolean;
}

/**
 * Simulates month by month. `avalanche` sends the extra to the highest rate,
 * `snowball` to the smallest balance; both roll freed minimums forward.
 */
export function debtPayoffPlan(debts: Debt[], extraPerMonth: number, strategy: "avalanche" | "snowball"): DebtPlan {
  const working = debts
    .filter((debt) => debt.balance > 0)
    .map((debt) => ({ ...debt, balance: debt.balance }));
  const order: string[] = [];
  let months = 0;
  let totalInterest = 0;

  while (working.some((debt) => debt.balance > 0.005) && months < 1200) {
    months += 1;
    let pool = Math.max(0, extraPerMonth);

    // Accrue interest, then pay the minimum on everything still open.
    for (const debt of working) {
      if (debt.balance <= 0) continue;
      const charge = (debt.balance * debt.annualRatePercent) / 100 / 12;
      debt.balance += charge;
      totalInterest += charge;
      const minimum = Math.min(debt.minPayment, debt.balance);
      debt.balance -= minimum;
      pool += Math.max(0, debt.minPayment - minimum);
    }

    // Direct the pool at the target debt until it is empty.
    while (pool > 0.005) {
      const open = working.filter((debt) => debt.balance > 0.005);
      if (!open.length) break;
      const target =
        strategy === "avalanche"
          ? open.reduce((a, b) => (a.annualRatePercent >= b.annualRatePercent ? a : b))
          : open.reduce((a, b) => (a.balance <= b.balance ? a : b));
      if (!order.includes(target.name)) order.push(target.name);
      const pay = Math.min(pool, target.balance);
      target.balance -= pay;
      pool -= pay;
    }
  }

  return {
    strategy,
    months,
    totalInterest,
    order,
    feasible: working.every((debt) => debt.balance <= 0.005),
  };
}

/* ------------------------------------------------------------ stock profit */

export interface StockProfit {
  cost: number;
  proceeds: number;
  grossProfit: number;
  tax: number;
  netProfit: number;
  roiPercent: number;
  breakEvenPrice: number;
  dividendIncome: number;
}

export function stockProfit(input: {
  buyPrice: number;
  sellPrice: number;
  shares: number;
  buyFee?: number;
  sellFee?: number;
  dividendPerShare?: number;
  taxPercent?: number;
}): StockProfit {
  const shares = input.shares;
  const buyFee = input.buyFee ?? 0;
  const sellFee = input.sellFee ?? 0;
  const dividend = (input.dividendPerShare ?? 0) * shares;
  const taxRate = (input.taxPercent ?? 0) / 100;

  const cost = input.buyPrice * shares + buyFee;
  const proceeds = input.sellPrice * shares - sellFee;
  const grossProfit = proceeds - cost + dividend;
  // Dividends are taxed as income in most regimes; the gain only when positive.
  const taxableGain = Math.max(0, proceeds - cost);
  const tax = taxableGain * taxRate + dividend * taxRate;
  const netProfit = grossProfit - tax;

  return {
    cost,
    proceeds,
    grossProfit,
    tax,
    netProfit,
    roiPercent: cost > 0 ? (netProfit / cost) * 100 : 0,
    breakEvenPrice: shares > 0 ? (cost + sellFee) / shares : 0,
    dividendIncome: dividend,
  };
}

/* ------------------------------------------------------------ rental yield */

export interface RentalYield {
  grossRent: number;
  effectiveRent: number;
  netIncome: number;
  grossYield: number;
  netYield: number;
  monthlyCashFlow: number;
  annualCashFlow: number;
}

export function rentalYield(input: {
  price: number;
  monthlyRent: number;
  annualCosts: number;
  vacancyWeeks: number;
  loanPaymentMonthly?: number;
}): RentalYield {
  const grossRent = input.monthlyRent * 12;
  const occupiedShare = Math.max(0, 1 - Math.max(0, Math.min(52, input.vacancyWeeks)) / 52);
  const effectiveRent = grossRent * occupiedShare;
  const netIncome = effectiveRent - input.annualCosts;
  const monthlyCashFlow = effectiveRent / 12 - input.annualCosts / 12 - (input.loanPaymentMonthly ?? 0);

  return {
    grossRent,
    effectiveRent,
    netIncome,
    grossYield: input.price > 0 ? (grossRent / input.price) * 100 : 0,
    netYield: input.price > 0 ? (netIncome / input.price) * 100 : 0,
    monthlyCashFlow,
    annualCashFlow: monthlyCashFlow * 12,
  };
}
