/**
 * Everyday-formula helpers: metabolism, brewing, fuel, paint, concrete,
 * recipes, grades and speed/distance/time.
 *
 * Every constant here is a published one and is repeated in the page copy:
 *   1 US gallon = 3.785411784 L, 1 UK gallon = 4.54609 L,
 *   1 mile = 1.609344 km, 1 m/s = 3.6 km/h.
 * The health formulas are ESTIMATES — Mifflin-St Jeor and 220-age are
 * population regressions, not measurements, and the pages say so.
 */

import { fail, ok, type ToolOutcome } from "./types";

// ---------------------------------------------------------------------------
// Metabolism
// ---------------------------------------------------------------------------

export interface BmrInput {
  sex: "male" | "female";
  weightKg: number;
  heightCm: number;
  age: number;
}

/** Mifflin-St Jeor basal metabolic rate in kcal/day. */
export function mifflinStJeor(input: BmrInput): number {
  const base = 10 * input.weightKg + 6.25 * input.heightCm - 5 * input.age;
  return input.sex === "male" ? base + 5 : base - 161;
}

export interface ActivityLevel {
  id: string;
  label: string;
  factor: number;
}

export const ACTIVITY_LEVELS: ActivityLevel[] = [
  { id: "sedentary", label: "Sedentary — desk job, little exercise", factor: 1.2 },
  { id: "light", label: "Lightly active — 1–3 days a week", factor: 1.375 },
  { id: "moderate", label: "Moderately active — 3–5 days a week", factor: 1.55 },
  { id: "active", label: "Very active — 6–7 days a week", factor: 1.725 },
  { id: "athlete", label: "Athlete — physical job or two sessions a day", factor: 1.9 },
];

/** Total daily energy expenditure from a BMR and an activity factor. */
export function tdee(bmr: number, factor: number): number {
  return bmr * factor;
}

export interface BmrResult {
  bmr: number;
  levels: { id: string; label: string; kcal: number }[];
  cut: number;
  maintain: number;
  bulk: number;
}

/** BMR plus the five activity tiers and three goal tiers. */
export function bmrReport(input: BmrInput): ToolOutcome<BmrResult> {
  if (!Number.isFinite(input.weightKg) || input.weightKg <= 0) return fail("Enter a body weight above 0 kg.");
  if (!Number.isFinite(input.heightCm) || input.heightCm <= 0) return fail("Enter a height above 0 cm.");
  if (!Number.isFinite(input.age) || input.age <= 0 || input.age > 120) {
    return fail("Enter an age between 1 and 120.");
  }
  const bmr = mifflinStJeor(input);
  const levels = ACTIVITY_LEVELS.map((level) => ({
    id: level.id,
    label: level.label,
    kcal: Math.round(tdee(bmr, level.factor)),
  }));
  const maintain = levels.find((level) => level.id === "moderate")?.kcal ?? Math.round(bmr * 1.55);
  return ok({
    bmr: Math.round(bmr),
    levels,
    cut: Math.round(maintain * 0.8),
    maintain,
    bulk: Math.round(maintain * 1.1),
  });
}

// ---------------------------------------------------------------------------
// Heart rate zones
// ---------------------------------------------------------------------------

export type HrFormula = "standard" | "tanaka";

export interface HrZone {
  name: string;
  lowPct: number;
  highPct: number;
  /** Karvonen (heart-rate reserve) bounds, when a resting rate is supplied. */
  karvonenLow: number | null;
  karvonenHigh: number | null;
  /** Percent-of-max bounds. */
  mhrLow: number;
  mhrHigh: number;
}

export interface HrZonesResult {
  maxHr: number;
  formula: HrFormula;
  restingHr: number | null;
  zones: HrZone[];
}

const ZONE_DEFS = [
  { name: "Zone 1 — very light", lowPct: 50, highPct: 60 },
  { name: "Zone 2 — light", lowPct: 60, highPct: 70 },
  { name: "Zone 3 — moderate", lowPct: 70, highPct: 80 },
  { name: "Zone 4 — hard", lowPct: 80, highPct: 90 },
  { name: "Zone 5 — maximum", lowPct: 90, highPct: 100 },
];

