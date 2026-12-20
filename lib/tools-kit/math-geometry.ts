/**
 * Geometry: shape formula tables plus triangle and line solvers.
 *
 * Formula conventions (repeated on the pages):
 *  - Triangle area here is ½ × base × height. Solving from three sides lives in
 *    `solveTriangle`, so the area calculator does not silently need a
 *    semi-perimeter.
 *  - All angles are degrees. Everything goes through `Math` doubles, so results
 *    are rounded to 4 decimals for display and a tolerance of 1e-9 is used when
 *    deciding whether a triangle is degenerate.
 */

import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "./types";
import { fmt, num } from "./format";

/** Read a numeric field, failing with a readable sentence when it is missing. */
export function readNumber(
  values: Record<string, string>,
  key: string,
  label: string
): ToolOutcome<number> {
  const value = num(values[key]);
  if (!Number.isFinite(value)) return fail(`Enter ${label}.`);
  return ok(value);
}

export interface ShapeSpec {
  id: string;
  label: string;
  fields: FieldSpec[];
  compute: (values: Record<string, string>) => ToolOutcome<ResultRow[]>;
}

const shapeField = (key: string, label: string, placeholder: string): FieldSpec => ({
  kind: "number",
  key,
  label,
  placeholder,
  min: 0,
});

// ---------------------------------------------------------------------------
// Area (2D)
// ---------------------------------------------------------------------------

