import { describe, expect, it } from "vitest";

import {
  erf,
  histogramBins,
  linearRegression,
  mean,
  median,
  normalCdf,
  percentileRank,
  quantile,
  sampleSize,
  stdev,
  summarize,
  twoProportionZTest,
  binomialPmf,
  binomialCdf,
  poissonPmf,
  zCritical,
} from "../math-stats";
import {
  bigIntSummary,
  chineseFinancialUppercase,
  combinations,
  countSigFigs,
  factorize,
  factorial,
  fractionFromText,
  fractionOp,
  fractionToDecimal,
  gcd,
  isPrime,
  lcm,
  longDivisionSteps,
  mixedFromImproper,
  parseScientific,
  permutations,
  roundToSigFigs,
  toScientific,
} from "../math-number";
import { AREA_SHAPES, VOLUME_SHAPES, lineFromPoints, solveRightTriangle, solveTriangle } from "../math-geometry";
import { determinant, inverse, matrixMul, parseMatrix, rref, solveLinearSystem } from "../math-linear";
import {
  bmrReport,
  coffeeRatio,
  concreteVolume,
  finalGrade,
  fuelEconomy,
  heartRateZones,
  mifflinStJeor,
  paintNeeded,
  scaleRecipe,
  speedDistanceTime,
} from "../math-rate";
import { buildTable, classify, evalAst, parseBoolean, renderTable } from "../logic-truth-table";
import { EQUATION_TEMPLATES, latexToMathml } from "../latex";
import { createRng, hashSeed } from "../rng";

const ok = <T,>(result: { ok: true; value: T } | { ok: false; issues: { message: string }[] }): T => {
  if (!result.ok) throw new Error(result.issues[0].message);
  return result.value;
};

describe("math-stats: descriptives", () => {
  it("computes mean, median and quantiles like Excel QUARTILE.INC", () => {
    const data = [1, 2, 3, 4, 5];
    expect(mean(data)).toBe(3);
    expect(median(data)).toBe(3);
    expect(quantile(data, 0.25)).toBe(2);
    expect(quantile(data, 0.75)).toBe(4);
    // R type 7 on [1..10]: Q1 = 1 + 8.25 * 0.25 = 3.25, Q3 = 7.75
    const ten = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    expect(quantile(ten, 0.25)).toBeCloseTo(3.25, 10);
    expect(quantile(ten, 0.75)).toBeCloseTo(7.75, 10);
  });

  it("uses the sample divisor by default", () => {
    const data = [2, 4, 4, 4, 5, 5, 7, 9];
    expect(stdev(data)).toBeCloseTo(2.13809, 4);
    expect(stdev(data, false)).toBeCloseTo(2, 10);
  });

  it("summary finds fences and outliers", () => {
    const summary = summarize([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 100]);
    expect(summary.n).toBe(11);
    expect(summary.outliers).toEqual([100]);
    expect(summary.whiskerHigh).toBe(10);
    expect(summary.lowerFence).toBeLessThan(summary.q1);
  });

  it("percentile rank uses the (below + half equal) rule", () => {
    expect(percentileRank([1, 2, 3, 4, 5], 3)).toBeCloseTo(50, 10);
    expect(percentileRank([1, 2, 3, 4, 5], 1)).toBeCloseTo(10, 10);
    expect(percentileRank([1, 2, 3, 4, 5], 5)).toBeCloseTo(90, 10);
  });
});