/** Five training zones from age, an optional resting pulse and a formula. */
export function heartRateZones(input: {
  age: number;
  restingHr?: number;
  formula?: HrFormula;
}): ToolOutcome<HrZonesResult> {
  const { age } = input;
  const formula: HrFormula = input.formula === "tanaka" ? "tanaka" : "standard";
  if (!Number.isFinite(age) || age <= 0 || age > 120) return fail("Enter an age between 1 and 120.");

  const maxHr = formula === "tanaka" ? 208 - 0.7 * age : 220 - age;
  if (maxHr <= 0) return fail("That age gives a maximum heart rate of zero, which cannot be right.");

  const resting =
    input.restingHr !== undefined && Number.isFinite(input.restingHr) && input.restingHr > 0
      ? input.restingHr
      : null;
  if (resting !== null && resting >= maxHr) {
    return fail("The resting heart rate must be below the estimated maximum heart rate.");
  }

  const zones: HrZone[] = ZONE_DEFS.map((zone) => ({
    name: zone.name,
    lowPct: zone.lowPct,
    highPct: zone.highPct,
    karvonenLow: resting === null ? null : Math.round((maxHr - resting) * (zone.lowPct / 100) + resting),
    karvonenHigh: resting === null ? null : Math.round((maxHr - resting) * (zone.highPct / 100) + resting),
    mhrLow: Math.round(maxHr * (zone.lowPct / 100)),
    mhrHigh: Math.round(maxHr * (zone.highPct / 100)),
  }));

  return ok({ maxHr: Math.round(maxHr), formula, restingHr: resting, zones });
}

// ---------------------------------------------------------------------------
// Coffee
// ---------------------------------------------------------------------------

export interface CoffeeResult {
  grams: number;
  waterMl: number;
  ratio: number;
  cups: number;
}

/**
 * Coffee-to-water ratio. Water density is taken as 1 g/ml, so millilitres and
 * grams are interchangeable here — stated on the page.
 */
export function coffeeRatio(input: {
  grams?: number;
  waterMl?: number;
  ratio: number;
}): ToolOutcome<CoffeeResult> {
  const { ratio } = input;
  if (!Number.isFinite(ratio) || ratio <= 0) return fail("Enter a ratio above 0, for example 16 for 1:16.");

  let grams = input.grams;
  let waterMl = input.waterMl;

  if (grams !== undefined && Number.isFinite(grams) && grams > 0) {
    waterMl = grams * ratio;
  } else if (waterMl !== undefined && Number.isFinite(waterMl) && waterMl > 0) {
    grams = waterMl / ratio;
  } else {
    return fail("Enter either the coffee weight in grams or the water volume in millilitres.");
  }

  return ok({
    grams: Math.round((grams as number) * 10) / 10,
    waterMl: Math.round((waterMl as number) * 10) / 10,
    ratio,
    cups: Math.round(((waterMl as number) / 240) * 100) / 100,
  });
}

// ---------------------------------------------------------------------------
// Fuel
// ---------------------------------------------------------------------------

export type FuelUnit = "us-mpg" | "uk-mpg" | "l-per-100km" | "km-per-l";

const US_GALLON_L = 3.785411784;
const UK_GALLON_L = 4.54609;
const MILE_KM = 1.609344;

/** Convert a fuel economy value between the four common units. */
export function fuelEconomy(value: number, from: FuelUnit, to: FuelUnit): ToolOutcome<number> {
  if (!Number.isFinite(value) || value <= 0) return fail("Enter a fuel economy value above 0.");

  // Everything goes through L/100 km as the pivot unit.
  let lPer100: number;
  switch (from) {
    case "us-mpg":
      lPer100 = (100 * US_GALLON_L) / (value * MILE_KM);
      break;
    case "uk-mpg":
      lPer100 = (100 * UK_GALLON_L) / (value * MILE_KM);
      break;
    case "km-per-l":
      lPer100 = 100 / value;
      break;
    case "l-per-100km":
    default:
      lPer100 = value;
      break;
  }

  switch (to) {
    case "us-mpg":
      return ok((100 * US_GALLON_L) / (lPer100 * MILE_KM));
    case "uk-mpg":
      return ok((100 * UK_GALLON_L) / (lPer100 * MILE_KM));
    case "km-per-l":
      return ok(100 / lPer100);
    case "l-per-100km":
    default:
      return ok(lPer100);
  }
}