export const AREA_SHAPES: ShapeSpec[] = [
  {
    id: "rectangle",
    label: "Rectangle",
    fields: [shapeField("w", "Width", "12"), shapeField("h", "Height", "8")],
    compute: (v) => {
      const w = readNumber(v, "w", "the width");
      if (!w.ok) return w;
      const h = readNumber(v, "h", "the height");
      if (!h.ok) return h;
      if (w.value < 0 || h.value < 0) return fail("Width and height cannot be negative.");
      return ok([
        { label: "Area", value: `${fmt(w.value * h.value, 4)}`, hint: "A = width × height" },
        { label: "Perimeter", value: `${fmt(2 * (w.value + h.value), 4)}`, hint: "P = 2(w + h)" },
        { label: "Diagonal", value: fmt(Math.hypot(w.value, h.value), 4), hint: "d = √(w² + h²)" },
      ]);
    },
  },
  {
    id: "square",
    label: "Square",
    fields: [shapeField("s", "Side", "10")],
    compute: (v) => {
      const s = readNumber(v, "s", "the side length");
      if (!s.ok) return s;
      if (s.value < 0) return fail("The side length cannot be negative.");
      return ok([
        { label: "Area", value: fmt(s.value ** 2, 4), hint: "A = s²" },
        { label: "Perimeter", value: fmt(4 * s.value, 4), hint: "P = 4s" },
        { label: "Diagonal", value: fmt(s.value * Math.SQRT2, 4), hint: "d = s√2" },
      ]);
    },
  },
  {
    id: "triangle",
    label: "Triangle (base × height)",
    fields: [shapeField("b", "Base", "10"), shapeField("h", "Height", "6")],
    compute: (v) => {
      const b = readNumber(v, "b", "the base");
      if (!b.ok) return b;
      const h = readNumber(v, "h", "the height");
      if (!h.ok) return h;
      if (b.value < 0 || h.value < 0) return fail("Base and height cannot be negative.");
      return ok([
        { label: "Area", value: fmt((b.value * h.value) / 2, 4), hint: "A = ½ × base × height" },
        {
          label: "Note",
          value: "Three-sided triangles → use the Triangle Calculator",
          hint: "that solver takes SSS, SAS, ASA, AAS and SSA",
        },
      ]);
    },
  },
  {
    id: "circle",
    label: "Circle",
    fields: [shapeField("r", "Radius", "7")],
    compute: (v) => {
      const r = readNumber(v, "r", "the radius");
      if (!r.ok) return r;
      if (r.value < 0) return fail("The radius cannot be negative.");
      return ok([
        { label: "Area", value: fmt(Math.PI * r.value ** 2, 4), hint: "A = πr²" },
        { label: "Circumference", value: fmt(2 * Math.PI * r.value, 4), hint: "C = 2πr" },
      ]);
    },
  },
  {
    id: "trapezoid",
    label: "Trapezoid",
    fields: [
      shapeField("a", "Top side", "6"),
      shapeField("b", "Bottom side", "10"),
      shapeField("h", "Height", "5"),
    ],
    compute: (v) => {
      const a = readNumber(v, "a", "the top side");
      if (!a.ok) return a;
      const b = readNumber(v, "b", "the bottom side");
      if (!b.ok) return b;
      const h = readNumber(v, "h", "the height");
      if (!h.ok) return h;
      if (a.value < 0 || b.value < 0 || h.value < 0) return fail("Side lengths cannot be negative.");
      return ok([
        { label: "Area", value: fmt(((a.value + b.value) / 2) * h.value, 4), hint: "A = ½(a + b)h" },
        { label: "Mean width", value: fmt((a.value + b.value) / 2, 4) },
      ]);
    },
  },
  {
    id: "parallelogram",
    label: "Parallelogram",
    fields: [shapeField("b", "Base", "10"), shapeField("h", "Height", "4")],
    compute: (v) => {
      const b = readNumber(v, "b", "the base");
      if (!b.ok) return b;
      const h = readNumber(v, "h", "the height");
      if (!h.ok) return h;
      if (b.value < 0 || h.value < 0) return fail("Base and height cannot be negative.");
      return ok([{ label: "Area", value: fmt(b.value * h.value, 4), hint: "A = base × height" }]);
    },
  },
  {
    id: "ellipse",
    label: "Ellipse",
    fields: [shapeField("a", "Semi-major axis a", "8"), shapeField("b", "Semi-minor axis b", "5")],
    compute: (v) => {
      const a = readNumber(v, "a", "the semi-major axis");
      if (!a.ok) return a;
      const b = readNumber(v, "b", "the semi-minor axis");
      if (!b.ok) return b;
      if (a.value < 0 || b.value < 0) return fail("Axis lengths cannot be negative.");
      // Ramanujan's second approximation for the perimeter.
      const h = ((a.value - b.value) ** 2) / Math.max(1e-12, (a.value + b.value) ** 2);
      const perimeter = Math.PI * (a.value + b.value) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
      return ok([
        { label: "Area", value: fmt(Math.PI * a.value * b.value, 4), hint: "A = πab" },
        { label: "Perimeter", value: fmt(perimeter, 4), hint: "Ramanujan approximation" },
      ]);
    },
  },
  {
    id: "sector",
    label: "Sector (angle in degrees)",
    fields: [shapeField("r", "Radius", "9"), shapeField("angle", "Central angle (°)", "60")],
    compute: (v) => {
      const r = readNumber(v, "r", "the radius");
      if (!r.ok) return r;
      const angle = readNumber(v, "angle", "the central angle in degrees");
      if (!angle.ok) return angle;
      if (r.value < 0) return fail("The radius cannot be negative.");
      if (angle.value <= 0 || angle.value > 360) return fail("The central angle must be above 0° and at most 360°.");
      const radians = (angle.value * Math.PI) / 180;
      return ok([
        { label: "Area", value: fmt(0.5 * r.value ** 2 * radians, 4), hint: "A = ½r²θ" },
        { label: "Arc length", value: fmt(r.value * radians, 4), hint: "s = rθ" },
        { label: "Fraction of circle", value: `${fmt(angle.value / 360, 4)}`, hint: "θ / 360" },
      ]);
    },
  },
];

// ---------------------------------------------------------------------------
// Volume (3D)
// ---------------------------------------------------------------------------

