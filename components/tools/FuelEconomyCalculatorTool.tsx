"use client";

/**
 * Fuel Economy Calculator — unit conversion between US mpg, UK mpg, L/100 km
 * and km/L, plus trip fuel and cost.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { fuelEconomy, tripFuel, type FuelUnit } from "@/lib/tools-kit/math-rate";
import { ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const UNITS: { value: FuelUnit; label: string }[] = [
  { value: "l-per-100km", label: "L/100 km" },
  { value: "us-mpg", label: "US mpg" },
  { value: "uk-mpg", label: "UK mpg (imperial)" },
  { value: "km-per-l", label: "km/L" },
];

const FIELDS: FieldSpec[] = [
  { kind: "number", key: "value", label: "Fuel economy", placeholder: "7.5", min: 0, step: 0.1 },
  { kind: "select", key: "from", label: "Given in", options: UNITS },
  { kind: "number", key: "distanceKm", label: "Trip distance (km)", placeholder: "420", min: 0, step: 1 },
  { kind: "number", key: "pricePerL", label: "Fuel price per litre", placeholder: "1.75", min: 0, step: 0.01 },
];

function computeFuel(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const value = num(values.value);
  const from = (values.from as FuelUnit) ?? "l-per-100km";

  const conversions: Record<string, ToolOutcome<number>> = {};
  for (const unit of UNITS) {
    conversions[unit.value] = fuelEconomy(value, from, unit.value);
  }
  if (!conversions[from].ok) return conversions[from];

  const rows: ResultRow[] = UNITS.map((unit) => {
    const converted = conversions[unit.value];
    return {
      label: unit.label,
      value: converted.ok ? fmt(converted.value, 4) : "—",
    };
  });

  const lPer100 = conversions["l-per-100km"];
  if (lPer100.ok) {
    const distance = num(values.distanceKm);
    const price = num(values.pricePerL);
    if (Number.isFinite(distance) && distance > 0 && Number.isFinite(price) && price >= 0) {
      const trip = tripFuel({ distanceKm: distance, lPer100km: lPer100.value, pricePerLitre: price });
      if (trip.ok) {
        rows.push({ label: "Trip fuel", value: `${fmt(trip.value.litres, 2)} L`, hint: `${fmt(distance, 0)} km` });
        rows.push({ label: "Trip cost", value: fmt(trip.value.cost, 2) });
        rows.push({ label: "Cost per km", value: fmt(trip.value.costPerKm, 4) });
        rows.push({
          label: "Cost per 100 km",
          value: fmt(trip.value.costPerKm * 100, 2),
        });
      }
    }
  }

  return ok(rows);
}

export default function FuelEconomyCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ from: "l-per-100km", value: "7.5" }}
      compute={computeFuel}
      resultLabel="Fuel economy"
      footnote="Conversions use the standard constants: 1 US gallon = 3.785411784 L, 1 UK gallon = 4.54609 L, 1 mile = 1.609344 km. The trip cost uses the price you type — there is no live fuel price lookup and no network request anywhere in this tool."
    />
  );
}
