import { describe, expect, it } from "vitest";
import { dtiBreakdown, parsePayoutCsv, reconcilePayout, splitCsvLine } from "../payout";

describe("splitCsvLine", () => {
  it("keeps quoted commas", () => {
    expect(splitCsvLine('a,"b,c",d')).toEqual(["a", "b,c", "d"]);
  });

  it("unescapes doubled quotes", () => {
    expect(splitCsvLine('"say ""hi""",2')).toEqual(['say "hi"', "2"]);
  });
});

describe("parsePayoutCsv", () => {
  const csv = [
    "id,description,amount,fee,net,currency",
    "txn_1,Purchase,1000,-29,971,usd",
    "txn_2,Purchase,250.5,-9.77,240.73,usd",
    'txn_3,"Refund, partial",-120,0,-120,usd',
  ].join("\n");

  it("reads the columns by header name", () => {
    const { rows, issues } = parsePayoutCsv(csv);
    expect(issues).toEqual([]);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ amount: 1000, fee: -29, net: 971, currency: "USD" });
    expect(rows[2].amount).toBe(-120);
  });

  it("flags a missing amount column", () => {
    const { issues } = parsePayoutCsv("label,total\nx,1");
    expect(issues[0]).toContain("amount");
  });

  it("reconciles against the payout total", () => {
    const { rows } = parsePayoutCsv(csv);
    const summary = reconcilePayout(rows, 1091.73);
    expect(summary.count).toBe(3);
    expect(summary.gross).toBeCloseTo(1130.5, 2);
    expect(summary.fees).toBeCloseTo(-38.77, 2);
    expect(summary.net).toBeCloseTo(1091.73, 2);
    expect(summary.balanced).toBe(true);
    expect(summary.currencies).toEqual(["USD"]);
  });

  it("reports a shortfall", () => {
    const { rows } = parsePayoutCsv(csv);
    const summary = reconcilePayout(rows, 1000);
    expect(summary.balanced).toBe(false);
    expect(summary.delta).toBeCloseTo(-91.73, 2);
  });
});

describe("dtiBreakdown", () => {
  it("splits housing from total debt", () => {
    const result = dtiBreakdown(2000, 500, 8000);
    expect(result.frontEnd).toBe(25);
    expect(result.backEnd).toBeCloseTo(31.25, 2);
    expect(result.remaining).toBe(5500);
    expect(result.band.tone).toBe("ok");
  });

  it("bands a tight budget", () => {
    expect(dtiBreakdown(2400, 500, 7000).band.tone).toBe("watch");
    expect(dtiBreakdown(3000, 1200, 6000).band.tone).toBe("risk");
  });

  it("survives zero income", () => {
    const result = dtiBreakdown(1000, 100, 0);
    expect(result.frontEnd).toBe(0);
    expect(result.band.tone).toBe("ok");
  });
});