describe("math-stats: histograms", () => {
  it("puts the maximum in the last bin and keeps counts = n", () => {
    const bins = histogramBins([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5);
    expect(bins.bins).toHaveLength(5);
    expect(bins.bins.reduce((sum, bin) => sum + bin.count, 0)).toBe(10);
    expect(bins.bins[4].count).toBe(2); // 9 and 10
  });

  it("collapses a single-value data set into one bin", () => {
    const bins = histogramBins([4, 4, 4]);
    expect(bins.bins).toHaveLength(1);
    expect(bins.bins[0].count).toBe(3);
  });
});

describe("math-stats: probability", () => {
  it("erf and normalCdf match known values", () => {
    expect(erf(0)).toBe(0);
    expect(erf(1)).toBeCloseTo(0.8427008, 6);
    expect(normalCdf(0)).toBeCloseTo(0.5, 10);
    expect(normalCdf(1.959964)).toBeCloseTo(0.975, 5);
  });

  it("binomial stays finite for large n", () => {
    const p = binomialPmf(1000, 500, 0.5);
    expect(Number.isFinite(p)).toBe(true);
    expect(p).toBeCloseTo(0.025225, 4);
    expect(binomialCdf(10, 0, 0.5)).toBeCloseTo(1 / 1024, 10);
    expect(binomialCdf(1000, 1000, 0.5)).toBe(1);
  });

  it("poisson matches a hand calculation", () => {
    // P(X=2 | lambda=3) = e^-3 * 9 / 2 = 0.2240418
    expect(poissonPmf(3, 2)).toBeCloseTo(0.2240418, 6);
  });

  it("zCritical returns the textbook values", () => {
    expect(zCritical(0.9)).toBeCloseTo(1.644854, 5);
    expect(zCritical(0.95)).toBeCloseTo(1.959964, 5);
    expect(zCritical(0.99)).toBeCloseTo(2.575829, 5);
  });
});

describe("math-stats: inference", () => {
  it("two-proportion z-test reproduces the published example", () => {
    // 100/1000 vs 130/1000 -> z ~ 2.10, two-sided p ~ 0.036
    const result = ok(twoProportionZTest({ aN: 1000, aConv: 100, bN: 1000, bConv: 130 }));
    expect(result.pA).toBeCloseTo(0.1, 10);
    expect(result.pB).toBeCloseTo(0.13, 10);
    expect(result.pooled).toBeCloseTo(0.115, 10);
    expect(result.z).toBeCloseTo(2.1026, 3);
    expect(result.pValue).toBeGreaterThan(0.03);
    expect(result.pValue).toBeLessThan(0.04);
    expect(result.significant).toBe(true);
    expect(result.lift).toBeCloseTo(0.3, 6);
  });

  it("rejects impossible inputs instead of returning nonsense", () => {
    expect(twoProportionZTest({ aN: 100, aConv: 200, bN: 100, bConv: 10 }).ok).toBe(false);
    expect(twoProportionZTest({ aN: 0, aConv: 0, bN: 100, bConv: 10 }).ok).toBe(false);
  });

  it("linear regression fits y = 2x + 1 exactly", () => {
    const result = ok(
      linearRegression([
        { x: 0, y: 1 },
        { x: 1, y: 3 },
        { x: 2, y: 5 },
        { x: 3, y: 7 },
      ])
    );
    expect(result.slope).toBeCloseTo(2, 10);
    expect(result.intercept).toBeCloseTo(1, 10);
    expect(result.r2).toBeCloseTo(1, 10);
    expect(result.n).toBe(4);
  });

  it("linear regression refuses vertical data", () => {
    const result = linearRegression([
      { x: 1, y: 2 },
      { x: 1, y: 5 },
    ]);
    expect(result.ok).toBe(false);
  });

  it("sample size matches Cochran with and without a population", () => {
    const base = ok(sampleSize({ confidence: 0.95, marginPct: 5 }));
    expect(base.n).toBe(385); // classic 384.16 -> 385
    const small = ok(sampleSize({ confidence: 0.95, marginPct: 5, population: 1000 }));
    expect(small.n).toBe(278);
    expect(small.corrected).toBe(true);
  });
});

describe("math-number: integers", () => {
  it("gcd and lcm", () => {
    expect(gcd(48, 18)).toBe(6);
    expect(lcm(4, 6)).toBe(12);
    expect(lcm(0, 5)).toBe(0);
    expect(lcm(1e9, 1e9 + 1)).toBeNull();
  });

  it("factorize(360) = 2^3 * 3^2 * 5", () => {
    expect(factorize(360)).toEqual([
      { p: 2, e: 3 },
      { p: 3, e: 2 },
      { p: 5, e: 1 },
    ]);
    expect(factorize(97)).toEqual([{ p: 97, e: 1 }]);
    expect(factorize(1)).toEqual([]);
    expect(factorize(2e12)).toBeNull();
  });

  it("primality", () => {
    expect(isPrime(2)).toBe(true);
    expect(isPrime(1)).toBe(false);
    expect(isPrime(104729)).toBe(true);
    expect(isPrime(104730)).toBe(false);
  });

  it("factorial, permutations and combinations are exact", () => {
    expect(factorial(10)).toBe(3628800n);
    expect(permutations(5, 2)).toBe(20n);
    expect(combinations(5, 2)).toBe(10n);
    expect(combinations(52, 5)).toBe(2598960n);
    expect(combinations(10, 0)).toBe(1n);
    const big = combinations(100, 50);
    expect(big).not.toBeNull();
    expect(bigIntSummary(big as bigint).digits).toBe(30);
    expect(permutations(3, 5)).toBeNull();
  });
});

describe("math-number: fractions", () => {
  it("parses decimals, fractions and mixed numbers", () => {
    expect(ok(fractionFromText("1.25"))).toEqual({ n: 5n, d: 4n });
    expect(ok(fractionFromText("2 1/2"))).toEqual({ n: 5n, d: 2n });
    expect(ok(fractionFromText("3/4"))).toEqual({ n: 3n, d: 4n });
    expect(fractionFromText("3/0").ok).toBe(false);
  });

  it("applies a negative mixed number's sign exactly once", () => {
    // Regression: BigInt("-2") is already -2, so multiplying by a separate sign
    // as well turned "-2 1/2" into +3/2.
    expect(ok(fractionFromText("-2 1/2"))).toEqual({ n: -5n, d: 2n });
    expect(ok(fractionFromText("-3 3/4"))).toEqual({ n: -15n, d: 4n });
    expect(ok(fractionFromText("-2 0/3"))).toEqual({ n: -2n, d: 1n });
    // The leading minus belongs to the whole mixed number, so "-0 1/2" is -1/2
    // and "0 1/2" is +1/2 — the same rule, applied consistently.
    expect(ok(fractionFromText("-0 1/2"))).toEqual({ n: -1n, d: 2n });
    expect(ok(fractionFromText("0 1/2"))).toEqual({ n: 1n, d: 2n });
    expect(ok(fractionFromText("-1 1/1"))).toEqual({ n: -2n, d: 1n });
  });

  it("1/3 + 1/6 = 1/2 exactly", () => {
    const sum = fractionOp({ n: 1n, d: 3n }, { n: 1n, d: 6n }, "+");
    expect(sum).toEqual({ n: 1n, d: 2n });
    expect(fractionOp({ n: 1n, d: 2n }, { n: 1n, d: 4n }, "/")).toEqual({ n: 2n, d: 1n });
    expect(fractionOp({ n: 1n, d: 2n }, { n: 0n, d: 1n }, "/")).toEqual({ n: 1n, d: 0n });
  });

  it("mixed numbers and decimal expansion", () => {
    expect(mixedFromImproper({ n: 7n, d: 4n })).toEqual({ whole: 1n, n: 3n, d: 4n });
    expect(fractionToDecimal({ n: 1n, d: 3n }, 5)).toBe("0.33333");
    expect(fractionToDecimal({ n: 9n, d: 3n })).toBe("3");
  });
});

describe("math-number: significant figures and scientific notation", () => {
  it("counts significant figures with the documented trailing-zero rule", () => {
    expect(countSigFigs("123")).toBe(3);
    expect(countSigFigs("100")).toBe(1);
    expect(countSigFigs("100.0")).toBe(4);
    expect(countSigFigs("0.00450")).toBe(3);
    expect(countSigFigs("1.2300")).toBe(5);
    expect(countSigFigs("-0.5")).toBe(1);
  });

  it("rounds to significant figures keeping trailing zeros", () => {
    expect(roundToSigFigs("123.456", 4)).toBe("123.5");
    expect(roundToSigFigs("0.00450", 2)).toBe("0.0045");
    expect(roundToSigFigs("999.9", 3)).toBe("1000");
    expect(roundToSigFigs("100.0", 4)).toBe("100.0");
  });

  it("converts to and from scientific notation without float surprises", () => {
    const form = toScientific(602000000000000000000000, 3);
    expect(form.mantissa).toBe("6.02");
    expect(form.exponent).toBe(23);
    expect(form.display).toBe("6.02 × 10^23");
    expect(form.eNotation).toBe("6.02e+23");
    const parsed = ok(parseScientific("6.02e+23"));
    expect(parsed.exponent).toBe(23);
    expect(parsed.mantissa).toBe("6.02");
    expect(parseScientific("abc").ok).toBe(false);
  });
});

describe("math-number: Chinese financial uppercase", () => {
  it("handles the documented cases", () => {
    expect(ok(chineseFinancialUppercase("0.5"))).toBe("伍角");
    expect(ok(chineseFinancialUppercase("1005"))).toBe("壹仟零伍元整");
    expect(ok(chineseFinancialUppercase("1,234,567.89"))).toBe("壹佰贰拾叁万肆仟伍佰陆拾柒元捌角玖分");
  });

  it("applies the 零 and 整 rules", () => {
    expect(ok(chineseFinancialUppercase("100000005"))).toBe("壹亿零伍元整");
    expect(ok(chineseFinancialUppercase("10005"))).toBe("壹万零伍元整");
    expect(ok(chineseFinancialUppercase("1.05"))).toBe("壹元零伍分");
    expect(ok(chineseFinancialUppercase("20"))).toBe("贰拾元整");
  });

  it("rejects out-of-range and malformed amounts", () => {
    expect(chineseFinancialUppercase("0").ok).toBe(false);
    expect(chineseFinancialUppercase("12.345").ok).toBe(false);
    expect(chineseFinancialUppercase("abc").ok).toBe(false);
    expect(chineseFinancialUppercase("1000000000000").ok).toBe(false);
  });
});

describe("math-number: long division", () => {
  it("1000 / 7 gives 142 with remainder 6", () => {
    const result = ok(longDivisionSteps(1000n, 7n));
    expect(result.quotient).toBe(142n);
    expect(result.remainder).toBe(6n);
    expect(result.exact).toBe(false);
    expect(result.steps).toHaveLength(4);
    expect(result.steps.map((step) => step.quotientDigit)).toEqual([0n, 1n, 4n, 2n]);
    // 1000/7 = 142.857142… — the decimal part starts from the remainder 6.
    expect(result.decimal.startsWith("857142")).toBe(true);
  });

  it("handles an exact division and refuses zero", () => {
    const exact = ok(longDivisionSteps(100n, 4n));
    expect(exact.quotient).toBe(25n);
    expect(exact.remainder).toBe(0n);
    expect(exact.exact).toBe(true);
    expect(longDivisionSteps(10n, 0n).ok).toBe(false);
  });
});

describe("math-geometry: shapes", () => {
  const shape = (list: typeof AREA_SHAPES, id: string) => {
    const found = list.find((entry) => entry.id === id);
    if (!found) throw new Error(`missing shape ${id}`);
    return found;
  };

  it("area formulas", () => {
    const triangle = ok(shape(AREA_SHAPES, "triangle").compute({ b: "10", h: "6" }));
    expect(triangle[0].value).toBe("30");
    const circle = ok(shape(AREA_SHAPES, "circle").compute({ r: "2" }));
    expect(Number(circle[0].value)).toBeCloseTo(12.5664, 3);
    const trapezoid = ok(shape(AREA_SHAPES, "trapezoid").compute({ a: "6", b: "10", h: "5" }));
    expect(trapezoid[0].value).toBe("40");
  });

  it("volume formulas", () => {
    const cube = ok(shape(VOLUME_SHAPES, "cube").compute({ s: "3" }));
    expect(cube[0].value).toBe("27");
    const sphere = ok(shape(VOLUME_SHAPES, "sphere").compute({ r: "3" }));
    expect(Number(sphere[0].value)).toBeCloseTo(113.0973, 3);
    const cylinder = ok(shape(VOLUME_SHAPES, "cylinder").compute({ r: "3", h: "10" }));
    expect(Number(cylinder[0].value)).toBeCloseTo(282.7433, 3);
  });

  it("missing input fails readably", () => {
    expect(shape(AREA_SHAPES, "rectangle").compute({ w: "5" }).ok).toBe(false);
  });
});

describe("math-geometry: triangles", () => {
  it("SSS on a 3-4-5 triangle", () => {
    const result = ok(solveTriangle({ mode: "SSS", a: 3, b: 4, c: 5 }));
    expect(result.solutions).toHaveLength(1);
    const solution = result.solutions[0];
    expect(solution.C).toBeCloseTo(90, 6);
    expect(solution.area).toBeCloseTo(6, 6);
    expect(solution.perimeter).toBeCloseTo(12, 6);
  });

  it("SAS on two sides and the included angle", () => {
    const result = ok(solveTriangle({ mode: "SAS", a: 5, b: 7, C: 60 }));
    expect(result.solutions[0].c).toBeCloseTo(Math.sqrt(25 + 49 - 70 * 0.5), 6);
  });

  it("ASA and AAS", () => {
    const asa = ok(solveTriangle({ mode: "ASA", A: 60, B: 60, c: 10 }));
    expect(asa.solutions[0].a).toBeCloseTo(10, 6);
    const aas = ok(solveTriangle({ mode: "AAS", A: 30, B: 60, a: 5 }));
    expect(aas.solutions[0].C).toBeCloseTo(90, 6);
    expect(aas.solutions[0].c).toBeCloseTo(10, 6);
  });

  it("SSA returns two solutions when the data is ambiguous", () => {
    // a = 12, b = 15, A = 30 degrees: b*sinA = 7.5 <= 12 < 15 -> two triangles
    const result = ok(solveTriangle({ mode: "SSA", a: 12, b: 15, A: 30 }));
    expect(result.solutions).toHaveLength(2);
    const angles = result.solutions.map((solution) => solution.B).sort((x, y) => x - y);
    expect(angles[0]).toBeCloseTo(38.6822, 3);
    expect(angles[1]).toBeCloseTo(141.3178, 3);
  });

  it("SSA reports no solution when the side is too short", () => {
    const result = solveTriangle({ mode: "SSA", a: 5, b: 15, A: 30 });
    expect(result.ok).toBe(false);
  });

  it("rejects a violated triangle inequality", () => {
   expect(solveTriangle({ mode: "SSS", a: 1, b: 2, c: 10 }).ok).toBe(false);
  });
});

describe("math-geometry: right triangles and lines", () => {
  it("solves from both legs", () => {
    const result = ok(solveRightTriangle({ mode: "legs", a: 3, b: 4 }));
    expect(result.c).toBeCloseTo(5, 10);
    expect(result.area).toBeCloseTo(6, 10);
  });

  it("solves from a leg and the hypotenuse", () => {
    const result = ok(solveRightTriangle({ mode: "leg-hyp", a: 6, c: 10 }));
    expect(result.b).toBeCloseTo(8, 10);
    expect(result.A).toBeCloseTo(36.8699, 3);
  });

  it("solves from a leg and an angle", () => {
    const result = ok(solveRightTriangle({ mode: "leg-angle", a: 5, A: 30 }));
    expect(result.c).toBeCloseTo(10, 6);
    expect(result.b).toBeCloseTo(8.6603, 4);
  });

  it("rejects a hypotenuse shorter than a leg", () => {
    expect(solveRightTriangle({ mode: "leg-hyp", a: 10, c: 6 }).ok).toBe(false);
  });

  it("lineFromPoints gives slope, angle and equations", () => {
    const line = ok(lineFromPoints(0, 1, 2, 5));
    expect(line.slope).toBeCloseTo(2, 10);
    expect(line.intercept).toBeCloseTo(1, 10);
    expect(line.distance).toBeCloseTo(Math.sqrt(20), 10);
    expect(line.equations.slopeIntercept).toBe("y = 2x + 1");
    const vertical = ok(lineFromPoints(3, 1, 3, 9));
    expect(vertical.vertical).toBe(true);
    expect(vertical.equations.general).toContain("x");
    expect(lineFromPoints(1, 1, 1, 1).ok).toBe(false);
  });
});

describe("math-linear", () => {
  it("parses matrices and rejects ragged input", () => {
    expect(ok(parseMatrix("1 2\n3 4"))).toEqual([
      [1, 2],
      [3, 4],
    ]);
    expect(parseMatrix("1 2\n3").ok).toBe(false);
    expect(parseMatrix("1 2 3 4 5\n1 2 3 4 5").ok).toBe(false);
  });

  it("determinant and multiplication", () => {
    expect(determinant([[1, 2], [3, 4]])).toBeCloseTo(-2, 10);
    expect(determinant([[1, 2], [2, 4]])).toBeCloseTo(0, 10);
    const product = ok(
      matrixMul(
        [
          [1, 2],
          [3, 4],
        ],
        [
          [5, 6],
          [7, 8],
        ]
      )
    );
    expect(product).toEqual([
      [19, 22],
      [43, 50],
    ]);
  });

  it("inverts a 4x4 matrix and recovers the identity", () => {
    const matrix = [
      [4, 7, 2, 1],
      [3, 6, 1, 0],
      [2, 5, 3, 1],
      [1, 2, 1, 2],
    ];
    const inverseMatrix = ok(inverse(matrix));
    const product = ok(matrixMul(matrix, inverseMatrix));
    for (let i = 0; i < 4; i += 1) {
      for (let j = 0; j < 4; j += 1) {
        expect(product[i][j]).toBeCloseTo(i === j ? 1 : 0, 8);
      }
    }
  });

  it("refuses a singular matrix", () => {
    expect(inverse([[1, 2], [2, 4]]).ok).toBe(false);
    expect(inverse([[1, 2, 3]]).ok).toBe(false);
  });

  it("rref reduces correctly", () => {
    const result = rref([
      [1, 2, 3],
      [2, 4, 6],
    ]);
    expect(result.rank).toBe(1);
    expect(result.matrix[0][2]).toBeCloseTo(3, 10);
  });

  it("solves a unique system", () => {
    // x + y = 3, x - y = 1 -> x = 2, y = 1
    const result = ok(
      solveLinearSystem([
        [1, 1, 3],
        [1, -1, 1],
      ])
    );
    expect(result.status).toBe("unique");
    expect(result.solution?.[0]).toBeCloseTo(2, 10);
    expect(result.solution?.[1]).toBeCloseTo(1, 10);
  });

  it("classifies an inconsistent system", () => {
    const result = ok(
      solveLinearSystem([
        [1, 1, 1],
        [1, 1, 3],
      ])
    );
    expect(result.status).toBe("none");
  });

  it("classifies a dependent system", () => {
    const result = ok(
      solveLinearSystem([
        [1, 2, 3],
        [2, 4, 6],
      ])
    );
    expect(result.status).toBe("infinite");
    expect(result.rank).toBe(1);
  });

  it("solves a 3x3 system", () => {
    const result = ok(
      solveLinearSystem([
        [2, 1, -1, 8],
        [-3, -1, 2, -11],
        [-2, 1, 2, -3],
      ])
    );
    expect(result.status).toBe("unique");
    expect(result.solution?.[0]).toBeCloseTo(2, 8);
    expect(result.solution?.[1]).toBeCloseTo(3, 8);
    expect(result.solution?.[2]).toBeCloseTo(-1, 8);
  });
});

describe("math-rate", () => {
  it("Mifflin-St Jeor matches the published example", () => {
    // 70 kg, 175 cm, 30 years, male -> 10*70 + 6.25*175 - 5*30 + 5 = 1648.75
    expect(mifflinStJeor({ sex: "male", weightKg: 70, heightCm: 175, age: 30 })).toBeCloseTo(1648.75, 10);
    expect(mifflinStJeor({ sex: "female", weightKg: 70, heightCm: 175, age: 30 })).toBeCloseTo(1482.75, 10);
  });

  it("BMR report has five activity tiers and three goals", () => {
    const report = ok(bmrReport({ sex: "male", weightKg: 70, heightCm: 175, age: 30 }));
    expect(report.levels).toHaveLength(5);
    expect(report.levels[0].kcal).toBe(Math.round(1648.75 * 1.2));
    expect(report.cut).toBeLessThan(report.maintain);
    expect(report.bulk).toBeGreaterThan(report.maintain);
  });

  it("heart rate zones follow 220-age and Tanaka", () => {
    const standard = ok(heartRateZones({ age: 30 }));
    expect(standard.maxHr).toBe(190);
    expect(standard.zones[0].mhrLow).toBe(95);
    const tanaka = ok(heartRateZones({ age: 30, formula: "tanaka" }));
    expect(tanaka.maxHr).toBe(187);
    const karvonen = ok(heartRateZones({ age: 30, restingHr: 60 }));
    // (190-60)*0.5 + 60 = 125
    expect(karvonen.zones[0].karvonenLow).toBe(125);
  });

  it("coffee ratio works in both directions", () => {
    const fromGrams = ok(coffeeRatio({ grams: 18, ratio: 16 }));
    expect(fromGrams.waterMl).toBe(288);
    const fromWater = ok(coffeeRatio({ waterMl: 288, ratio: 16 }));
    expect(fromWater.grams).toBe(18);
    expect(coffeeRatio({ ratio: 16 }).ok).toBe(false);
  });

  it("fuel economy converts between the four units", () => {
    // 100 km per 10 L = 10 L/100km -> 23.52 US mpg
    expect(ok(fuelEconomy(10, "l-per-100km", "us-mpg"))).toBeCloseTo(23.5215, 3);
    expect(ok(fuelEconomy(10, "l-per-100km", "km-per-l"))).toBeCloseTo(10, 6);
    expect(ok(fuelEconomy(10, "l-per-100km", "uk-mpg"))).toBeCloseTo(28.248, 2);
    expect(fuelEconomy(0, "l-per-100km", "us-mpg").ok).toBe(false);
  });

  it("paint and concrete arithmetic", () => {
    const paint = ok(paintNeeded({ areaM2: 40, coats: 2, coveragePerL: 12 }));
    expect(paint.litres).toBeCloseTo(80 / 12, 10);
    const slab = ok(concreteVolume({ shape: "slab", lengthM: 4, widthM: 3, thicknessM: 0.1 }));
    expect(slab.volumeM3).toBeCloseTo(1.2, 10);
    expect(slab.withWasteM3).toBeCloseTo(1.26, 10);
    expect(slab.bags).toBe(126);
    const column = ok(concreteVolume({ shape: "column", diameterM: 0.3, heightM: 2, count: 2 }));
    expect(column.volumeM3).toBeCloseTo(2 * Math.PI * 0.15 * 0.15 * 2, 10);
  });

  it("scales a recipe and leaves times and temperatures alone", () => {
    const text = "2 cups flour, 1/2 tsp salt, 1 1/2 tbsp sugar. Bake at 350F for 25 minutes.";
    const doubled = ok(scaleRecipe(text, 2));
    expect(doubled).toContain("4 cups flour");
    expect(doubled).toContain("1 tsp salt");
    expect(doubled).toContain("3 tbsp sugar");
    expect(doubled).toContain("350F");
    expect(doubled).toContain("25 minutes");
  });

  it("recipe scaling can snap to eighths", () => {
    const text = "1 cup milk";
    const scaled = ok(scaleRecipe(text, 1 / 3, { mode: "eighths" }));
    expect(scaled).toContain("3/8 cup milk");
  });

  it("final grade reports reachable, secured and impossible cases", () => {
    const normal = ok(finalGrade({ current: 80, weightPct: 20, target: 85 }));
    expect(normal.needed).toBeCloseTo(105, 6);
    expect(normal.reachable).toBe(false);
    // A target at or below current x (1 - weight) needs nothing from the final.
    const easy = ok(finalGrade({ current: 90, weightPct: 50, target: 45 }));
    expect(easy.secured).toBe(true);
    const fine = ok(finalGrade({ current: 70, weightPct: 30, target: 80 }));
    expect(fine.needed).toBeCloseTo(103.333, 3);
    expect(finalGrade({ current: 80, weightPct: 0, target: 90 }).ok).toBe(false);
  });

  it("speed / distance / time in every direction", () => {
    const speed = ok(speedDistanceTime({ mode: "speed", distance: 120, timeHours: 2, speedUnit: "km/h", distanceUnit: "km" }));
    expect(speed.speed).toBe(60);
    const distance = ok(speedDistanceTime({ mode: "distance", speed: 60, timeHours: 2, speedUnit: "km/h", distanceUnit: "km" }));
    expect(distance.distance).toBe(120);
    const time = ok(speedDistanceTime({ mode: "time", speed: 60, distance: 120, speedUnit: "km/h", distanceUnit: "km" }));
    expect(time.timeHours).toBe(2);
    const mph = ok(speedDistanceTime({ mode: "speed", distance: 100, timeHours: 2, speedUnit: "mph", distanceUnit: "mi" }));
    expect(mph.speed).toBeCloseTo(50, 6);
  });
});

describe("logic-truth-table", () => {
  it("p or not p is a tautology, p and not p a contradiction", () => {
    const tautology = ok(parseBoolean("p or not p"));
    expect(classify(buildTable(tautology.vars, tautology.ast))).toBe("tautology");
    const contradiction = ok(parseBoolean("p and not p"));
    expect(classify(buildTable(contradiction.vars, contradiction.ast))).toBe("contradiction");
  });

  it("builds all rows in counter order", () => {
    const parsed = ok(parseBoolean("p and q"));
    const table = buildTable(parsed.vars, parsed.ast);
    expect(table).toHaveLength(4);
    expect(table[0].assignment).toEqual([true, true]);
    expect(table[0].result).toBe(true);
    expect(table[3].assignment).toEqual([false, false]);
  });

  it("supports the Unicode and ASCII operator sets", () => {
    const unicode = ok(parseBoolean("p ∧ (q ∨ ¬r)"));
    const ascii = ok(parseBoolean("p && (q || !r)"));
    expect(unicode.vars).toEqual(ascii.vars);
    expect(evalAst(unicode.ast, { p: true, q: false, r: false })).toBe(evalAst(ascii.ast, { p: true, q: false, r: false }));
    const implies = ok(parseBoolean("p -> q"));
    expect(evalAst(implies.ast, { p: true, q: false })).toBe(false);
    const iff = ok(parseBoolean("p <-> q"));
    expect(evalAst(iff.ast, { p: true, q: true })).toBe(true);
    const xor = ok(parseBoolean("p xor q"));
    expect(evalAst(xor.ast, { p: true, q: true })).toBe(false);
  });

  it("renders a text table and refuses more than 8 variables", () => {
    const parsed = ok(parseBoolean("p or q"));
    const text = renderTable(parsed.vars, buildTable(parsed.vars, parsed.ast), "f");
    expect(text.split("\n")[0]).toContain("p");
    expect(text.split("\n")).toHaveLength(6); // header + divider + 4 rows
    expect(parseBoolean("a and b and c and d and e and f and g and h and i").ok).toBe(false);
  });

  it("reports unbalanced brackets", () => {
    expect(parseBoolean("p and (q or r").ok).toBe(false);
    expect(parseBoolean("").ok).toBe(false);
  });
});

describe("latex", () => {
  it("converts fractions, roots and scripts", () => {
    const fraction = ok(latexToMathml("\\frac{a}{b}"));
    expect(fraction.mathml).toContain("<mfrac>");
    expect(fraction.element).toContain("<math");
    const power = ok(latexToMathml("x^{2}"));
    expect(power.mathml).toContain("<msup>");
    const root = ok(latexToMathml("\\sqrt{x}"));
    expect(root.mathml).toContain("<msqrt>");
    const nth = ok(latexToMathml("\\sqrt[3]{x}"));
    expect(nth.mathml).toContain("<mroot>");
  });

  it("maps Greek letters and operators", () => {
    const result = ok(latexToMathml("\\alpha + \\beta"));
    expect(result.mathml).toContain("α");
    expect(result.mathml).toContain("β");
    expect(result.warnings).toHaveLength(0);
  });

  it("renders environments as tables", () => {
    const cases = ok(latexToMathml("\\begin{cases} x & x \\ge 0 \\\\ -x & x < 0 \\end{cases}"));
    expect(cases.mathml).toContain("<mtable>");
    expect(cases.mathml).toContain("<mtr>");
    const pmatrix = ok(latexToMathml("\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}"));
    expect(pmatrix.mathml).toContain("(");
    expect(pmatrix.mathml).toContain("<mtr>");
  });

  it("keeps the first cell of every environment", () => {
    // Regression: the rows array started as [[]], so the first cell was written
    // to index -1 (a property, not an element) and its content vanished.
    const pmatrix = ok(latexToMathml("\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}")).mathml;
    expect(pmatrix).toContain("<mtr><mtd><mi>a</mi></mtd><mtd><mi>b</mi></mtd></mtr>");
    expect(pmatrix).toContain("<mtr><mtd><mi>c</mi></mtd><mtd><mi>d</mi></mtd></mtr>");

    const three = ok(latexToMathml("\\begin{pmatrix} a & b & c \\\\ d & e & f \\\\ g & h & i \\end{pmatrix}")).mathml;
    expect((three.match(/<mtd>/g) ?? []).length).toBe(9);
    expect(three).toContain("<mtd><mi>i</mi></mtd>");

    // A single-column matrix used to lose its first row completely.
    const single = ok(latexToMathml("\\begin{matrix} a \\\\ b \\end{matrix}")).mathml;
    expect(single).toContain("<mtr><mtd><mi>a</mi></mtd></mtr>");
    expect(single).toContain("<mtr><mtd><mi>b</mi></mtd></mtr>");

    const cases = ok(latexToMathml("\\begin{cases} x & x \\ge 0 \\\\ -x & x < 0 \\end{cases}")).mathml;
    expect(cases).toContain("<mtr><mtd><mi>x</mi></mtd>");

    const aligned = ok(latexToMathml("\\begin{aligned} a &= b \\\\ c &= d \\end{aligned}")).mathml;
    expect(aligned).toContain("<mtr><mtd><mi>a</mi></mtd>");
    expect(aligned).toContain("<mtd><mo>=</mo><mi>b</mi></mtd>");
  });

  it("keeps whitespace inside \\text and \\mathrm", () => {
    // Regression: tokenize() dropped whitespace, so "hello world" came out as
    // "helloworld". Space tokens now exist and math mode skips them.
    expect(ok(latexToMathml("\\text{hello world}")).mathml).toBe("<mtext>hello world</mtext>");
    expect(ok(latexToMathml("\\text{ two  spaces }")).mathml).toBe("<mtext> two  spaces </mtext>");
    expect(ok(latexToMathml("\\mathrm{sin x}")).mathml).toBe('<mi mathvariant="normal">sin x</mi>');
    // Math mode still ignores spaces, so spacing never leaks into the structure.
    expect(ok(latexToMathml("a + b")).mathml).not.toContain(" ");
    expect(ok(latexToMathml("\\frac {a} {b}")).mathml).toContain("<mfrac>");
    expect(ok(latexToMathml("\\sqrt [3] {x}")).mathml).toContain("<mroot>");
    // A space before \\end must not be mistaken for content or a warning.
    const spaced = ok(latexToMathml("\\begin{matrix} a \\end{matrix}"));
    expect(spaced.warnings).toHaveLength(0);
    expect(spaced.mathml).toContain("<mtd><mi>a</mi></mtd>");
  });

  it("uses the http MathML namespace so downloaded XML parses", () => {
    const element = ok(latexToMathml("x")).element;
    expect(element.startsWith('<math xmlns="http://www.w3.org/1998/Math/MathML"')).toBe(true);
    expect(element).not.toContain("https://www.w3.org/1998/Math/MathML");
  });

  it("reports unknown commands instead of silently dropping them", () => {
    const result = ok(latexToMathml("\\foo{x}"));
    expect(result.warnings).toContain("\\foo");
    expect(result.mathml).toContain("foo");
  });

  it("sub- and superscripts combine, and templates are non-empty", () => {
    const both = ok(latexToMathml("x_{i}^{2}"));
    expect(both.mathml).toContain("<msubsup>");
    expect(EQUATION_TEMPLATES.length).toBeGreaterThanOrEqual(8);
    for (const template of EQUATION_TEMPLATES) {
      expect(latexToMathml(template.latex).ok).toBe(true);
    }
  });
});

describe("rng", () => {
  it("is deterministic for the same seed", () => {
    const a = createRng(hashSeed("worksheet"));
    const b = createRng(hashSeed("worksheet"));
    const first = [a(), a(), a()];
    const second = [b(), b(), b()];
    expect(first).toEqual(second);
    expect(first[0]).toBeGreaterThanOrEqual(0);
    expect(first[0]).toBeLessThan(1);
  });

  it("different seeds diverge", () => {
    expect(hashSeed("a")).not.toBe(hashSeed("b"));
    const a = createRng(1);
    const b = createRng(2);
    expect(a()).not.toBe(b());
  });
});