export const VOLUME_SHAPES: ShapeSpec[] = [
  {
    id: "cube",
    label: "Cube",
    fields: [shapeField("s", "Side", "4")],
    compute: (v) => {
      const s = readNumber(v, "s", "the side length");
      if (!s.ok) return s;
      if (s.value < 0) return fail("The side length cannot be negative.");
      return ok([
        { label: "Volume", value: fmt(s.value ** 3, 4), hint: "V = s³" },
        { label: "Surface area", value: fmt(6 * s.value ** 2, 4), hint: "SA = 6s²" },
      ]);
    },
  },
  {
    id: "cuboid",
    label: "Rectangular box",
    fields: [shapeField("l", "Length", "10"), shapeField("w", "Width", "6"), shapeField("h", "Height", "4")],
    compute: (v) => {
      const l = readNumber(v, "l", "the length");
      if (!l.ok) return l;
      const w = readNumber(v, "w", "the width");
      if (!w.ok) return w;
      const h = readNumber(v, "h", "the height");
      if (!h.ok) return h;
      if (l.value < 0 || w.value < 0 || h.value < 0) return fail("Dimensions cannot be negative.");
      return ok([
        { label: "Volume", value: fmt(l.value * w.value * h.value, 4), hint: "V = l × w × h" },
        {
          label: "Surface area",
          value: fmt(2 * (l.value * w.value + w.value * h.value + l.value * h.value), 4),
          hint: "SA = 2(lw + wh + lh)",
        },
      ]);
    },
  },
  {
    id: "cylinder",
    label: "Cylinder",
    fields: [shapeField("r", "Radius", "3"), shapeField("h", "Height", "10")],
    compute: (v) => {
      const r = readNumber(v, "r", "the radius");
      if (!r.ok) return r;
      const h = readNumber(v, "h", "the height");
      if (!h.ok) return h;
      if (r.value < 0 || h.value < 0) return fail("Radius and height cannot be negative.");
      return ok([
        { label: "Volume", value: fmt(Math.PI * r.value ** 2 * h.value, 4), hint: "V = πr²h" },
        {
          label: "Surface area",
          value: fmt(2 * Math.PI * r.value * (r.value + h.value), 4),
          hint: "SA = 2πr(r + h)",
        },
      ]);
    },
  },
  {
    id: "cone",
    label: "Cone",
    fields: [shapeField("r", "Radius", "3"), shapeField("h", "Height", "8")],
    compute: (v) => {
      const r = readNumber(v, "r", "the radius");
      if (!r.ok) return r;
      const h = readNumber(v, "h", "the height");
      if (!h.ok) return h;
      if (r.value < 0 || h.value < 0) return fail("Radius and height cannot be negative.");
      const slant = Math.hypot(r.value, h.value);
      return ok([
        { label: "Volume", value: fmt((Math.PI * r.value ** 2 * h.value) / 3, 4), hint: "V = ⅓πr²h" },
        { label: "Slant height", value: fmt(slant, 4), hint: "ℓ = √(r² + h²)" },
        {
          label: "Surface area",
          value: fmt(Math.PI * r.value * (r.value + slant), 4),
          hint: "SA = πr(r + ℓ)",
        },
      ]);
    },
  },
  {
    id: "sphere",
    label: "Sphere",
    fields: [shapeField("r", "Radius", "5")],
    compute: (v) => {
      const r = readNumber(v, "r", "the radius");
      if (!r.ok) return r;
      if (r.value < 0) return fail("The radius cannot be negative.");
      return ok([
        { label: "Volume", value: fmt((4 / 3) * Math.PI * r.value ** 3, 4), hint: "V = 4/3 πr³" },
        { label: "Surface area", value: fmt(4 * Math.PI * r.value ** 2, 4), hint: "SA = 4πr²" },
      ]);
    },
  },
  {
    id: "hemisphere",
    label: "Hemisphere",
    fields: [shapeField("r", "Radius", "5")],
    compute: (v) => {
      const r = readNumber(v, "r", "the radius");
      if (!r.ok) return r;
      if (r.value < 0) return fail("The radius cannot be negative.");
      return ok([
        { label: "Volume", value: fmt((2 / 3) * Math.PI * r.value ** 3, 4), hint: "V = ⅔πr³" },
        { label: "Surface area", value: fmt(3 * Math.PI * r.value ** 2, 4), hint: "SA = 3πr² (curved + base)" },
      ]);
    },
  },
  {
    id: "pyramid",
    label: "Square pyramid",
    fields: [shapeField("b", "Base side", "6"), shapeField("h", "Height", "9")],
    compute: (v) => {
      const b = readNumber(v, "b", "the base side");
      if (!b.ok) return b;
      const h = readNumber(v, "h", "the height");
      if (!h.ok) return h;
      if (b.value < 0 || h.value < 0) return fail("Base and height cannot be negative.");
      const slant = Math.hypot(b.value / 2, h.value);
      return ok([
        { label: "Volume", value: fmt((b.value ** 2 * h.value) / 3, 4), hint: "V = ⅓b²h" },
        { label: "Slant height", value: fmt(slant, 4) },
        {
          label: "Surface area",
          value: fmt(b.value ** 2 + 2 * b.value * slant, 4),
          hint: "SA = b² + 2bℓ",
        },
      ]);
    },
  },
  {
    id: "triangular-prism",
    label: "Triangular prism",
    fields: [
      shapeField("b", "Triangle base", "5"),
      shapeField("h", "Triangle height", "4"),
      shapeField("l", "Prism length", "12"),
    ],
    compute: (v) => {
      const b = readNumber(v, "b", "the triangle base");
      if (!b.ok) return b;
      const h = readNumber(v, "h", "the triangle height");
      if (!h.ok) return h;
      const l = readNumber(v, "l", "the prism length");
      if (!l.ok) return l;
      if (b.value < 0 || h.value < 0 || l.value < 0) return fail("Dimensions cannot be negative.");
      return ok([
        {
          label: "Volume",
          value: fmt(((b.value * h.value) / 2) * l.value, 4),
          hint: "V = ½bh × length",
        },
        { label: "Cross-section area", value: fmt((b.value * h.value) / 2, 4) },
      ]);
    },
  },
];