/** Fuel and cost for a trip, in litres and in the user's currency. */
export function tripFuel(input: {
  distanceKm: number;
  lPer100km: number;
  pricePerLitre: number;
}): ToolOutcome<{ litres: number; cost: number; costPerKm: number }> {
  const { distanceKm, lPer100km, pricePerLitre } = input;
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return fail("Enter a trip distance above 0 km.");
  if (!Number.isFinite(lPer100km) || lPer100km <= 0) return fail("Enter a consumption value above 0 L/100 km.");
  if (!Number.isFinite(pricePerLitre) || pricePerLitre < 0) return fail("Enter a fuel price of 0 or more.");
  const litres = (distanceKm * lPer100km) / 100;
  return ok({ litres, cost: litres * pricePerLitre, costPerKm: (lPer100km / 100) * pricePerLitre });
}

// ---------------------------------------------------------------------------
// Paint / concrete
// ---------------------------------------------------------------------------

export interface PaintResult {
  areaM2: number;
  coverageAdjustedM2: number;
  litres: number;
  coats: number;
  coveragePerL: number;
}

/** Litres of paint from a wall area, the number of coats and coverage. */
export function paintNeeded(input: {
  areaM2: number;
  coats: number;
  coveragePerL: number;
}): ToolOutcome<PaintResult> {
  const { areaM2, coats, coveragePerL } = input;
  if (!Number.isFinite(areaM2) || areaM2 <= 0) return fail("Enter a wall area above 0 m².");
  if (!Number.isFinite(coats) || coats < 1) return fail("Enter at least one coat.");
  if (!Number.isFinite(coveragePerL) || coveragePerL <= 0) {
    return fail("Enter the coverage per litre above 0 m²/L — it is printed on the tin.");
  }
  const coverageAdjustedM2 = areaM2 * coats;
  return ok({
    areaM2,
    coverageAdjustedM2,
    litres: coverageAdjustedM2 / coveragePerL,
    coats,
    coveragePerL,
  });
}

export type ConcreteShape = "slab" | "footing" | "column" | "steps";

export interface ConcreteSpec {
  shape: ConcreteShape;
  lengthM?: number;
  widthM?: number;
  thicknessM?: number;
  diameterM?: number;
  heightM?: number;
  count?: number;
  wastePct?: number;
  /** Volume yielded by one bag; defaults to 0.010 m³ (a 40 lb bag). */
  bagVolumeM3?: number;
}

export interface ConcreteResult {
  volumeM3: number;
  withWasteM3: number;
  bags: number;
  wastePct: number;
  bagVolumeM3: number;
}

const BAG_VOLUME_M3 = 0.01;

/** Volume of concrete for a slab, footing, round column or a run of steps. */
export function concreteVolume(spec: ConcreteSpec): ToolOutcome<ConcreteResult> {
  const wastePct = spec.wastePct ?? 5;
  const bagVolumeM3 = spec.bagVolumeM3 && spec.bagVolumeM3 > 0 ? spec.bagVolumeM3 : BAG_VOLUME_M3;
  if (!Number.isFinite(wastePct) || wastePct < 0 || wastePct > 50) {
    return fail("The waste allowance should be between 0% and 50%.");
  }

  const count = spec.count && spec.count > 0 ? spec.count : 1;
  let volume = 0;

  if (spec.shape === "column") {
    const d = spec.diameterM;
    const h = spec.heightM;
    if (!d || !h || d <= 0 || h <= 0) return fail("Enter the column diameter and height.");
    volume = Math.PI * (d / 2) ** 2 * h * count;
  } else if (spec.shape === "steps") {
    const l = spec.lengthM;
    const w = spec.widthM;
    const rise = spec.thicknessM;
    if (!l || !w || !rise) return fail("Enter the step length, width and step height.");
    volume = l * w * rise * count;
  } else {
    const l = spec.lengthM;
    const w = spec.widthM;
    const t = spec.thicknessM;
    if (!l || !w || !t) return fail("Enter the length, width and thickness.");
    volume = l * w * t * (spec.shape === "footing" ? count : 1);
  }

  if (!Number.isFinite(volume) || volume <= 0) return fail("These dimensions give a volume of zero — check the units.");
  const withWasteM3 = volume * (1 + wastePct / 100);

  // Round the bag count to 6 decimals before taking the ceiling: 1.26 m³ / 0.01
  // is 126.00000000000003 in binary floating point, and ceil() would turn that
  // into an extra bag the user did not order.
  const rawBags = withWasteM3 / bagVolumeM3;
  return ok({
    volumeM3: volume,
    withWasteM3,
    bags: Math.ceil(Math.round(rawBags * 1e6) / 1e6),
    wastePct,
    bagVolumeM3,
  });
}

// ---------------------------------------------------------------------------
// Recipe scaling
// ---------------------------------------------------------------------------

