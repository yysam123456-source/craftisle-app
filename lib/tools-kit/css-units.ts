/**
 * CSS unit conversions: px ↔ rem ↔ em ↔ %.
 *
 * rem is relative to the root font size (html { font-size }), em is relative
 * to the element's parent font size, and % is relative to the parent's size.
 * Which is why the tool asks for both a root size and a parent size instead of
 * assuming 16px everywhere — assuming is how CSS bugs are born.
 */

import { fail, ok, type ResultRow, type ToolOutcome } from "./types";
import { fmt, num } from "./format";

export type CssUnit = "px" | "rem" | "em" | "%";

export interface UnitContext {
  /** Root font size in px (html font-size). Defaults to 16. */
  rootPx: number;
  /** Parent font size in px, used for em and %. Defaults to rootPx. */
  parentPx: number;
}

export interface UnitConversion {
  px: number;
  rem: number;
  em: number;
  percent: number;
}

/** Convert a value in `unit` to all four units. */
export function convertToAll(value: number, unit: CssUnit, context: UnitContext): UnitConversion {
  const rootPx = context.rootPx > 0 ? context.rootPx : 16;
  const parentPx = context.parentPx > 0 ? context.parentPx : rootPx;

  let px: number;
  switch (unit) {
    case "rem":
      px = value * rootPx;
      break;
    case "em":
      px = value * parentPx;
      break;
    case "%":
      px = (value / 100) * parentPx;
      break;
    case "px":
    default:
      px = value;
      break;
  }

  return {
    px,
    rem: px / rootPx,
    em: px / parentPx,
    percent: (px / parentPx) * 100,
  };
}

/** A rem → px reference table, 0.25rem steps up to 4rem. */
export function buildReferenceTable(rootPx: number): ResultRow[] {
  const rows: ResultRow[] = [];
  for (let step = 1; step <= 16; step += 1) {
    const rem = step * 0.25;
    rows.push({
      label: `${fmt(rem, 2)}rem`,
      value: `${fmt(rem * rootPx, 2)}px`,
    });
  }
  return rows;
}

/** `FieldCalcShell` entry point: value + unit + context → conversion rows. */
export function convertCssUnits(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const value = num(values.value);
  if (!Number.isFinite(value)) {
    return fail("Enter a number to convert, for example 24.");
  }

  const rootRaw = (values.root || "").trim();
  const rootPx = rootRaw === "" ? 16 : num(rootRaw);
  if (!Number.isFinite(rootPx) || rootPx <= 0) {
    return fail("The root font size must be a number greater than 0 (16 is the browser default).");
  }

  const parentRaw = (values.parent || "").trim();
  const parentPx = parentRaw === "" ? rootPx : num(parentRaw);
  if (!Number.isFinite(parentPx) || parentPx <= 0) {
    return fail("The parent font size must be a number greater than 0. Leave it empty to reuse the root size.");
  }

  const unit = (values.unit || "px") as CssUnit;
  const context: UnitContext = { rootPx, parentPx };
  const result = convertToAll(Math.abs(value) === value ? value : value, unit, context);

  const rows: ResultRow[] = [
    { label: "Pixels (px)", value: `${fmt(result.px, 4)}px` },
    { label: "Root em (rem)", value: `${fmt(result.rem, 4)}rem` },
    { label: "Em (em)", value: `${fmt(result.em, 4)}em`, hint: `relative to the ${fmt(parentPx, 2)}px parent` },
    { label: "Percent (%)", value: `${fmt(result.percent, 4)}%`, hint: "relative to the parent font size" },
    {
      label: "Context",
      value: `root ${fmt(rootPx, 2)}px · parent ${fmt(parentPx, 2)}px`,
    },
  ];

  return ok(rows);
}

/** Reference-table rows, exposed separately so a tool can render them on demand. */
export function cssUnitTableRows(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const rootRaw = (values.root || "").trim();
  const rootPx = rootRaw === "" ? 16 : num(rootRaw);
  if (!Number.isFinite(rootPx) || rootPx <= 0) {
    return fail("The root font size must be a number greater than 0.");
  }
  return ok(buildReferenceTable(rootPx));
}