// ---------------------------------------------------------------------------
// Triangles
// ---------------------------------------------------------------------------

const EPSILON = 1e-9;

export type TriangleMode = "SSS" | "SAS" | "ASA" | "AAS" | "SSA";

export interface TriangleInput {
  mode: TriangleMode;
  /** Side a is opposite angle A, b opposite B, c opposite C. */
  a?: number;
  b?: number;
  c?: number;
  A?: number;
  B?: number;
  C?: number;
}

export interface TriangleSolution {
  a: number;
  b: number;
  c: number;
  A: number;
  B: number;
  C: number;
  area: number;
  perimeter: number;
}

const DEG = 180 / Math.PI;

function toDeg(radians: number): number {
  return radians * DEG;
}

function toRad(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * ½·a·b·sin C works for every mode and avoids Heron's cancellation, so it is
 * the only formula used here — every solver fills in all six values first.
 */
function triangleArea(a: number, b: number, C: number): number {
  return 0.5 * a * b * Math.sin(toRad(C));
}

function finish(a: number, b: number, c: number, A: number, B: number, C: number): TriangleSolution {
  const area = triangleArea(a, b, C);
  return { a, b, c, A, B, C, area, perimeter: a + b + c };
}

function validate(sides: number[]): string | null {
  if (sides.some((value) => !Number.isFinite(value) || value <= 0)) {
    return "Every side must be a positive number.";
  }
  const sorted = [...sides].sort((x, y) => x - y);
  if (sorted[0] + sorted[1] <= sorted[2] + EPSILON) {
    return "These sides cannot form a triangle — the two shortest sides must add up to more than the longest (triangle inequality).";
  }
  return null;
}

/**
 * Solve a triangle from the usual congruence patterns.
 *
 * SSA can be ambiguous, so this returns 0, 1 or 2 solutions rather than quietly
 * picking one.
 */
export function solveTriangle(input: TriangleInput): ToolOutcome<{ solutions: TriangleSolution[]; mode: TriangleMode }> {
  const { mode } = input;

  if (mode === "SSS") {
    const { a, b, c } = input;
    if (a === undefined || b === undefined || c === undefined) {
      return fail("SSS needs all three sides.");
    }
    const problem = validate([a, b, c]);
    if (problem) return fail(problem);
    const A = toDeg(Math.acos((b * b + c * c - a * a) / (2 * b * c)));
    const B = toDeg(Math.acos((a * a + c * c - b * b) / (2 * a * c)));
    const C = 180 - A - B;
    return ok({ mode, solutions: [finish(a, b, c, A, B, C)] });
  }

  if (mode === "SAS") {
    const { a, b, C } = input;
    if (a === undefined || b === undefined || C === undefined) {
      return fail("SAS needs two sides and the angle between them.");
    }
    if (C <= 0 || C >= 180) return fail("The included angle must be between 0° and 180°.");
    const c = Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(toRad(C)));
    const A = toDeg(Math.acos((b * b + c * c - a * a) / (2 * b * c)));
    const B = 180 - A - C;
    const problem = validate([a, b, c]);
    if (problem) return fail(problem);
    return ok({ mode, solutions: [finish(a, b, c, A, B, C)] });
  }

  if (mode === "ASA" || mode === "AAS") {
    const A = input.A;
    const B = input.B;
    if (A === undefined || B === undefined) {
      return fail(`${mode} needs two angles.`);
    }
    if (A <= 0 || B <= 0 || A + B >= 180) {
      return fail("The two angles must be positive and add up to less than 180°.");
    }
    const C = 180 - A - B;
    const known = mode === "ASA" ? input.c : input.a;
    if (known === undefined) {
      return fail(mode === "ASA" ? "ASA needs the side between the two angles (side c)." : "AAS needs the side opposite one of the angles (side a).");
    }
    if (known <= 0) return fail("The known side must be a positive number.");

    if (mode === "ASA") {
      const a = (known * Math.sin(toRad(A))) / Math.sin(toRad(C));
      const b = (known * Math.sin(toRad(B))) / Math.sin(toRad(C));
      return ok({ mode, solutions: [finish(a, b, known, A, B, C)] });
    }
    const b = (known * Math.sin(toRad(B))) / Math.sin(toRad(A));
    const c = (known * Math.sin(toRad(C))) / Math.sin(toRad(A));
    return ok({ mode, solutions: [finish(known, b, c, A, B, C)] });
  }

  // SSA — the ambiguous case.
  const { a, b, A } = input;
  if (a === undefined || b === undefined || A === undefined) {
    return fail("SSA needs two sides and the angle opposite one of them.");
  }
  if (A <= 0 || A >= 180) return fail("The angle must be between 0° and 180°.");
  if (a <= 0 || b <= 0) return fail("Both sides must be positive numbers.");

  const height = b * Math.sin(toRad(A));
  if (a < height - EPSILON) {
    return fail(
      "No triangle exists: side a is shorter than the height of the triangle (a < b·sin A), so the side cannot reach the base."
    );
  }

  const ratio = (b * Math.sin(toRad(A))) / a;
  if (ratio > 1 + EPSILON) {
    return fail("No triangle exists: sin B would be greater than 1.");
  }
  const B1 = toDeg(Math.asin(Math.max(-1, Math.min(1, ratio))));

  const solutions: TriangleSolution[] = [];

  const build = (B: number) => {
    const C = 180 - A - B;
    if (C <= 0) return;
    const c = (a * Math.sin(toRad(C))) / Math.sin(toRad(A));
    if (!Number.isFinite(c) || c <= 0) return;
    solutions.push(finish(a, b, c, A, B, C));
  };

  build(B1);
  const B2 = 180 - B1;
  if (Math.abs(B2 - B1) > EPSILON) build(B2);

  if (solutions.length === 0) {
    return fail("No triangle exists for these SSA values — the angle leaves no room for the third side.");
  }
  return ok({ mode, solutions });
}

