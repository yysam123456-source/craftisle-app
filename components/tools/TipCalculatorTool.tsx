"use client";

/**
 * Tip Calculator — bill, tip percentage and head count, built on the shared
 * `tipSplit()` helper so the maths stays identical to the Calculators page.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { tipSplit } from "@/lib/calculators";
import { fmtGrouped, num } from "@/lib/tools-kit/format";
import { fail, ok, type FieldSpec, type ResultRow } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  {
    kind: "number",
    key: "bill",
    label: "Bill amount",
    placeholder: "86.40",
    min: 0,
    step: 0.01,
  },
  {
    kind: "select",
    key: "tipPct",
    label: "Tip percentage",
    options: [
      { value: "0", label: "No tip" },
      { value: "10", label: "10%" },
      { value: "15", label: "15%" },
      { value: "18", label: "18%" },
      { value: "20", label: "20%" },
      { value: "25", label: "25%" },
    ],
  },
  {
    kind: "number",
    key: "people",
    label: "People",
    placeholder: "2",
    min: 1,
    step: 1,
  },
  {
    kind: "select",
    key: "roundUp",
    label: "Per-person rounding",
    options: [
      { value: "no", label: "Exact amount" },
      { value: "yes", label: "Round up to the next whole unit" },
    ],
  },
];

function computeTip(values: Record<string, string>): ReturnType<typeof ok<ResultRow[]>> {
  const bill = num(values.bill);
  if (!Number.isFinite(bill)) return fail("Enter the bill amount, for example 86.40.");
  if (bill < 0) return fail("The bill amount cannot be negative.");

  const tipPct = num(values.tipPct, 0);
  if (!Number.isFinite(tipPct) || tipPct < 0) return fail("Pick a tip percentage from the list.");

  const peopleRaw = (values.people || "").trim();
  const people = peopleRaw === "" ? 1 : num(peopleRaw);
  if (!Number.isFinite(people) || people < 1 || !Number.isInteger(people)) {
    return fail("The number of people must be a whole number of 1 or more.");
  }

  const [tip, total, perPerson] = tipSplit(bill, tipPct, people);
  const perPersonValue = Number(perPerson.value);
  const roundUp = values.roundUp === "yes";
  const roundedPerPerson = roundUp && Number.isFinite(perPersonValue) ? Math.ceil(perPersonValue) : null;

  const rows: ResultRow[] = [
    { label: "Tip", value: fmtGrouped(Number(tip.value)), hint: `${tipPct}% of the bill` },
    { label: "Total", value: fmtGrouped(Number(total.value)) },
    {
      label: "Per person",
      value: fmtGrouped(roundedPerPerson ?? perPersonValue),
      hint:
        roundedPerPerson !== null
          ? "rounded up to the next whole unit"
          : `split between ${people} people`,
    },
  ];

  if (roundedPerPerson !== null) {
    rows.push({
      label: "Collect in total",
      value: fmtGrouped(roundedPerPerson * people),
      hint: "what you would actually hand over",
    });
  }

  return ok(rows);
}

export default function TipCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ tipPct: "18", people: "2", roundUp: "no" }}
      compute={computeTip}
      resultLabel="Tip and totals"
      footnote="Amounts are shown without a currency symbol because the calculator does not know your locale. The split uses the same tipSplit helper as the Calculators tool, so both pages agree to the cent."
    />
  );
}
