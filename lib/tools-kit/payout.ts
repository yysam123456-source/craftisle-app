/** Payout reconciliation and debt-service ratios for the payments calculators. */

export type PayoutRow = { label: string; amount: number; fee: number; net: number; currency: string };

export type PayoutSummary = {
  count: number;
  gross: number;
  fees: number;
  net: number;
  payout: number;
  delta: number;
  balanced: boolean;
  currencies: string[];
  averageFeePercent: number;
};

const NUMBER = /-?\d+(?:\.\d+)?/;

function toNumber(text: string | undefined): number {
  if (!text) return 0;
  const cleaned = text.replace(/[,\s]/g, "").replace(/^\((.*)\)$/, "-$1");
  const match = NUMBER.exec(cleaned);
  return match ? Number(match[0]) : 0;
}

/** Split a CSV line, honouring double quotes and doubled quotes inside them. */
export function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (quoted) {
      if (char === '"' && line[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      cells.push(cell.trim());
      cell = "";
    } else cell += char;
  }
  cells.push(cell.trim());
  return cells;
}

/** Read a Stripe-style balance transaction export: amount, fee, net and currency columns are matched by header name. */
export function parsePayoutCsv(text: string): { rows: PayoutRow[]; issues: string[] } {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
  if (!lines.length) return { rows: [], issues: ["没有找到任何行。"] };
  const header = splitCsvLine(lines[0]).map((cell) => cell.toLowerCase());
  const find = (names: string[]) => header.findIndex((cell) => names.some((name) => cell.includes(name)));
  const amountAt = find(["amount"]);
  const feeAt = find(["fee"]);
  const netAt = find(["net"]);
  const currencyAt = find(["currency"]);
  const labelAt = find(["description", "id", "type"]);
  const issues: string[] = [];
  if (amountAt < 0) issues.push("表头里找不到 amount 列。");
  const rows: PayoutRow[] = [];
  for (const line of lines.slice(1)) {
    const cells = splitCsvLine(line);
    const amount = toNumber(cells[amountAt]);
    const fee = feeAt >= 0 ? toNumber(cells[feeAt]) : 0;
    const net = netAt >= 0 ? toNumber(cells[netAt]) : amount - fee;
    rows.push({
      label: labelAt >= 0 ? cells[labelAt] ?? "" : "",
      amount,
      fee,
      net,
      currency: currencyAt >= 0 ? (cells[currencyAt] ?? "").toUpperCase() : "",
    });
  }
  return { rows, issues };
}

export function reconcilePayout(rows: PayoutRow[], payout: number): PayoutSummary {
  const gross = rows.reduce((sum, row) => sum + row.amount, 0);
  const fees = rows.reduce((sum, row) => sum + row.fee, 0);
  const net = rows.reduce((sum, row) => sum + row.net, 0);
  const delta = Math.round((payout - net) * 100) / 100;
  return {
    count: rows.length,
    gross: Math.round(gross * 100) / 100,
    fees: Math.round(fees * 100) / 100,
    net: Math.round(net * 100) / 100,
    payout: Math.round(payout * 100) / 100,
    delta,
    balanced: Math.abs(delta) < 0.015,
    currencies: [...new Set(rows.map((row) => row.currency).filter(Boolean))].sort(),
    averageFeePercent: gross > 0 ? Math.round((fees / gross) * 10_000) / 100 : 0,
  };
}

export type Band = { label: string; tone: "ok" | "watch" | "risk" };

/** Front-end (housing only) and back-end (all debt) ratios against gross monthly income. */
export function dtiBreakdown(housing: number, otherDebt: number, grossMonthly: number): {
  frontEnd: number;
  backEnd: number;
  remaining: number;
  band: Band;
} {
  const income = grossMonthly > 0 ? grossMonthly : 0;
  const frontEnd = income ? Math.round((housing / income) * 10_000) / 100 : 0;
  const backEnd = income ? Math.round(((housing + otherDebt) / income) * 10_000) / 100 : 0;
  const remaining = Math.round((income - housing - otherDebt) * 100) / 100;
  const band: Band =
    backEnd <= 36
      ? { label: "稳健", tone: "ok" }
      : backEnd <= 43
        ? { label: "偏紧", tone: "watch" }
        : { label: "偏高", tone: "risk" };
  return { frontEnd, backEnd, remaining, band };
}