export type RightTriangleMode = "legs" | "leg-hyp" | "leg-angle";

export interface RightTriangleInput {
  mode: RightTriangleMode;
  /** Legs a and b, hypotenuse c, angles A and B in degrees (C is always 90). */
  a?: number;
  b?: number;
  c?: number;
  A?: number;
  B?: number;
}

export function solveRightTriangle(input: RightTriangleInput): ToolOutcome<TriangleSolution> {
  const { mode } = input;
  const { a, b, c } = input;
  const A = input.A;
  const B = input.B;

  const done = (legA: number, legB: number, hyp: number, angA: number, angB: number): ToolOutcome<TriangleSolution> =>
    ok({
      a: legA,
      b: legB,
      c: hyp,
      A: angA,
      B: angB,
      C: 90,
      area: 0.5 * legA * legB,
      perimeter: legA + legB + hyp,
    });

  if (mode === "legs") {
    if (a === undefined || b === undefined) return fail("Enter both legs.");
    if (a <= 0 || b <= 0) return fail("Both legs must be positive numbers.");
    const hyp = Math.hypot(a, b);
    const angA = toDeg(Math.atan2(a, b));
    return done(a, b, hyp, angA, 90 - angA);
  }

  if (mode === "leg-hyp") {
    const leg = a;
    if (leg === undefined || c === undefined) return fail("Enter one leg and the hypotenuse.");
    if (leg <= 0 || c <= 0) return fail("Both lengths must be positive numbers.");
    if (leg >= c) {
      return fail("The hypotenuse must be longer than each leg — check which value is which.");
    }
    const other = Math.sqrt(c * c - leg * leg);
    const angA = toDeg(Math.asin(leg / c));
    return done(leg, other, c, angA, 90 - angA);
  }

  // leg-angle
  if (a === undefined) return fail("Enter one leg.");
  if (a <= 0) return fail("The leg must be a positive number.");
  const angle = A ?? B;
  if (angle === undefined) return fail("Enter the angle opposite the leg (or the other acute angle).");
  if (angle <= 0 || angle >= 90) return fail("An acute angle of a right triangle must be between 0° and 90°.");

  const angA = A !== undefined ? A : 90 - (B as number);
  const angB = 90 - angA;
  const angleUsed = angA;
  const hyp = a / Math.sin(toRad(angleUsed));
  const other = a / Math.tan(toRad(angleUsed));
  return done(a, other, hyp, angA, angB);
}