/** Units whose numbers must NOT be scaled (time and temperature). */
const SKIP_AFTER = /^(°|℉|℃|\s*(?:°\s*)?[FC]\b|\s*(?:min|mins|minute|minutes|hr|hrs|hour|hours|sec|secs|second|seconds)\b)/i;

/** Format a scaled amount as a decimal with at most two places. */
function formatDecimal(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  if (Number.isInteger(rounded)) return String(rounded);
  return String(rounded).replace(/0+$/, "").replace(/\.$/, "");
}

/** Round to the nearest 1/8 and render as a mixed number ("1 1/2"). */
export function formatAsEighths(value: number): string {
  const eighths = Math.round(value * 8);
  const whole = Math.floor(eighths / 8);
  const remainder = eighths - whole * 8;
  const fractions: Record<number, string> = {
    0: "",
    1: "1/8",
    2: "1/4",
    3: "3/8",
    4: "1/2",
    5: "5/8",
    6: "3/4",
    7: "7/8",
  };
  const fraction = fractions[remainder] ?? "";
  if (whole === 0 && fraction) return fraction;
  if (whole === 0) return "0";
  return fraction ? `${whole} ${fraction}` : String(whole);
}

export interface ScaleOptions {
  /** "decimal" keeps two decimals; "eighths" snaps to the nearest 1/8. */
  mode?: "decimal" | "eighths";
}

/**
 * Scale every quantity in a recipe by `factor`.
 *
 * Handles integers, decimals, fractions (1/2), mixed numbers (1 1/2) and ranges
 * (2-3). Numbers followed by a temperature or a time unit are left alone —
 * doubling a 25 minute bake would ruin it, and guessing is worse than asking.
 */
export function scaleRecipe(text: string, factor: number, options: ScaleOptions = {}): ToolOutcome<string> {
  if (!text.trim()) return fail("Paste the recipe first.");
  if (!Number.isFinite(factor) || factor <= 0) return fail("The scale factor must be a number above 0.");
  const mode = options.mode === "eighths" ? "eighths" : "decimal";
  const format = (value: number) => (mode === "eighths" ? formatAsEighths(value) : formatDecimal(value));

  // Order matters: mixed numbers, then fractions, then ranges, then decimals.
  const pattern =
    /(\d+)\s+(\d+)\/(\d+)|(\d+)\/(\d+)|(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)/g;

  let skipped = 0;
  const result = text.replace(pattern, (match, ...args) => {
    const offset = args[args.length - 2] as number;
    const wholeString = args[args.length - 1] as string;
    const after = wholeString.slice(offset + match.length);
    if (SKIP_AFTER.test(after)) {
      skipped += 1;
      return match;
    }

    if (args[0] !== undefined) {
      // mixed number: a b/c
      const whole = Number(args[0]);
      const numerator = Number(args[1]);
      const denominator = Number(args[2]);
      const value = whole + numerator / denominator;
      return format(value * factor);
    }
    if (args[3] !== undefined) {
      const value = Number(args[3]) / Number(args[4]);
      return format(value * factor);
    }
    if (args[5] !== undefined) {
      const low = Number(args[5]) * factor;
      const high = Number(args[6]) * factor;
      return `${format(low)}-${format(high)}`;
    }
    return format(Number(args[7]) * factor);
  });

  if (skipped === text.split(/\s+/).length) {
    return fail("No quantities could be scaled in this text — nothing looked like an ingredient amount.");
  }
  return ok(result);
}

// ---------------------------------------------------------------------------
// Grades
// ---------------------------------------------------------------------------

export interface FinalGradeResult {
  needed: number;
  reachable: boolean;
  secured: boolean;
  message: string;
}

/**
 * What you need on the final exam: target = current(1−w) + final·w.
 * `needed` outside 0–100 is reported as a flag, not as an error, because "you
 * already have it" and "it is out of reach" are both meaningful answers.
 */
