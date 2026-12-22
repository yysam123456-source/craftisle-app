/**
 * Wedding seating chart — guests in, tables out.
 *
 * Two rules decide everything here and they conflict on purpose:
 *  1. a group (a family, a couple) should sit together, and
 *  2. tables have a fixed capacity.
 * So the planner sorts groups largest-first, keeps each group contiguous, and
 * only splits a group when it is larger than one table — and says so, instead of
 * silently cutting a family in half.
 */

import { escapeXml, svgDoc } from "./svg-chart";

export interface Guest {
  name: string;
  group: string;
}

export interface TablePlan {
  index: number;
  capacity: number;
  seats: Guest[];
}

export interface SeatingPlan {
  tables: TablePlan[];
  /** Guests who did not fit; never dropped silently. */
  waiting: Guest[];
  /** Groups that had to be split across tables, with the reason. */
  splitGroups: { group: string; size: number }[];
  totalGuests: number;
  totalSeats: number;
}

/**
 * One guest per line. `Name` alone goes into the "未分组" group; `Name, 表亲`
 * (and `Name<TAB>表亲`) attach a group. Lines starting with `#` are comments.
 */
export function parseGuests(text: string): Guest[] {
  const out: Guest[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const parts = line.split(/\s*[,，\t]\s*/).filter(Boolean);
    const name = (parts.shift() ?? "").trim();
    if (!name) continue;
    const group = parts.join(" ").trim() || "未分组";
    out.push({ name, group });
  }
  return out;
}

export function seatGuests(guests: readonly Guest[], tableCount: number, capacity: number): SeatingPlan {
  const tables = Math.max(1, Math.min(60, Math.floor(tableCount)));
  const seatCap = Math.max(2, Math.min(30, Math.floor(capacity)));
  const totalSeats = tables * seatCap;

  // Group sizes, then groups in first-appearance order so the output is stable
  // when two groups have the same size.
  const order: string[] = [];
  const byGroup = new Map<string, Guest[]>();
  for (const g of guests) {
    if (!byGroup.has(g.group)) {
      byGroup.set(g.group, []);
      order.push(g.group);
    }
    byGroup.get(g.group)!.push(g);
  }
  const groups = order.map((name, i) => ({ name, i, size: byGroup.get(name)!.length }));
  groups.sort((a, b) => b.size - a.size || a.i - b.i);

  const plan: TablePlan[] = Array.from({ length: tables }, (_, i) => ({ index: i + 1, capacity: seatCap, seats: [] }));
  const waiting: Guest[] = [];
  const split: { group: string; size: number }[] = [];
  let cursor = 0;
  const current = (): TablePlan | null => {
    while (cursor < plan.length && plan[cursor].seats.length >= seatCap) cursor += 1;
    return cursor < plan.length ? plan[cursor] : null;
  };

  for (const g of groups) {
    const members = byGroup.get(g.name)!;
    if (g.size > seatCap) split.push({ group: g.name, size: g.size });

    if (g.size <= seatCap) {
      // Keep the group whole: skip past a table that cannot hold all of it.
      let table = current();
      while (table && table.seats.length > 0 && table.seats.length + g.size > seatCap) {
        cursor += 1;
        table = current();
      }
      if (!table) {
        waiting.push(...members);
        continue;
      }
      table.seats.push(...members);
      continue;
    }

    // A group bigger than one table has to be cut; it spills into the next table.
    for (const guest of members) {
      const table = current();
      if (!table) {
        waiting.push(guest);
        continue;
      }
      table.seats.push(guest);
    }
  }

  const used = plan.filter((t) => t.seats.length > 0);
  return {
    tables: used.length ? used : plan.slice(0, 1),
    waiting,
    splitGroups: split,
    totalGuests: guests.length,
    totalSeats,
  };
}

export function planToText(plan: SeatingPlan): string {
  const lines: string[] = [];
  for (const t of plan.tables) {
    lines.push(`第 ${t.index} 桌（${t.seats.length}/${t.capacity}）`);
    const grouped = new Map<string, string[]>();
    for (const s of t.seats) {
      if (!grouped.has(s.group)) grouped.set(s.group, []);
      grouped.get(s.group)!.push(s.name);
    }
    for (const [group, names] of grouped) lines.push(`  ${group}: ${names.join("、")}`);
    lines.push("");
  }
  if (plan.waiting.length) {
    lines.push(`待安排（${plan.waiting.length} 人，桌位不足）: ${plan.waiting.map((w) => w.name).join("、")}`);
  }
  if (plan.splitGroups.length) {
    lines.push(`被拆开的组: ${plan.splitGroups.map((g) => `${g.group}(${g.size}人)`).join("、")}`);
  }
  return lines.join("\n").trim();
}

const SHORT = (name: string) => (name.length > 6 ? name.slice(0, 5) + "…" : name);

/** Round tables laid out in a grid, seats around each rim, labels outside. */
export function renderSeatingSvg(plan: SeatingPlan, title = "Seating plan"): string {
  const R = 68;
  const SEAT = 13;
  const CELL = 230;
  const cols = Math.min(4, Math.max(1, plan.tables.length));
  const rows = Math.ceil(plan.tables.length / cols);
  const width = cols * CELL + 40;
  const height = rows * CELL + 70;
  const parts: string[] = [];

  plan.tables.forEach((t, i) => {
    const cx = 20 + (i % cols) * CELL + CELL / 2;
    const cy = 60 + Math.floor(i / cols) * CELL + CELL / 2 - 20;
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${R}" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5"/>`);
    parts.push(
      `<text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="12" font-weight="600" fill="#334155">第 ${t.index} 桌</text>`,
    );
    parts.push(
      `<text x="${cx}" y="${cy + 12}" text-anchor="middle" font-size="10" fill="#64748b">${t.seats.length}/${t.capacity} 人</text>`,
    );
    t.seats.forEach((s, k) => {
      const angle = (k / Math.max(1, t.capacity)) * Math.PI * 2 - Math.PI / 2;
      const sx = cx + Math.cos(angle) * (R + SEAT + 6);
      const sy = cy + Math.sin(angle) * (R + SEAT + 6);
      parts.push(`<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${SEAT}" fill="#e0f2fe" stroke="#7dd3fc"/>`);
      const lx = cx + Math.cos(angle) * (R + SEAT + 24);
      const ly = cy + Math.sin(angle) * (R + SEAT + 24) + 3;
      const anchor = Math.cos(angle) > 0.3 ? "start" : Math.cos(angle) < -0.3 ? "end" : "middle";
      parts.push(
        `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" font-size="10" fill="#0f172a">${escapeXml(SHORT(s.name))}</text>`,
      );
    });
  });

  return svgDoc(parts.join(""), { width, height, title });
}