// ---------------------------------------------------------------------------
// Lines
// ---------------------------------------------------------------------------

export interface LineInfo {
  vertical: boolean;
  slope: number;
  intercept: number;
  angleDeg: number;
  distance: number;
  midpoint: { x: number; y: number };
  equations: { slopeIntercept: string; pointSlope: string; general: string };
}

/** Slope, angle, distance and the three common equation forms for two points. */
export function lineFromPoints(x1: number, y1: number, x2: number, y2: number): ToolOutcome<LineInfo> {
  if (![x1, y1, x2, y2].every((value) => Number.isFinite(value))) {
    return fail("Enter numeric coordinates for both points.");
  }
  if (Math.abs(x1 - x2) < EPSILON && Math.abs(y1 - y2) < EPSILON) {
    return fail("Both points are the same, so no line can be drawn through them.");
  }

  const distance = Math.hypot(x2 - x1, y2 - y1);
  const midpoint = { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
  const vertical = Math.abs(x2 - x1) < EPSILON;

  if (vertical) {
    return ok({
      vertical: true,
      slope: Number.NaN,
      intercept: Number.NaN,
      angleDeg: 90,
      distance,
      midpoint,
      equations: {
        slopeIntercept: `x = ${fmt(x1, 4)} (vertical, no y-intercept form)`,
        pointSlope: `x − ${fmt(x1, 4)} = 0`,
        general: `x − ${fmt(x1, 4)} = 0`,
      },
    });
  }

  const slope = (y2 - y1) / (x2 - x1);
  const intercept = y1 - slope * x1;
  const angleDeg = toDeg(Math.atan(slope));

  const slopeText = fmt(slope, 4);
  const interceptText = fmt(intercept, 4);
  const interceptSign = intercept >= 0 ? "+" : "−";

  return ok({
    vertical: false,
    slope,
    intercept,
    angleDeg,
    distance,
    midpoint,
    equations: {
      slopeIntercept: `y = ${slopeText}x ${interceptSign} ${fmt(Math.abs(intercept), 4)}`,
      pointSlope: `y − ${fmt(y1, 4)} = ${slopeText}(x − ${fmt(x1, 4)})`,
      general: `${slopeText}x − y ${interceptSign} ${fmt(Math.abs(intercept), 4)} = 0`,
    },
  });
}