export function finalGrade(input: {
  current: number;
  weightPct: number;
  target: number;
}): ToolOutcome<FinalGradeResult> {
  const { current, weightPct, target } = input;
  if (![current, weightPct, target].every((value) => Number.isFinite(value))) {
    return fail("Fill in the current grade, the final's weight and your target.");
  }
  if (weightPct <= 0) {
    return fail("The final exam counts for 0% of the grade, so no score on it can change your result.");
  }
  if (weightPct > 100) return fail("The final exam cannot be worth more than 100% of the grade.");
  if (current < 0 || target < 0) return fail("Grades cannot be negative.");

  const w = weightPct / 100;
  const needed = (target - current * (1 - w)) / w;

  if (needed <= 0) {
    return ok({
      needed,
      reachable: true,
      secured: true,
      message: `Already secured: even a 0 on the final leaves you at or above ${formatDecimal(target)}.`,
    });
  }
  if (needed > 100) {
    return ok({
      needed,
      reachable: false,
      secured: false,
      message: `Not reachable: you would need ${formatDecimal(needed)}, which is above 100.`,
    });
  }
  return ok({
    needed,
    reachable: true,
    secured: false,
    message: `You need ${formatDecimal(needed)} on the final to reach ${formatDecimal(target)}.`,
  });
}

// ---------------------------------------------------------------------------
// Speed / distance / time
// ---------------------------------------------------------------------------

export type SpeedUnit = "km/h" | "mph" | "m/s";
export type DistanceUnit = "km" | "mi" | "m";

const SPEED_TO_KMH: Record<SpeedUnit, number> = { "km/h": 1, mph: MILE_KM, "m/s": 3.6 };
const DISTANCE_TO_KM: Record<DistanceUnit, number> = { km: 1, mi: MILE_KM, m: 0.001 };

export interface SdtInput {
  mode: "speed" | "distance" | "time";
  speed?: number;
  distance?: number;
  /** Time in hours (the UI converts h:mm for you). */
  timeHours?: number;
  speedUnit?: SpeedUnit;
  distanceUnit?: DistanceUnit;
}

export interface SdtResult {
  speed: number;
  distance: number;
  timeHours: number;
  speedUnit: SpeedUnit;
  distanceUnit: DistanceUnit;
}

/** Solve v = d/t for whichever of the three is missing. */
export function speedDistanceTime(input: SdtInput): ToolOutcome<SdtResult> {
  const speedUnit = input.speedUnit ?? "km/h";
  const distanceUnit = input.distanceUnit ?? "km";

  if (input.mode === "speed") {
    const { distance, timeHours } = input;
    if (distance === undefined || !Number.isFinite(distance) || distance <= 0) return fail("Enter a distance above 0.");
    if (timeHours === undefined || !Number.isFinite(timeHours) || timeHours <= 0) return fail("Enter a time above 0.");
    const km = distance * DISTANCE_TO_KM[distanceUnit];
    const kmh = km / timeHours;
    return ok({ speed: kmh / SPEED_TO_KMH[speedUnit], distance, timeHours, speedUnit, distanceUnit });
  }

  if (input.mode === "distance") {
    const { speed, timeHours } = input;
    if (speed === undefined || !Number.isFinite(speed) || speed <= 0) return fail("Enter a speed above 0.");
    if (timeHours === undefined || !Number.isFinite(timeHours) || timeHours <= 0) return fail("Enter a time above 0.");
    const kmh = speed * SPEED_TO_KMH[speedUnit];
    const km = kmh * timeHours;
    return ok({ speed, distance: km / DISTANCE_TO_KM[distanceUnit], timeHours, speedUnit, distanceUnit });
  }

  const { speed, distance } = input;
  if (speed === undefined || !Number.isFinite(speed) || speed <= 0) return fail("Enter a speed above 0.");
  if (distance === undefined || !Number.isFinite(distance) || distance <= 0) return fail("Enter a distance above 0.");
  const kmh = speed * SPEED_TO_KMH[speedUnit];
  const km = distance * DISTANCE_TO_KM[distanceUnit];
  return ok({ speed, distance, timeHours: km / kmh, speedUnit, distanceUnit });
}

/** "2:45" or "2.75" → decimal hours. */
export function parseDurationHours(text: string): ToolOutcome<number> {
  const raw = (text || "").trim();
  if (!raw) return fail("Enter a time, for example 2:45 or 2.75.");
  const clock = /^(\d+):([0-5]?\d)$/.exec(raw);
  if (clock) {
    return ok(Number(clock[1]) + Number(clock[2]) / 60);
  }
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    return fail(`"${raw}" is not a time. Use h:mm (2:45) or decimal hours (2.75).`);
  }
  return ok(value);
}

/** 2.75 → "2:45". */
export function formatDurationHours(hours: number): string {
  if (!Number.isFinite(hours) || hours < 0) return "—";
  const whole = Math.floor(hours);
  const minutes = Math.round((hours - whole) * 60);
  if (minutes === 60) return `${whole + 1}:00`;
  return `${whole}:${String(minutes).padStart(2, "0")}`;
}
